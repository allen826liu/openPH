// 军棋（标准布阵暗棋 / 陆战棋）完整规则引擎、布阵校验与战争迷雾脱敏（模块）

const ROWS = 12
const COLS = 5
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const MAX_ROOMS_PER_DAY = 40
const ROOM_TTL_MS = 24 * 3600 * 1000
const CHAT_MAX_LEN = 120
const CHAT_MAX_ITEMS = 60
const CHAT_COOLDOWN_MS = 800

// 25 枚标准军棋子力清单
const ROSTER = {
  "9": 1, // 司令
  "8": 1, // 军长
  "7": 2, // 师长
  "6": 2, // 旅长
  "5": 2, // 团长
  "4": 2, // 营长
  "3": 3, // 连长
  "2": 3, // 排长
  "1": 3, // 工兵
  "B": 2, // 炸弹
  "M": 3, // 地雷
  "F": 1, // 军旗
}

const RANK_NUM = { "9": 9, "8": 8, "7": 7, "6": 6, "5": 5, "4": 4, "3": 3, "2": 2, "1": 1 }

const BLUE_HQS = [[0, 1], [0, 3]]
const RED_HQS = [[11, 1], [11, 3]]
const CAMPS = [
  [2, 1], [2, 3], [3, 2], [4, 1], [4, 3],
  [7, 1], [7, 3], [8, 2], [9, 1], [9, 3],
]

function keyOf(r, c) { return r + "," + c }
const CAMP_SET = {}
for (let i = 0; i < CAMPS.length; i++) CAMP_SET[keyOf(CAMPS[i][0], CAMPS[i][1])] = true

function isCamp(r, c) { return !!CAMP_SET[keyOf(r, c)] }
function isBlueHQ(r, c) { return r === 0 && (c === 1 || c === 3) }
function isRedHQ(r, c) { return r === 11 && (c === 1 || c === 3) }
function isHQ(r, c) { return isBlueHQ(r, c) || isRedHQ(r, c) }
function inBounds(r, c) { return r >= 0 && r < ROWS && c >= 0 && c < COLS }

// 山界阻断：(5,1)↔(6,1) 和 (5,3)↔(6,3) 不能通行
function isBlockedBorder(r1, c1, r2, c2) {
  if (c1 !== c2) return false
  if ((r1 === 5 && r2 === 6) || (r1 === 6 && r2 === 5)) {
    return c1 === 1 || c1 === 3
  }
  return false
}

// 铁路边判断：
// - 横向铁路：r = 1, 5, 6, 10（所有列相邻）
// - 纵向铁路：c = 0, 4（r = 1..10 相邻，跨越山界通道 (5,0)-(6,0) 和 (5,4)-(6,4)）
// - 中路跨山界铁路：(5,2) ↔ (6,2)
function isRailEdge(r1, c1, r2, c2) {
  const dr = Math.abs(r1 - r2)
  const dc = Math.abs(c1 - c2)
  if (dr + dc !== 1) return false
  if (dr === 0) {
    return r1 === 1 || r1 === 5 || r1 === 6 || r1 === 10
  }
  const rMin = Math.min(r1, r2)
  const rMax = Math.max(r1, r2)
  if (c1 === 0 || c1 === 4) {
    return rMin >= 1 && rMax <= 10
  }
  if (c1 === 2 && rMin === 5 && rMax === 6) {
    return true
  }
  return false
}

function railNeighbors(r, c) {
  const out = []
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]]
  for (let i = 0; i < dirs.length; i++) {
    const nr = r + dirs[i][0], nc = c + dirs[i][1]
    if (inBounds(nr, nc) && isRailEdge(r, c, nr, nc)) out.push([nr, nc])
  }
  return out
}

