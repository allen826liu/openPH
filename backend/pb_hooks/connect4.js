// 四子棋共用逻辑（模块，在 handler 内用 require(`${__hooks}/connect4.js`) 引入）

const ROWS = 6
const COLS = 7
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const MAX_ROOMS_PER_DAY = 40
const ROOM_TTL_MS = 24 * 3600 * 1000
const CHAT_MAX_LEN = 120
const CHAT_MAX_ITEMS = 60
const CHAT_COOLDOWN_MS = 800

module.exports = {
  ROWS,
  COLS,
  CODE_ALPHABET,
  MAX_ROOMS_PER_DAY,
  ROOM_TTL_MS,
  CHAT_MAX_LEN,
  CHAT_MAX_ITEMS,
  CHAT_COOLDOWN_MS,

  requireUser(e) {
    const auth = e.auth
    if (!auth || auth.collection().name !== "users") {
      throw new UnauthorizedError("请先登录 OpenPH 账号。")
    }
    return auth
  },

  displayName(user) {
    const name = String(user.getString("name") || "").replace(/\s+/g, " ").trim()
    return name || "同学"
  },

  normalizeCode(raw) {
    return String(raw || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "")
  },

  readJsonArray(rec, field) {
    const raw = rec.get(field)
    if (raw === null || raw === undefined) return []
    let v
    try {
      const s = typeof raw === "string" ? raw : toString(raw)
      if (!s) return []
      v = JSON.parse(s)
    } catch (_) {
      return []
    }
    return Array.isArray(v) ? v : []
  },

  redKeyOf(rec) {
    const k = rec.getString("red_key")
    if (k) return k
    const id = rec.getString("red")
    return id ? "u:" + id : ""
  },

  yellowKeyOf(rec) {
    const k = rec.getString("yellow_key")
    if (k) return k
    const id = rec.getString("yellow")
    return id ? "u:" + id : ""
  },

  roleOf(room, playerKey) {
    if (!playerKey) return "spectator"
    if (this.redKeyOf(room) === playerKey) return "red"
    if (this.yellowKeyOf(room) === playerKey) return "yellow"
    return "spectator"
  },

  serialize(room, playerKey) {
    return {
      id: room.id,
      code: room.getString("code"),
      status: room.getString("status"),
      red: room.getString("red"),
      yellow: room.getString("yellow"),
      red_joined: !!this.redKeyOf(room),
      yellow_joined: !!this.yellowKeyOf(room),
      red_name: room.getString("red_name"),
      yellow_name: room.getString("yellow_name"),
      turn: room.getString("turn"),
      moves: this.readJsonArray(room, "moves"),
      winner: room.getString("winner"),
      win_reason: room.getString("win_reason"),
      win_line: this.readJsonArray(room, "win_line"),
      undo_by: room.getString("undo_by"),
      rematch_red: room.getBool("rematch_red"),
      rematch_yellow: room.getBool("rematch_yellow"),
      round: room.getInt("round") || 1,
      red_wins: room.getInt("red_wins") || 0,
      yellow_wins: room.getInt("yellow_wins") || 0,
      chat: this.readJsonArray(room, "chat"),
      role: this.roleOf(room, playerKey),
      me_key: playerKey || "",
      updated: room.getString("updated"),
    }
  },

  // 6 行 × 7 列（0 空，1 红，2 黄），row=0 在最顶，row=5 在最底
  buildBoard(moves) {
    const b = []
    for (let r = 0; r < ROWS; r++) {
      const row = []
      for (let c = 0; c < COLS; c++) row.push(0)
      b.push(row)
    }
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i]
      if (Array.isArray(m) && m.length === 2) {
        const r = m[0]
        const c = m[1]
        if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
          b[r][c] = i % 2 === 0 ? 1 : 2
        }
      }
    }
    return b
  },

  // 找到某一列最底部的空行；列已满返回 -1
  dropRow(board, col) {
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r][col] === 0) return r
    }
    return -1
  },

  // 检查 (row, col) 落子后是否连成 4 子及以上
  findWinLine(board, row, col, stone) {
    const dirs = [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ]
    for (let d = 0; d < dirs.length; d++) {
      const dr = dirs[d][0]
      const dc = dirs[d][1]
      const line = [[row, col]]
      let r = row + dr
      let c = col + dc
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r][c] === stone) {
        line.push([r, c])
        r += dr
        c += dc
      }
      r = row - dr
      c = col - dc
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r][c] === stone) {
        line.unshift([r, c])
        r -= dr
        c -= dc
      }
      if (line.length >= 4) return line
    }
    return null
  },

  findRoom(app, rawCode) {
    const code = this.normalizeCode(rawCode)
    if (!code || code.length < 4 || code.length > 12) {
      throw new NotFoundError("没有找到这个房间，请检查房间号。")
    }
    try {
      return app.findFirstRecordByData("connect4_rooms", "code", code)
    } catch (_) {
      throw new NotFoundError("没有找到这个房间，可能已过期或房间号有误。")
    }
  },
}
