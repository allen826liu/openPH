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

  blackKeyOf(rec) {
    const k = rec.getString("black_key")
    if (k) return k
    const id = rec.getString("black")
    return id ? "u:" + id : ""
  },

  whiteKeyOf(rec) {
    const k = rec.getString("white_key")
    if (k) return k
    const id = rec.getString("white")
    return id ? "u:" + id : ""
  },

  roleOf(room, playerKey) {
    if (!playerKey) return "spectator"
    if (this.blackKeyOf(room) === playerKey) return "black"
    if (this.whiteKeyOf(room) === playerKey) return "white"
    return "spectator"
  },

  serialize(room, playerKey) {
    return {
      id: room.id,
      code: room.getString("code"),
      status: room.getString("status"),
      black: room.getString("black"),
      white: room.getString("white"),
      black_joined: !!this.blackKeyOf(room),
      white_joined: !!this.whiteKeyOf(room),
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
      role: this.roleOf(room, playerKey),
      me_key: playerKey || "",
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

  coordLabel(move) {
    if (!Array.isArray(move) || move.length !== 2) return ""
    const r = Number(move[0])
    const c = Number(move[1])
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return ""
    const cols = "ABCDEFGHIJKLMNO"
    return cols[c] + String(BOARD_SIZE - r)
  },

  // 每局结束时写入 gomoku_matches（在 move / resign 事务中调用）
  recordMatch(txApp, room, moves, winner, winReason) {
    try {
      const col = txApp.findCollectionByNameOrId("gomoku_matches")
      const rec = new Record(col)
      const startMs = room.getInt("round_start_ms") || 0
      const durationSec = startMs > 0 ? Math.max(1, Math.min(86400, Math.round((Date.now() - startMs) / 1000))) : 0
      const list = Array.isArray(moves) ? moves : []
      rec.set("room_code", room.getString("code"))
      rec.set("round", room.getInt("round") || 1)
      rec.set("black", room.getString("black"))
      rec.set("white", room.getString("white"))
      rec.set("black_key", this.blackKeyOf(room))
      rec.set("white_key", this.whiteKeyOf(room))
      rec.set("black_name", room.getString("black_name"))
      rec.set("white_name", room.getString("white_name"))
      rec.set("winner", winner)
      rec.set("win_reason", winReason)
      rec.set("move_count", list.length)
      rec.set("opening", list.length > 0 ? this.coordLabel(list[0]) : "")
      rec.set("duration_sec", durationSec)
      txApp.save(rec)
    } catch (_) {
      // 统计写入失败不影响正常判胜落库
    }
  },

  // 仅针对当前玩家（登录用户或当前浏览器游客）汇总详细五子棋统计
  computeUserStats(rows, playerKey) {
    const pct = (w, n) => (n > 0 ? Math.round((w * 1000) / n) / 10 : 0)
    const avg = (sum, n) => (n > 0 ? Math.round((sum * 10) / n) / 10 : 0)

    const sideInit = () => ({ total: 0, wins: 0, losses: 0, draws: 0, movesSum: 0 })
    const black = sideInit()
    const white = sideInit()
    const reasons = { win_five: 0, win_resign: 0, loss_five: 0, loss_resign: 0, draws: 0 }

    const bucketDefs = [
      { key: "blitz", min: 0, max: 20 },
      { key: "mid", min: 21, max: 40 },
      { key: "long", min: 41, max: 70 },
      { key: "marathon", min: 71, max: 999 },
    ]
    const buckets = bucketDefs.map((b) => ({ key: b.key, total: 0, wins: 0, losses: 0, draws: 0 }))

    const oppMap = {}
    const openingMap = {}
    const tianyuan = { total: 0, wins: 0 }
    const otherOpen = { total: 0, wins: 0 }
    const dailyMap = {}

    let total = 0
    let wins = 0
    let losses = 0
    let draws = 0
    let movesSum = 0
    let winMovesSum = 0
    let lossMovesSum = 0
    let myTotalStones = 0
    let fastestWinMoves = 0
    let fastestWinSec = 0
    let longestMoves = 0
    let durationSum = 0
    let durationCount = 0

    let curType = "none"
    let curCount = 0
    let bestWinStreak = 0
    let worstLossStreak = 0
    let runWin = 0
    let runLoss = 0

    const trendAll = []
    const recentAll = []

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]
      const isBlack = this.blackKeyOf(r) === playerKey
      const isWhite = this.whiteKeyOf(r) === playerKey
      if (!isBlack && !isWhite) continue

      const color = isBlack ? "black" : "white"
      const winner = r.getString("winner")
      const reason = r.getString("win_reason")
      const mc = r.getInt("move_count") || 0
      const dur = r.getInt("duration_sec") || 0
      const opening = r.getString("opening") || ""
      const created = r.getString("created") || ""

      let res = "draw"
      if (winner === color) res = "win"
      else if (winner === "black" || winner === "white") res = "loss"

      total += 1
      movesSum += mc
      if (mc > longestMoves) longestMoves = mc
      myTotalStones += color === "black" ? Math.ceil(mc / 2) : Math.floor(mc / 2)
      if (dur > 0) {
        durationSum += dur
        durationCount += 1
      }

      const side = color === "black" ? black : white
      side.total += 1
      side.movesSum += mc

      if (res === "win") {
        wins += 1
        side.wins += 1
        winMovesSum += mc
        if (reason === "five") reasons.win_five += 1
        else if (reason === "resign") reasons.win_resign += 1
        if (mc > 0 && (fastestWinMoves === 0 || mc < fastestWinMoves)) fastestWinMoves = mc
        if (dur > 0 && (fastestWinSec === 0 || dur < fastestWinSec)) fastestWinSec = dur
        runWin += 1
        runLoss = 0
        if (runWin > bestWinStreak) bestWinStreak = runWin
      } else if (res === "loss") {
        losses += 1
        side.losses += 1
        lossMovesSum += mc
        if (reason === "five") reasons.loss_five += 1
        else if (reason === "resign") reasons.loss_resign += 1
        runLoss += 1
        runWin = 0
        if (runLoss > worstLossStreak) worstLossStreak = runLoss
      } else {
        draws += 1
        side.draws += 1
        reasons.draws += 1
        runWin = 0
        runLoss = 0
      }

      if (res === curType) curCount += 1
      else {
        curType = res
        curCount = 1
      }

      // 手数区间
      for (let b = 0; b < bucketDefs.length; b++) {
        if (mc >= bucketDefs[b].min && mc <= bucketDefs[b].max) {
          buckets[b].total += 1
          if (res === "win") buckets[b].wins += 1
          else if (res === "loss") buckets[b].losses += 1
          else buckets[b].draws += 1
          break
        }
      }

      // 先手开局统计
      if (color === "black" && opening) {
        if (!openingMap[opening]) openingMap[opening] = { coord: opening, total: 0, wins: 0 }
        openingMap[opening].total += 1
        if (res === "win") openingMap[opening].wins += 1
        if (opening === "H8") {
          tianyuan.total += 1
          if (res === "win") tianyuan.wins += 1
        } else {
          otherOpen.total += 1
          if (res === "win") otherOpen.wins += 1
        }
      }

      // 对手交手统计
      const oppId = isBlack ? this.whiteKeyOf(r) : this.blackKeyOf(r)
      const oppName = (isBlack ? r.getString("white_name") : r.getString("black_name")) || "对手"
      const oppKey = oppId || ("name:" + oppName)
      if (!oppMap[oppKey]) oppMap[oppKey] = { id: oppId, name: oppName, total: 0, wins: 0, losses: 0, draws: 0 }
      oppMap[oppKey].name = oppName
      oppMap[oppKey].total += 1
      if (res === "win") oppMap[oppKey].wins += 1
      else if (res === "loss") oppMap[oppKey].losses += 1
      else oppMap[oppKey].draws += 1

      // 上海日期统计（created 为 UTC "YYYY-MM-DD HH:MM:SS.SSSZ"）
      let shDay = ""
      if (created) {
        const ms = Date.parse(created.replace(" ", "T"))
        if (!isNaN(ms)) shDay = new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10)
      }
      if (shDay) {
        if (!dailyMap[shDay]) dailyMap[shDay] = { day: shDay, total: 0, wins: 0, losses: 0, draws: 0 }
        dailyMap[shDay].total += 1
        if (res === "win") dailyMap[shDay].wins += 1
        else if (res === "loss") dailyMap[shDay].losses += 1
        else dailyMap[shDay].draws += 1
      }

      trendAll.push({
        idx: total,
        win_rate: pct(wins, total),
        result: res === "win" ? "W" : res === "loss" ? "L" : "D",
      })

      recentAll.push({
        id: r.id,
        room_code: r.getString("room_code"),
        round: r.getInt("round") || 1,
        color: color,
        opp_name: oppName,
        result: res,
        reason: reason,
        move_count: mc,
        opening: opening,
        duration_sec: dur,
        created: created,
      })
    }

    // 最近 14 天（上海时间）每日活动
    const daily = []
    const nowSh = Date.now() + 8 * 3600 * 1000
    for (let d = 13; d >= 0; d--) {
      const dayStr = new Date(nowSh - d * 24 * 3600 * 1000).toISOString().slice(0, 10)
      daily.push(dailyMap[dayStr] || { day: dayStr, total: 0, wins: 0, losses: 0, draws: 0 })
    }

    const opponents = Object.keys(oppMap)
      .map((k) => {
        const o = oppMap[k]
        return {
          name: o.name,
          total: o.total,
          wins: o.wins,
          losses: o.losses,
          draws: o.draws,
          win_rate: pct(o.wins, o.total),
        }
      })
      .sort((a, b) => b.total - a.total || b.win_rate - a.win_rate)
      .slice(0, 10)

    const topOpenings = Object.keys(openingMap)
      .map((k) => {
        const o = openingMap[k]
        return { coord: o.coord, total: o.total, wins: o.wins, win_rate: pct(o.wins, o.total) }
      })
      .sort((a, b) => b.total - a.total || b.win_rate - a.win_rate)
      .slice(0, 5)

    return {
      overview: {
        total,
        wins,
        losses,
        draws,
        win_rate: pct(wins, total),
        current_streak: { type: curType, count: curCount },
        best_win_streak: bestWinStreak,
        worst_loss_streak: worstLossStreak,
        recent_form: trendAll.slice(-10).map((x) => x.result),
      },
      black: {
        total: black.total,
        wins: black.wins,
        losses: black.losses,
        draws: black.draws,
        win_rate: pct(black.wins, black.total),
        avg_moves: avg(black.movesSum, black.total),
      },
      white: {
        total: white.total,
        wins: white.wins,
        losses: white.losses,
        draws: white.draws,
        win_rate: pct(white.wins, white.total),
        avg_moves: avg(white.movesSum, white.total),
      },
      reasons,
      pace: {
        avg_moves: avg(movesSum, total),
        avg_win_moves: avg(winMovesSum, wins),
        avg_loss_moves: avg(lossMovesSum, losses),
        fastest_win_moves: fastestWinMoves,
        fastest_win_sec: fastestWinSec,
        longest_moves: longestMoves,
        avg_duration_sec: durationCount > 0 ? Math.round(durationSum / durationCount) : 0,
        total_duration_sec: durationSum,
        my_total_stones: myTotalStones,
      },
      buckets: buckets.map((b) => ({
        key: b.key,
        total: b.total,
        wins: b.wins,
        losses: b.losses,
        draws: b.draws,
        win_rate: pct(b.wins, b.total),
      })),
      openings: {
        tianyuan: { total: tianyuan.total, wins: tianyuan.wins, win_rate: pct(tianyuan.wins, tianyuan.total) },
        other: { total: otherOpen.total, wins: otherOpen.wins, win_rate: pct(otherOpen.wins, otherOpen.total) },
        top: topOpenings,
      },
      opponents,
      trend: trendAll.slice(-30),
      daily,
      recent: recentAll.slice(-30).reverse(),
    }
  },
}