function highwayNeighbors(r, c) {
  const out = []
  const orth = [[-1, 0], [1, 0], [0, -1], [0, 1]]
  for (let i = 0; i < orth.length; i++) {
    const nr = r + orth[i][0], nc = c + orth[i][1]
    if (inBounds(nr, nc) && !isBlockedBorder(r, c, nr, nc)) out.push([nr, nc])
  }
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]]
  for (let i = 0; i < diag.length; i++) {
    const nr = r + diag[i][0], nc = c + diag[i][1]
    if (inBounds(nr, nc) && (isCamp(r, c) || isCamp(nr, nc))) {
      // 行营斜线均在各自半场内部（行营位于 r=2..4 和 r=7..9，不跨山界）
      out.push([nr, nc])
    }
  }
  return out
}

function emptyBoard() {
  const b = []
  for (let r = 0; r < ROWS; r++) {
    const row = []
    for (let c = 0; c < COLS; c++) row.push(null)
    b.push(row)
  }
  return b
}

function sideRows(side) {
  return side === "red" ? [6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5]
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

// 校验单方 25 子布阵是否 100% 合法（positions: [{ r, c, type }]）
function validateLayout(side, items) {
  if (!Array.isArray(items) || items.length !== 25) {
    throw new BadRequestError("布阵必须恰好包含 25 枚棋子。")
  }
  const counts = {}
  const used = {}
  const rMin = side === "red" ? 6 : 0
  const rMax = side === "red" ? 11 : 5
  const frontRow = side === "red" ? 6 : 5
  const mineRows = side === "red" ? [10, 11] : [0, 1]

  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    if (!it || typeof it !== "object") throw new BadRequestError("布阵数据格式错误。")
    const r = Number(it.r)
    const c = Number(it.c)
    const type = String(it.type || "")
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < rMin || r > rMax || c < 0 || c >= COLS) {
      throw new BadRequestError("棋子必须摆放在己方半场内。")
    }
    if (isCamp(r, c)) throw new BadRequestError("开局布阵时行营内不能放棋子。")
    const k = keyOf(r, c)
    if (used[k]) throw new BadRequestError("同一位置不能重复放置棋子。")
    used[k] = true

    if (!ROSTER[type]) throw new BadRequestError("包含未知棋子类型。")
    counts[type] = (counts[type] || 0) + 1

    if (type === "F") {
      const okHQ = side === "red" ? isRedHQ(r, c) : isBlueHQ(r, c)
      if (!okHQ) throw new BadRequestError("军旗必须放在己方两个大本营之一。")
    }
    if (type === "M" && mineRows.indexOf(r) < 0) {
      throw new BadRequestError("地雷只能放在己方最后两排。")
    }
    if (type === "B" && r === frontRow) {
      throw new BadRequestError("炸弹不能放在第一排（前沿）。")
    }
  }

  for (const t in ROSTER) {
    if ((counts[t] || 0) !== ROSTER[t]) {
      throw new BadRequestError("棋子数量不完整，请检查布阵。")
    }
  }
  return true
}

