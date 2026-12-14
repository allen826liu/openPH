// 五子棋共用逻辑（模块，不是钩子文件；在 handler 内用 require(`${__hooks}/gomoku.js`) 引入）

const BOARD_SIZE = 15
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const MAX_ROOMS_PER_DAY = 40
const ROOM_TTL_MS = 24 * 3600 * 1000
const CHAT_MAX_LEN = 120
const CHAT_MAX_ITEMS = 60
const CHAT_COOLDOWN_MS = 800

module.exports = {
  BOARD_SIZE,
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
    if (Array.isArray(raw)) return raw
    let v
    try {
      v = typeof raw === "string" ? JSON.parse(raw) : JSON.parse(toString(raw))
    } catch (_) {
      return []
    }
    return Array.isArray(v) ? v : []
  },

  roleOf(room, userId) {
    if (!userId) return "spectator"
    if (room.getString("black") === userId) return "black"
    if (room.getString("white") === userId) return "white"
    return "spectator"
  },

  serialize(room, userId) {
    return {
      id: room.id,
      code: room.getString("code"),
      status: room.getString("status"),
      black: room.getString("black"),
      white: room.getString("white"),
      black_name: room.getString("black_name"),
      white_name: room.getString("white_name"),
      turn: room.getString("turn"),
      moves: this.readJsonArray(room, "moves"),
      winner: room.getString("winner"),
      win_reason: room.getString("win_reason"),
      win_line: this.readJsonArray(room, "win_line"),
      undo_by: room.getString("undo_by"),
      rematch_black: room.getBool("rematch_black"),
      rematch_white: room.getBool("rematch_white"),
      round: room.getInt("round") || 1,
      black_wins: room.getInt("black_wins") || 0,
      white_wins: room.getInt("white_wins") || 0,
      chat: this.readJsonArray(room, "chat"),
      role: this.roleOf(room, userId),
      updated: room.getString("updated"),
    }
  },

  // 根据 moves 还原 15x15 棋盘（0 空，1 黑，2 白）
  buildBoard(moves) {
    const b = []
    for (let r = 0; r < BOARD_SIZE; r++) {
      const row = []
      for (let c = 0; c < BOARD_SIZE; c++) row.push(0)
      b.push(row)
    }
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i]
      if (Array.isArray(m) && m.length === 2) {
        const r = m[0]
        const c = m[1]
        if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
          b[r][c] = i % 2 === 0 ? 1 : 2
        }
      }
    }
    return b
  },

  // 检查 (row, col) 落子后是否连成 5 子及以上；返回连线坐标数组或 null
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
      while (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === stone) {
        line.push([r, c])
        r += dr
        c += dc
      }
      r = row - dr
      c = col - dc
      while (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === stone) {
        line.unshift([r, c])
        r -= dr
        c -= dc
      }
      if (line.length >= 5) return line
    }
    return null
  },

  findRoom(app, rawCode) {
    const code = this.normalizeCode(rawCode)
    if (!code || code.length < 4 || code.length > 12) {
      throw new NotFoundError("没有找到这个房间，请检查房间号。")
    }
    try {
      return app.findFirstRecordByData("gomoku_rooms", "code", code)
    } catch (_) {
      throw new NotFoundError("没有找到这个房间，可能已过期或房间号有误。")
    }
  },
}
