// 国际象棋完整规则引擎与房间辅助（模块，在 handler 内用 require(`${__hooks}/chess.js`) 引入）

const INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const MAX_ROOMS_PER_DAY = 40
const ROOM_TTL_MS = 24 * 3600 * 1000
const CHAT_MAX_LEN = 120
const CHAT_MAX_ITEMS = 60
const CHAT_COOLDOWN_MS = 800
const FILES = "abcdefgh"

function isUpper(ch) { return ch >= "A" && ch <= "Z" }
function pieceColor(ch) { return !ch ? "" : (isUpper(ch) ? "w" : "b") }
function sqToRC(sq) {
  if (typeof sq !== "string" || sq.length !== 2) return null
  const c = FILES.indexOf(sq[0])
  const r = 8 - parseInt(sq[1], 10)
  if (c < 0 || c > 7 || isNaN(r) || r < 0 || r > 7) return null
  return [r, c]
}
function rcToSq(r, c) { return FILES[c] + String(8 - r) }
function cloneBoard(b) { return b.map((row) => row.slice()) }

function parseFen(fen) {
  const parts = String(fen || INITIAL_FEN).trim().split(/\s+/)
  const rows = parts[0].split("/")
  const board = []
  for (let r = 0; r < 8; r++) {
    const line = []
    const src = rows[r] || "8"
    for (let i = 0; i < src.length; i++) {
      const ch = src[i]
      if (ch >= "1" && ch <= "8") {
        for (let k = 0; k < parseInt(ch, 10); k++) line.push("")
      } else {
        line.push(ch)
      }
    }
    while (line.length < 8) line.push("")
    board.push(line)
  }
  return {
    board,
    turn: parts[1] === "b" ? "b" : "w",
    castling: parts[2] && parts[2] !== "-" ? parts[2] : "",
    ep: parts[3] && parts[3] !== "-" ? parts[3] : "",
    halfmove: parseInt(parts[4] || "0", 10) || 0,
    fullmove: parseInt(parts[5] || "1", 10) || 1,
  }
}

function toFen(st) {
  const rows = []
  for (let r = 0; r < 8; r++) {
    let s = ""
    let empty = 0
    for (let c = 0; c < 8; c++) {
      const p = st.board[r][c]
      if (!p) {
        empty += 1
      } else {
        if (empty) { s += String(empty); empty = 0 }
        s += p
      }
    }
    if (empty) s += String(empty)
    rows.push(s)
  }
  return [
    rows.join("/"),
    st.turn,
    st.castling || "-",
    st.ep || "-",
    String(st.halfmove || 0),
    String(st.fullmove || 1),
  ].join(" ")
}

function posKey(fen) {
  return String(fen || "").split(/\s+/).slice(0, 4).join(" ")
}

function findKing(board, color) {
  const target = color === "w" ? "K" : "k"
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === target) return [r, c]
    }
  }
  return null
}

function isSquareAttacked(board, r, c, byColor) {
  const pawnDir = byColor === "w" ? 1 : -1
  const pawnCh = byColor === "w" ? "P" : "p"
  for (let dc = -1; dc <= 1; dc += 2) {
    const pr = r + pawnDir
    const pc = c + dc
    if (pr >= 0 && pr < 8 && pc >= 0 && pc < 8 && board[pr][pc] === pawnCh) return true
  }

  const knightCh = byColor === "w" ? "N" : "n"
  const kJumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
  for (let i = 0; i < kJumps.length; i++) {
    const nr = r + kJumps[i][0], nc = c + kJumps[i][1]
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === knightCh) return true
  }

  const kingCh = byColor === "w" ? "K" : "k"
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const nr = r + dr, nc = c + dc
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === kingCh) return true
    }
  }

  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]]
  const bCh = byColor === "w" ? "B" : "b"
  const qCh = byColor === "w" ? "Q" : "q"
  for (let i = 0; i < diagDirs.length; i++) {
    let nr = r + diagDirs[i][0], nc = c + diagDirs[i][1]
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc]
      if (p) {
        if (p === bCh || p === qCh) return true
        break
      }
      nr += diagDirs[i][0]; nc += diagDirs[i][1]
    }
  }

  const orthDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]]
  const rCh = byColor === "w" ? "R" : "r"
  for (let i = 0; i < orthDirs.length; i++) {
    let nr = r + orthDirs[i][0], nc = c + orthDirs[i][1]
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr][nc]
      if (p) {
        if (p === rCh || p === qCh) return true
        break
      }
      nr += orthDirs[i][0]; nc += orthDirs[i][1]
    }
  }
  return false
}

function isKingInCheck(board, color) {
  const k = findKing(board, color)
  if (!k) return false
  return isSquareAttacked(board, k[0], k[1], color === "w" ? "b" : "w")
}