// 生成一方合法布阵：preset = "random" | "defense" | "attack"
function generateLayout(side, preset) {
  const rows = sideRows(side)
  const hqs = side === "red" ? RED_HQS : BLUE_HQS
  const frontRow = side === "red" ? 6 : 5
  const mineRows = side === "red" ? [10, 11] : [0, 1]

  if (preset === "defense" || preset === "attack") {
    // 以红方（行 6..11，列 0..4）为基准定义经典阵型，蓝方做 180° 镜像
    const tplDefense = [
      // r=6 (front)
      [6, 0, "7"], [6, 1, "5"], [6, 2, "6"], [6, 3, "4"], [6, 4, "8"],
      // r=7 (camps at 7,1 & 7,3)
      [7, 0, "B"], [7, 2, "9"], [7, 4, "B"],
      // r=8 (camp at 8,2)
      [8, 0, "1"], [8, 1, "7"], [8, 3, "6"], [8, 4, "1"],
      // r=9 (camps at 9,1 & 9,3)
      [9, 0, "5"], [9, 2, "3"], [9, 4, "4"],
      // r=10
      [10, 0, "3"], [10, 1, "M"], [10, 2, "M"], [10, 3, "1"], [10, 4, "2"],
      // r=11 (HQs at 11,1 & 11,3)
      [11, 0, "M"], [11, 1, "F"], [11, 2, "2"], [11, 3, "3"], [11, 4, "2"],
    ]
    const tplAttack = [
      [6, 0, "9"], [6, 1, "6"], [6, 2, "8"], [6, 3, "5"], [6, 4, "7"],
      [7, 0, "B"], [7, 2, "7"], [7, 4, "B"],
      [8, 0, "1"], [8, 1, "4"], [8, 3, "6"], [8, 4, "1"],
      [9, 0, "5"], [9, 2, "3"], [9, 4, "4"],
      [10, 0, "2"], [10, 1, "3"], [10, 2, "M"], [10, 3, "M"], [10, 4, "1"],
      [11, 0, "2"], [11, 1, "2"], [11, 2, "3"], [11, 3, "F"], [11, 4, "M"],
    ]
    const base = preset === "defense" ? tplDefense : tplAttack
    return base.map(([r, c, type]) => (side === "red"
      ? { r, c, type }
      : { r: 11 - r, c: 4 - c, type }))
  }

  // 随机合法布阵
  const placed = {}
  const out = []
  const put = (r, c, type) => {
    placed[keyOf(r, c)] = true
    out.push({ r, c, type })
  }

  // 1. 军旗随机选一个大本营
  const flagHQ = hqs[Math.floor(Math.random() * 2)]
  put(flagHQ[0], flagHQ[1], "F")

  // 2. 地雷随机放后两排空位
  const mineSlots = []
  for (let i = 0; i < mineRows.length; i++) {
    const r = mineRows[i]
    for (let c = 0; c < COLS; c++) {
      if (!isCamp(r, c) && !placed[keyOf(r, c)]) mineSlots.push([r, c])
    }
  }
  shuffle(mineSlots)
  for (let i = 0; i < 3; i++) put(mineSlots[i][0], mineSlots[i][1], "M")

  // 3. 炸弹随机放非第一排空位
  const bombSlots = []
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (r === frontRow) continue
    for (let c = 0; c < COLS; c++) {
      if (!isCamp(r, c) && !placed[keyOf(r, c)]) bombSlots.push([r, c])
    }
  }
  shuffle(bombSlots)
  for (let i = 0; i < 2; i++) put(bombSlots[i][0], bombSlots[i][1], "B")

  // 4. 其余 19 枚棋子随机填入剩余空位
  const restPieces = []
  for (const t in ROSTER) {
    if (t === "F" || t === "M" || t === "B") continue
    for (let k = 0; k < ROSTER[t]; k++) restPieces.push(t)
  }
  const restSlots = []
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    for (let c = 0; c < COLS; c++) {
      if (!isCamp(r, c) && !placed[keyOf(r, c)]) restSlots.push([r, c])
    }
  }
  shuffle(restSlots)
  for (let i = 0; i < restPieces.length; i++) {
    put(restSlots[i][0], restSlots[i][1], restPieces[i])
  }
  return out
}

function applyHalfLayout(board, side, items) {
  const rows = sideRows(side)
  for (let i = 0; i < rows.length; i++) {
    for (let c = 0; c < COLS; c++) board[rows[i]][c] = null
  }
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    board[it.r][it.c] = { side: side, type: it.type }
  }
}

function canPieceMove(board, r, c) {
  const p = board[r][c]
  if (!p) return false
  if (p.type === "F" || p.type === "M") return false
  if (isHQ(r, c)) return false
  return true
}

function isOwnHQ(side, r, c) {
  return side === "red" ? isRedHQ(r, c) : isBlueHQ(r, c)
}

