/// <reference path="../pb_data/types.d.ts" />
// 在线对战五子棋：免登录凭房间号创建 / 加入 / 落子 / 悔棋 / 认输 / 再来一局 / 聊天 / 观战 / 个人统计。
// 已登录自动用 OpenPH 账号，未登录自动用浏览器游客身份（X-OpenPH-Guest）。不设大厅。

// ---------------- 创建房间 ----------------
routerAdd("POST", "/api/openph/gomoku/rooms", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const GA = require(`${__hooks}/game_auth.js`)
  const G = require(`${__hooks}/gomoku.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)

  const today = $app.countRecords(
    "gomoku_rooms",
    $dbx.exp("black_key = {:k} AND created >= {:t}", { k: player.key, t: lib.shanghaiDayStartUTC() })
  )
  if (today >= G.MAX_ROOMS_PER_DAY) {
    throw new TooManyRequestsError("今天创建的房间太多了，请复用已有房间或明天再来。")
  }

  let code = ""
  for (let i = 0; i < 8; i++) {
    const cand = $security.randomStringWithAlphabet(6, G.CODE_ALPHABET)
    if ($app.countRecords("gomoku_rooms", $dbx.hashExp({ code: cand })) === 0) {
      code = cand
      break
    }
  }
  if (!code) throw new InternalServerError("生成房间号失败，请重试。")

  const rec = new Record($app.findCollectionByNameOrId("gomoku_rooms"))
  rec.set("code", code)
  rec.set("status", "waiting")
  rec.set("black", player.userId)
  rec.set("white", "")
  rec.set("black_key", player.key)
  rec.set("white_key", "")
  rec.set("black_name", player.name)
  rec.set("white_name", "")
  rec.set("turn", "black")
  rec.set("moves", "[]")
  rec.set("winner", "none")
  rec.set("win_reason", "none")
  rec.set("win_line", "[]")
  rec.set("undo_by", "none")
  rec.set("rematch_black", false)
  rec.set("rematch_white", false)
  rec.set("round", 1)
  rec.set("black_wins", 0)
  rec.set("white_wins", 0)
  rec.set("chat", "[]")
  rec.set("round_start_ms", 0)
  $app.save(rec)

  return e.json(200, G.serialize(rec, player.key))
})

// ---------------- 获取房间状态（只读，不占座） ----------------
routerAdd("GET", "/api/openph/gomoku/rooms/{code}", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const G = require(`${__hooks}/gomoku.js`)
  const player = GA.resolvePlayer(e)
  const room = G.findRoom($app, e.request.pathValue("code"))
  return e.json(200, G.serialize(room, player.key))
})

// ---------------- 加入房间（空白位入座，满员则自动观战） ----------------
routerAdd("POST", "/api/openph/gomoku/rooms/{code}/join", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const G = require(`${__hooks}/gomoku.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = G.findRoom(txApp, rawCode)
    const bk = G.blackKeyOf(room)
    const wk = G.whiteKeyOf(room)

    if (bk === player.key) {
      if ((body.name || !player.isGuest) && room.getString("black_name") !== player.name) {
        room.set("black_name", player.name)
        txApp.save(room)
      }
    } else if (wk === player.key) {
      if ((body.name || !player.isGuest) && room.getString("white_name") !== player.name) {
        room.set("white_name", player.name)
        txApp.save(room)
      }
    } else if (!wk && room.getString("status") === "waiting") {
      room.set("white", player.userId)
      room.set("white_key", player.key)
      room.set("white_name", player.name)
      room.set("status", "playing")
      room.set("round_start_ms", Date.now())
      txApp.save(room)
    }
    out = G.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 落子 ----------------
routerAdd("POST", "/api/openph/gomoku/rooms/{code}/move", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const G = require(`${__hooks}/gomoku.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const row = Number(body.row)
  const col = Number(body.col)

  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= G.BOARD_SIZE || col < 0 || col >= G.BOARD_SIZE) {
    throw new BadRequestError("落子位置无效。")
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = G.findRoom(txApp, rawCode)
    const role = G.roleOf(room, player.key)
    if (role !== "black" && role !== "white") {
      throw new ForbiddenError("你当前处于观战模式，不能落子。")
    }
    const status = room.getString("status")
    if (status === "waiting") throw new BadRequestError("对手还没加入房间，请稍候。")
    if (status !== "playing") throw new BadRequestError("本局已经结束了。")
    if (room.getString("turn") !== role) throw new BadRequestError("还没轮到你落子。")

    const moves = G.readJsonArray(room, "moves")
    const board = G.buildBoard(moves)
    if (board[row][col] !== 0) throw new BadRequestError("这个位置已经有棋子了。")

    const stone = role === "black" ? 1 : 2
    moves.push([row, col])
    board[row][col] = stone
    room.set("moves", JSON.stringify(moves))
    room.set("undo_by", "none")

    const winLine = G.findWinLine(board, row, col, stone)
    let finishedWinner = ""
    let finishedReason = ""
    if (winLine) {
      room.set("status", "finished")
      room.set("winner", role)
      room.set("win_reason", "five")
      room.set("win_line", JSON.stringify(winLine))
      if (role === "black") room.set("black_wins", (room.getInt("black_wins") || 0) + 1)
      else room.set("white_wins", (room.getInt("white_wins") || 0) + 1)
      finishedWinner = role
      finishedReason = "five"
    } else if (moves.length >= G.BOARD_SIZE * G.BOARD_SIZE) {
      room.set("status", "finished")
      room.set("winner", "draw")
      room.set("win_reason", "draw")
      room.set("win_line", "[]")
      finishedWinner = "draw"
      finishedReason = "draw"
    } else {
      room.set("turn", role === "black" ? "white" : "black")
    }

    txApp.save(room)
    if (finishedWinner) G.recordMatch(txApp, room, moves, finishedWinner, finishedReason)
    out = G.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 悔棋（请求 / 取消 / 同意 / 拒绝） ----------------
routerAdd("POST", "/api/openph/gomoku/rooms/{code}/undo", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const G = require(`${__hooks}/gomoku.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const action = String(body.action || "")
  if (["request", "cancel", "accept", "reject"].indexOf(action) < 0) {
    throw new BadRequestError("无效的悔棋操作。")
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = G.findRoom(txApp, rawCode)
    const role = G.roleOf(room, player.key)
    if (role !== "black" && role !== "white") {
      throw new ForbiddenError("观战者不能操作悔棋。")
    }
    if (room.getString("status") !== "playing") {
      throw new BadRequestError("当前不在对局中。")
    }

    const opp = role === "black" ? "white" : "black"
    const moves = G.readJsonArray(room, "moves")
    const curUndo = room.getString("undo_by")

    if (action === "request") {
      const minMoves = role === "black" ? 1 : 2
      if (moves.length < minMoves) throw new BadRequestError("你还没有落子，无法悔棋。")
      if (curUndo === role) {
        out = G.serialize(room, player.key)
        return
      }
      if (curUndo === opp) throw new BadRequestError("对方正在请求悔棋，请先回应。")
      room.set("undo_by", role)
    } else if (action === "cancel") {
      if (curUndo !== role) throw new BadRequestError("当前没有你发起的悔棋请求。")
      room.set("undo_by", "none")
    } else if (action === "reject") {
      if (curUndo !== opp) throw new BadRequestError("当前没有待处理的悔棋请求。")
      room.set("undo_by", "none")
    } else if (action === "accept") {
      if (curUndo !== opp) throw new BadRequestError("当前没有待处理的悔棋请求。")
      const popCount = room.getString("turn") === role ? 1 : 2
      if (moves.length < popCount) throw new BadRequestError("棋盘步数不足，无法悔棋。")
      moves.splice(moves.length - popCount, popCount)
      room.set("moves", JSON.stringify(moves))
      room.set("turn", opp)
      room.set("undo_by", "none")
    }

    txApp.save(room)
    out = G.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 认输 ----------------
routerAdd("POST", "/api/openph/gomoku/rooms/{code}/resign", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const G = require(`${__hooks}/gomoku.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = G.findRoom(txApp, rawCode)
    const role = G.roleOf(room, player.key)
    if (role !== "black" && role !== "white") {
      throw new ForbiddenError("观战者不能认输。")
    }
    if (room.getString("status") !== "playing") {
      throw new BadRequestError("当前不在对局中。")
    }

    const opp = role === "black" ? "white" : "black"
    room.set("status", "finished")
    room.set("winner", opp)
    room.set("win_reason", "resign")
    room.set("win_line", "[]")
    room.set("undo_by", "none")
    if (opp === "black") room.set("black_wins", (room.getInt("black_wins") || 0) + 1)
    else room.set("white_wins", (room.getInt("white_wins") || 0) + 1)

    txApp.save(room)
    G.recordMatch(txApp, room, G.readJsonArray(room, "moves"), opp, "resign")
    out = G.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 再来一局（双方确认后自动交换先手） ----------------
routerAdd("POST", "/api/openph/gomoku/rooms/{code}/rematch", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const G = require(`${__hooks}/gomoku.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = G.findRoom(txApp, rawCode)
    const role = G.roleOf(room, player.key)
    if (role !== "black" && role !== "white") {
      throw new ForbiddenError("观战者不能发起再来一局。")
    }
    if (room.getString("status") !== "finished") {
      throw new BadRequestError("本局还没结束。")
    }

    if (role === "black") room.set("rematch_black", true)
    else room.set("rematch_white", true)

    if (room.getBool("rematch_black") && room.getBool("rematch_white")) {
      const oldBlack = room.getString("black")
      const oldWhite = room.getString("white")
      const oldBlackKey = G.blackKeyOf(room)
      const oldWhiteKey = G.whiteKeyOf(room)
      const oldBlackName = room.getString("black_name")
      const oldWhiteName = room.getString("white_name")
      const oldBlackWins = room.getInt("black_wins") || 0
      const oldWhiteWins = room.getInt("white_wins") || 0

      room.set("black", oldWhite)
      room.set("white", oldBlack)
      room.set("black_key", oldWhiteKey)
      room.set("white_key", oldBlackKey)
      room.set("black_name", oldWhiteName)
      room.set("white_name", oldBlackName)
      room.set("black_wins", oldWhiteWins)
      room.set("white_wins", oldBlackWins)
      room.set("status", "playing")
      room.set("turn", "black")
      room.set("moves", "[]")
      room.set("winner", "none")
      room.set("win_reason", "none")
      room.set("win_line", "[]")
      room.set("undo_by", "none")
      room.set("rematch_black", false)
      room.set("rematch_white", false)
      room.set("round", (room.getInt("round") || 1) + 1)
      room.set("round_start_ms", Date.now())
    }

    txApp.save(room)
    out = G.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 双方聊天（仅对局双方可发，最多保留最近 60 条） ----------------
routerAdd("POST", "/api/openph/gomoku/rooms/{code}/chat", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const G = require(`${__hooks}/gomoku.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)
  const rawCode = e.request.pathValue("code")
  const text = String(body.text || "").replace(/\s+/g, " ").trim()

  if (!text) throw new BadRequestError("请输入消息内容。")
  if ([...text].length > G.CHAT_MAX_LEN) {
    throw new BadRequestError(`每条消息最多 ${G.CHAT_MAX_LEN} 个字。`)
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = G.findRoom(txApp, rawCode)
    const role = G.roleOf(room, player.key)
    if (role !== "black" && role !== "white") {
      throw new ForbiddenError("观战模式暂不支持发言。")
    }

    const chat = G.readJsonArray(room, "chat")
    const now = Date.now()
    for (let i = chat.length - 1; i >= 0; i--) {
      if (chat[i] && chat[i].uid === player.key) {
        if (now - Number(chat[i].at || 0) < G.CHAT_COOLDOWN_MS) {
          throw new TooManyRequestsError("发得太快啦，慢一点。")
        }
        break
      }
    }

    const senderName = role === "black" ? (room.getString("black_name") || player.name) : (room.getString("white_name") || player.name)
    chat.push({
      id: $security.randomString(8),
      uid: player.key,
      role: role,
      name: senderName,
      text: text,
      at: now,
    })
    if (chat.length > G.CHAT_MAX_ITEMS) {
      chat.splice(0, chat.length - G.CHAT_MAX_ITEMS)
    }
    room.set("chat", JSON.stringify(chat))
    txApp.save(room)
    out = G.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 个人五子棋统计（仅返回当前登录用户或当前浏览器游客自己的战绩） ----------------
routerAdd("GET", "/api/openph/gomoku/stats", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const G = require(`${__hooks}/gomoku.js`)
  const player = GA.resolvePlayer(e)
  const rows = player.userId
    ? $app.findRecordsByFilter(
        "gomoku_matches",
        "black_key = {:k} || white_key = {:k} || black = {:u} || white = {:u}",
        "created",
        1000,
        0,
        { k: player.key, u: player.userId }
      )
    : $app.findRecordsByFilter(
        "gomoku_matches",
        "black_key = {:k} || white_key = {:k}",
        "created",
        1000,
        0,
        { k: player.key }
      )
  const out = G.computeUserStats(rows, player.key)
  out.is_guest = player.isGuest
  return e.json(200, out)
})

// ---------------- 每小时清理超过 24 小时无活动的房间 ----------------
cronAdd("openph_gomoku_cleanup", "17 * * * *", () => {
  try {
    const lib = require(`${__hooks}/lib.js`)
    const G = require(`${__hooks}/gomoku.js`)
    const cutoff = lib.pbDate(Date.now() - G.ROOM_TTL_MS)
    $app.db()
      .newQuery("DELETE FROM gomoku_rooms WHERE updated < {:c}")
      .bind({ c: cutoff })
      .execute()
  } catch (_) {}
})