function applyMove(st, mv) {
  const b = cloneBoard(st.board)
  const color = st.turn
  const opp = color === "w" ? "b" : "w"
  const piece = b[mv.fr][mv.fc]
  const low = piece.toLowerCase()
  let captured = b[mv.tr][mv.tc]

  b[mv.fr][mv.fc] = ""
  if (mv.isEp) {
    captured = b[mv.fr][mv.tc]
    b[mv.fr][mv.tc] = ""
  }
  const placed = mv.promo ? (color === "w" ? mv.promo.toUpperCase() : mv.promo.toLowerCase()) : piece
  b[mv.tr][mv.tc] = placed

  if (mv.isCastle === "K") {
    b[mv.fr][5] = b[mv.fr][7]
    b[mv.fr][7] = ""
  } else if (mv.isCastle === "Q") {
    b[mv.fr][3] = b[mv.fr][0]
    b[mv.fr][0] = ""
  }

  let castling = st.castling
  if (low === "k") {
    castling = color === "w" ? castling.replace(/[KQ]/g, "") : castling.replace(/[kq]/g, "")
  }
  if ((mv.fr === 7 && mv.fc === 7) || (mv.tr === 7 && mv.tc === 7)) castling = castling.replace("K", "")
  if ((mv.fr === 7 && mv.fc === 0) || (mv.tr === 7 && mv.tc === 0)) castling = castling.replace("Q", "")
  if ((mv.fr === 0 && mv.fc === 7) || (mv.tr === 0 && mv.tc === 7)) castling = castling.replace("k", "")
  if ((mv.fr === 0 && mv.fc === 0) || (mv.tr === 0 && mv.tc === 0)) castling = castling.replace("q", "")

  let ep = ""
  if (low === "p" && Math.abs(mv.tr - mv.fr) === 2) {
    ep = rcToSq((mv.fr + mv.tr) / 2, mv.fc)
  }

  const halfmove = low === "p" || captured ? 0 : st.halfmove + 1
  const fullmove = color === "b" ? st.fullmove + 1 : st.fullmove

  return {
    board: b,
    turn: opp,
    castling,
    ep,
    halfmove,
    fullmove,
    captured,
  }
}

function legalMoves(st) {
  const color = st.turn
  const opp = color === "w" ? "b" : "w"
  const b = st.board
  const pseudo = []

  const pushMove = (fr, fc, tr, tc, extra) => {
    const piece = b[fr][fc]
    const low = piece.toLowerCase()
    const isPromo = low === "p" && (tr === 0 || tr === 7)
    if (isPromo) {
      for (const pr of ["q", "r", "b", "n"]) {
        pseudo.push(Object.assign({ fr, fc, tr, tc, from: rcToSq(fr, fc), to: rcToSq(tr, tc), piece, promo: pr }, extra || {}))
      }
    } else {
      pseudo.push(Object.assign({ fr, fc, tr, tc, from: rcToSq(fr, fc), to: rcToSq(tr, tc), piece, promo: "" }, extra || {}))
    }
  }

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c]
      if (!p || pieceColor(p) !== color) continue
      const low = p.toLowerCase()

      if (low === "p") {
        const dir = color === "w" ? -1 : 1
        const startRow = color === "w" ? 6 : 1
        const r1 = r + dir
        if (r1 >= 0 && r1 < 8 && !b[r1][c]) {
          pushMove(r, c, r1, c)
          const r2 = r + dir * 2
          if (r === startRow && !b[r2][c]) pushMove(r, c, r2, c)
        }
        for (let dc = -1; dc <= 1; dc += 2) {
          const nc = c + dc
          if (r1 < 0 || r1 > 7 || nc < 0 || nc > 7) continue
          const target = b[r1][nc]
          if (target && pieceColor(target) === opp) {
            pushMove(r, c, r1, nc)
          } else if (st.ep && rcToSq(r1, nc) === st.ep) {
            pushMove(r, c, r1, nc, { isEp: true })
          }
        }
      } else if (low === "n") {
        const jumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
        for (let i = 0; i < jumps.length; i++) {
          const nr = r + jumps[i][0], nc = c + jumps[i][1]
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && pieceColor(b[nr][nc]) !== color) {
            pushMove(r, c, nr, nc)
          }
        }
      } else if (low === "b" || low === "r" || low === "q") {
        const dirs = []
        if (low === "b" || low === "q") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1])
        if (low === "r" || low === "q") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1])
        for (let i = 0; i < dirs.length; i++) {
          let nr = r + dirs[i][0], nc = c + dirs[i][1]
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const t = b[nr][nc]
            if (!t) {
              pushMove(r, c, nr, nc)
            } else {
              if (pieceColor(t) === opp) pushMove(r, c, nr, nc)
              break
            }
            nr += dirs[i][0]; nc += dirs[i][1]
          }
        }
      } else if (low === "k") {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue
            const nr = r + dr, nc = c + dc
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && pieceColor(b[nr][nc]) !== color) {
              pushMove(r, c, nr, nc)
            }
          }
        }
        // 王车易位
        const homeRow = color === "w" ? 7 : 0
        if (r === homeRow && c === 4 && !isSquareAttacked(b, homeRow, 4, opp)) {
          const kRight = color === "w" ? "K" : "k"
          const qRight = color === "w" ? "Q" : "q"
          const rookCh = color === "w" ? "R" : "r"
          if (st.castling.indexOf(kRight) >= 0 && b[homeRow][7] === rookCh && !b[homeRow][5] && !b[homeRow][6]) {
            if (!isSquareAttacked(b, homeRow, 5, opp) && !isSquareAttacked(b, homeRow, 6, opp)) {
              pushMove(homeRow, 4, homeRow, 6, { isCastle: "K" })
            }
          }
          if (st.castling.indexOf(qRight) >= 0 && b[homeRow][0] === rookCh && !b[homeRow][1] && !b[homeRow][2] && !b[homeRow][3]) {
            if (!isSquareAttacked(b, homeRow, 3, opp) && !isSquareAttacked(b, homeRow, 2, opp)) {
              pushMove(homeRow, 4, homeRow, 2, { isCastle: "Q" })
            }
          }
        }
      }
    }
  }

  const legal = []
  for (let i = 0; i < pseudo.length; i++) {
    const mv = pseudo[i]
    const next = applyMove(st, mv)
    if (!isKingInCheck(next.board, color)) {
      legal.push(mv)
    }
  }
  return legal
}