// 计算 (fr, fc) 的所有合法目标坐标 [[tr, tc], ...]
function legalTargets(board, fr, fc) {
  if (!inBounds(fr, fc) || !canPieceMove(board, fr, fc)) return []
  const p = board[fr][fc]
  const side = p.side
  const targets = {}
  const add = (r, c) => {
    if (isOwnHQ(side, r, c)) return
    const dest = board[r][c]
    if (!dest) {
      targets[keyOf(r, c)] = [r, c]
    } else if (dest.side !== side && !isCamp(r, c)) {
      targets[keyOf(r, c)] = [r, c]
    }
  }

  // 1. 公路一步走法（含行营斜线）
  const hw = highwayNeighbors(fr, fc)
  for (let i = 0; i < hw.length; i++) add(hw[i][0], hw[i][1])

  // 2. 铁路走法
  if (p.type === "1") {
    // 工兵：可沿任意相连铁路转弯（通过空铁路格 BFS）
    const visited = {}
    visited[keyOf(fr, fc)] = true
    const queue = [[fr, fc]]
    while (queue.length) {
      const cur = queue.shift()
      const ns = railNeighbors(cur[0], cur[1])
      for (let i = 0; i < ns.length; i++) {
        const nr = ns[i][0], nc = ns[i][1]
        const k = keyOf(nr, nc)
        if (visited[k]) continue
        visited[k] = true
        const dest = board[nr][nc]
        if (!dest) {
          add(nr, nc)
          queue.push([nr, nc])
        } else if (dest.side !== side && !isCamp(nr, nc)) {
          add(nr, nc)
        }
      }
    }
  } else {
    // 其他可动棋子：沿相连铁路直线前进
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]]
    for (let d = 0; d < dirs.length; d++) {
      let cr = fr, cc = fc
      while (true) {
        const nr = cr + dirs[d][0], nc = cc + dirs[d][1]
        if (!inBounds(nr, nc) || !isRailEdge(cr, cc, nr, nc)) break
        const dest = board[nr][nc]
        if (!dest) {
          add(nr, nc)
          cr = nr; cc = nc
        } else {
          if (dest.side !== side && !isCamp(nr, nc)) add(nr, nc)
          break
        }
      }
    }
  }

  return Object.keys(targets).map((k) => targets[k])
}

function hasAnyLegalMove(board, side) {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c]
      if (p && p.side === side && legalTargets(board, r, c).length > 0) return true
    }
  }
  return false
}

// 战斗裁判：返回 { outcome: "win"|"lose"|"both"|"flag", atkDead, defDead }
function resolveCombat(atkType, defType) {
  if (defType === "F") return { outcome: "flag", atkDead: false, defDead: true }
  if (atkType === "B" || defType === "B") return { outcome: "both", atkDead: true, defDead: true }
  if (defType === "M") {
    if (atkType === "1") return { outcome: "win", atkDead: false, defDead: true }
    return { outcome: "lose", atkDead: true, defDead: false }
  }
  const ar = RANK_NUM[atkType] || 0
  const dr = RANK_NUM[defType] || 0
  if (ar > dr) return { outcome: "win", atkDead: false, defDead: true }
  if (ar < dr) return { outcome: "lose", atkDead: true, defDead: false }
  return { outcome: "both", atkDead: true, defDead: true }
}

// 战争迷雾脱敏：严格按观看者身份屏蔽对手暗子
function maskBoard(board, status, role, redCmdDead, blueCmdDead) {
  const out = []
  for (let r = 0; r < ROWS; r++) {
    const row = []
    for (let c = 0; c < COLS; c++) {
      const cell = board[r] && board[r][c]
      if (!cell) {
        row.push(null)
        continue
      }
      // 终局复盘：全部亮牌
      if (status === "finished") {
        row.push({ side: cell.side, type: cell.type, revealed: true })
        continue
      }
      // 布阵阶段：只能看到自己半场，看不到对方半场
      if (status === "waiting" || status === "setup") {
        if (role === cell.side) {
          row.push({ side: cell.side, type: cell.type })
        } else {
          row.push(null)
        }
        continue
      }
      // 对局阶段：己方全可见；对手仅在司令阵亡后亮军旗，其余全暗子
      if (role === cell.side) {
        row.push({ side: cell.side, type: cell.type })
      } else if (cell.type === "F" && ((cell.side === "red" && redCmdDead) || (cell.side === "blue" && blueCmdDead))) {
        row.push({ side: cell.side, type: "F", revealed: true })
      } else {
        row.push({ side: cell.side, hidden: true })
      }
    }
    out.push(row)
  }
  return out
}