function isInsufficientMaterial(board) {
  const minors = []
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue
      const low = p.toLowerCase()
      if (low === "k") continue
      if (low === "p" || low === "r" || low === "q") return false
      minors.push({ low, sqColor: (r + c) % 2 })
    }
  }
  if (minors.length <= 1) return true // K vs K, K+B vs K, K+N vs K
  if (minors.length === 2 && minors[0].low === "b" && minors[1].low === "b" && minors[0].sqColor === minors[1].sqColor) {
    return true
  }
  return false
}

function makeSan(st, mv, allLegal, nextSt, nextLegalCount, oppInCheck) {
  let san = ""
  if (mv.isCastle === "K") {
    san = "O-O"
  } else if (mv.isCastle === "Q") {
    san = "O-O-O"
  } else {
    const low = mv.piece.toLowerCase()
    const isCap = !!st.board[mv.tr][mv.tc] || !!mv.isEp
    if (low === "p") {
      if (isCap) san += FILES[mv.fc] + "x"
      san += mv.to
      if (mv.promo) san += "=" + mv.promo.toUpperCase()
    } else {
      san += low.toUpperCase()
      const ambig = allLegal.filter((m) => m !== mv && m.piece === mv.piece && m.tr === mv.tr && m.tc === mv.tc)
      if (ambig.length) {
        const sameFile = ambig.some((m) => m.fc === mv.fc)
        const sameRank = ambig.some((m) => m.fr === mv.fr)
        if (!sameFile) san += FILES[mv.fc]
        else if (!sameRank) san += String(8 - mv.fr)
        else san += mv.from
      }
      if (isCap) san += "x"
      san += mv.to
    }
  }
  if (oppInCheck) san += nextLegalCount === 0 ? "#" : "+"
  return san
}

module.exports = {
  INITIAL_FEN,
  CODE_ALPHABET,
  MAX_ROOMS_PER_DAY,
  ROOM_TTL_MS,
  CHAT_MAX_LEN,
  CHAT_MAX_ITEMS,
  CHAT_COOLDOWN_MS,

  parseFen,
  toFen,
  posKey,
  legalMoves,
  applyMove,
  isKingInCheck,
  isInsufficientMaterial,
  makeSan,
  sqToRC,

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

  roleOf(room, playerKey) {
    if (!playerKey) return "spectator"
    if (room.getString("white_key") === playerKey) return "w"
    if (room.getString("black_key") === playerKey) return "b"
    return "spectator"
  },

  serialize(room, playerKey) {
    return {
      id: room.id,
      code: room.getString("code"),
      status: room.getString("status"),
      white_joined: !!room.getString("white_key"),
      black_joined: !!room.getString("black_key"),
      white_name: room.getString("white_name"),
      black_name: room.getString("black_name"),
      turn: room.getString("turn"),
      fen: room.getString("fen") || INITIAL_FEN,
      moves: this.readJsonArray(room, "moves"),
      winner: room.getString("winner"),
      win_reason: room.getString("win_reason"),
      in_check: room.getBool("in_check"),
      undo_by: room.getString("undo_by"),
      draw_by: room.getString("draw_by"),
      rematch_w: room.getBool("rematch_w"),
      rematch_b: room.getBool("rematch_b"),
      round: room.getInt("round") || 1,
      white_wins: room.getInt("white_wins") || 0,
      black_wins: room.getInt("black_wins") || 0,
      chat: this.readJsonArray(room, "chat"),
      role: this.roleOf(room, playerKey),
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
      return app.findFirstRecordByData("chess_rooms", "code", code)
    } catch (_) {
      throw new NotFoundError("没有找到这个房间，可能已过期或房间号有误。")
    }
  },
}