function countPieces(board) {
  let red = 0, blue = 0
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r] && board[r][c]
      if (p) {
        if (p.side === "red") red += 1
        else if (p.side === "blue") blue += 1
      }
    }
  }
  return { red, blue }
}

module.exports = {
  ROWS,
  COLS,
  CODE_ALPHABET,
  MAX_ROOMS_PER_DAY,
  ROOM_TTL_MS,
  CHAT_MAX_LEN,
  CHAT_MAX_ITEMS,
  CHAT_COOLDOWN_MS,
  ROSTER,

  emptyBoard,
  validateLayout,
  generateLayout,
  applyHalfLayout,
  legalTargets,
  hasAnyLegalMove,
  resolveCombat,
  maskBoard,
  countPieces,
  inBounds,

  normalizeCode(raw) {
    return String(raw || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "")
  },

  readJson(rec, field, fallback) {
    const raw = rec.get(field)
    if (raw === null || raw === undefined) return fallback
    try {
      const s = typeof raw === "string" ? raw : toString(raw)
      if (!s) return fallback
      const v = JSON.parse(s)
      return v === null || v === undefined ? fallback : v
    } catch (_) {
      return fallback
    }
  },

  roleOf(room, playerKey) {
    if (!playerKey) return "spectator"
    if (room.getString("red_key") === playerKey) return "red"
    if (room.getString("blue_key") === playerKey) return "blue"
    return "spectator"
  },

  serialize(room, playerKey) {
    const role = this.roleOf(room, playerKey)
    const status = room.getString("status")
    const rawBoard = this.readJson(room, "board", emptyBoard())
    const redCmdDead = room.getBool("red_commander_dead")
    const blueCmdDead = room.getBool("blue_commander_dead")
    const counts = countPieces(rawBoard)

    return {
      id: room.id,
      code: room.getString("code"),
      status: status,
      red_joined: !!room.getString("red_key"),
      blue_joined: !!room.getString("blue_key"),
      red_name: room.getString("red_name"),
      blue_name: room.getString("blue_name"),
      red_ready: room.getBool("red_ready"),
      blue_ready: room.getBool("blue_ready"),
      red_commander_dead: redCmdDead,
      blue_commander_dead: blueCmdDead,
      red_left: counts.red,
      blue_left: counts.blue,
      turn: room.getString("turn"),
      board: maskBoard(rawBoard, status, role, redCmdDead, blueCmdDead),
      last_move: this.readJson(room, "last_move", null),
      move_count: room.getInt("move_count") || 0,
      winner: room.getString("winner"),
      win_reason: room.getString("win_reason"),
      draw_by: room.getString("draw_by"),
      rematch_red: room.getBool("rematch_red"),
      rematch_blue: room.getBool("rematch_blue"),
      round: room.getInt("round") || 1,
      red_wins: room.getInt("red_wins") || 0,
      blue_wins: room.getInt("blue_wins") || 0,
      chat: this.readJson(room, "chat", []),
      role: role,
      me_key: playerKey || "",
      updated: room.getString("updated"),
    }
  },

  findRoom(app, rawCode) {
    const code = this.normalizeCode(rawCode)
    if (!code || code.length < 4 || code.length > 12) {
      throw new NotFoundError("没有找到这个房间，请检查房间号。")
    }
    try {
      return app.findFirstRecordByData("junqi_rooms", "code", code)
    } catch (_) {
      throw new NotFoundError("没有找到这个房间，可能已过期或房间号有误。")
    }
  },
}
