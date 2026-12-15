/// <reference path="../pb_data/types.d.ts" />
// 在线对战四子棋（Connect Four）：免登录凭房间号创建 / 加入 / 投子 / 悔棋 / 认输 / 换先手再来一局 / 聊天 / 观战。

// ---------------- 创建房间 ----------------
routerAdd("POST", "/api/openph/connect4/rooms", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const GA = require(`${__hooks}/game_auth.js`)
  const C = require(`${__hooks}/connect4.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)

  const today = $app.countRecords(
    "connect4_rooms",
    $dbx.exp("red_key = {:k} AND created >= {:t}", { k: player.key, t: lib.shanghaiDayStartUTC() })
  )
  if (today >= C.MAX_ROOMS_PER_DAY) {
    throw new TooManyRequestsError("今天创建的房间太多了，请复用已有房间或明天再来。")
  }

  let code = ""
  for (let i = 0; i < 8; i++) {
    const cand = $security.randomStringWithAlphabet(6, C.CODE_ALPHABET)
    if ($app.countRecords("connect4_rooms", $dbx.hashExp({ code: cand })) === 0) {
      code = cand
      break
    }
  }
  if (!code) throw new InternalServerError("生成房间号失败，请重试。")

  const rec = new Record($app.findCollectionByNameOrId("connect4_rooms"))
  rec.set("code", code)
  rec.set("status", "waiting")
  rec.set("red", player.userId)
  rec.set("yellow", "")
  rec.set("red_key", player.key)
  rec.set("yellow_key", "")
  rec.set("red_name", player.name)
  rec.set("yellow_name", "")
  rec.set("turn", "red")
  rec.set("moves", "[]")
  rec.set("winner", "none")
  rec.set("win_reason", "none")
  rec.set("win_line", "[]")
  rec.set("undo_by", "none")
  rec.set("rematch_red", false)
  rec.set("rematch_yellow", false)
  rec.set("round", 1)
  rec.set("red_wins", 0)
  rec.set("yellow_wins", 0)
  rec.set("chat", "[]")
  $app.save(rec)

  return e.json(200, C.serialize(rec, player.key))
})

// ---------------- 获取房间状态 ----------------
routerAdd("GET", "/api/openph/connect4/rooms/{code}", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const C = require(`${__hooks}/connect4.js`)
  const player = GA.resolvePlayer(e)
  const room = C.findRoom($app, e.request.pathValue("code"))
  return e.json(200, C.serialize(room, player.key))
})

// ---------------- 加入房间（空黄位入座，满员自动观战） ----------------
routerAdd("POST", "/api/openph/connect4/rooms/{code}/join", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const C = require(`${__hooks}/connect4.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = C.findRoom(txApp, rawCode)
    const rk = C.redKeyOf(room)
    const yk = C.yellowKeyOf(room)

    if (rk === player.key) {
      if ((body.name || !player.isGuest) && room.getString("red_name") !== player.name) {
        room.set("red_name", player.name)
        txApp.save(room)
      }
    } else if (yk === player.key) {
      if ((body.name || !player.isGuest) && room.getString("yellow_name") !== player.name) {
        room.set("yellow_name", player.name)
        txApp.save(room)
      }
    } else if (!yk && room.getString("status") === "waiting") {
      room.set("yellow", player.userId)
      room.set("yellow_key", player.key)
      room.set("yellow_name", player.name)
      room.set("status", "playing")
      txApp.save(room)
    }
    out = C.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 投子（按列下落） ----------------
routerAdd("POST", "/api/openph/connect4/rooms/{code}/move", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const C = require(`${__hooks}/connect4.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const col = Number(body.col)

  if (!Number.isInteger(col) || col < 0 || col >= C.COLS) {
    throw new BadRequestError("请选择有效列。")
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = C.findRoom(txApp, rawCode)
    const role = C.roleOf(room, player.key)
    if (role !== "red" && role !== "yellow") {
      throw new ForbiddenError("你当前处于观战模式，不能落子。")
    }
    const status = room.getString("status")
    if (status === "waiting") throw new BadRequestError("对手还没加入房间，请稍候。")
    if (status !== "playing") throw new BadRequestError("本局已经结束了。")
    if (room.getString("turn") !== role) throw new BadRequestError("还没轮到你落子。")

    const moves = C.readJsonArray(room, "moves")
    const board = C.buildBoard(moves)
    const row = C.dropRow(board, col)
    if (row < 0) throw new BadRequestError("这一列已经满了。")

    const stone = role === "red" ? 1 : 2
    moves.push([row, col])
    board[row][col] = stone
    room.set("moves", JSON.stringify(moves))
    room.set("undo_by", "none")

    const winLine = C.findWinLine(board, row, col, stone)
    if (winLine) {
      room.set("status", "finished")
      room.set("winner", role)
      room.set("win_reason", "four")
      room.set("win_line", JSON.stringify(winLine))
      if (role === "red") room.set("red_wins", (room.getInt("red_wins") || 0) + 1)
      else room.set("yellow_wins", (room.getInt("yellow_wins") || 0) + 1)
    } else if (moves.length >= C.ROWS * C.COLS) {
      room.set("status", "finished")
      room.set("winner", "draw")
      room.set("win_reason", "draw")
      room.set("win_line", "[]")
    } else {
      room.set("turn", role === "red" ? "yellow" : "red")
    }

    txApp.save(room)
    out = C.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 悔棋 ----------------
routerAdd("POST", "/api/openph/connect4/rooms/{code}/undo", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const C = require(`${__hooks}/connect4.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const action = String(body.action || "")
  if (["request", "cancel", "accept", "reject"].indexOf(action) < 0) {
    throw new BadRequestError("无效的悔棋操作。")
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = C.findRoom(txApp, rawCode)
    const role = C.roleOf(room, player.key)
    if (role !== "red" && role !== "yellow") {
      throw new ForbiddenError("观战者不能操作悔棋。")
    }
    if (room.getString("status") !== "playing") {
      throw new BadRequestError("当前不在对局中。")
    }

    const opp = role === "red" ? "yellow" : "red"
    const moves = C.readJsonArray(room, "moves")
    const curUndo = room.getString("undo_by")

    if (action === "request") {
      const minMoves = role === "red" ? 1 : 2
      if (moves.length < minMoves) throw new BadRequestError("你还没有落子，无法悔棋。")
      if (curUndo === role) {
        out = C.serialize(room, player.key)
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
    out = C.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 认输 ----------------
routerAdd("POST", "/api/openph/connect4/rooms/{code}/resign", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const C = require(`${__hooks}/connect4.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = C.findRoom(txApp, rawCode)
    const role = C.roleOf(room, player.key)
    if (role !== "red" && role !== "yellow") {
      throw new ForbiddenError("观战者不能认输。")
    }
    if (room.getString("status") !== "playing") {
      throw new BadRequestError("当前不在对局中。")
    }

    const opp = role === "red" ? "yellow" : "red"
    room.set("status", "finished")
    room.set("winner", opp)
    room.set("win_reason", "resign")
    room.set("win_line", "[]")
    room.set("undo_by", "none")
    if (opp === "red") room.set("red_wins", (room.getInt("red_wins") || 0) + 1)
    else room.set("yellow_wins", (room.getInt("yellow_wins") || 0) + 1)

    txApp.save(room)
    out = C.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 再来一局（自动交换先手） ----------------
routerAdd("POST", "/api/openph/connect4/rooms/{code}/rematch", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const C = require(`${__hooks}/connect4.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = C.findRoom(txApp, rawCode)
    const role = C.roleOf(room, player.key)
    if (role !== "red" && role !== "yellow") {
      throw new ForbiddenError("观战者不能发起再来一局。")
    }
    if (room.getString("status") !== "finished") {
      throw new BadRequestError("本局还没结束。")
    }

    if (role === "red") room.set("rematch_red", true)
    else room.set("rematch_yellow", true)

    if (room.getBool("rematch_red") && room.getBool("rematch_yellow")) {
      const oldRed = room.getString("red")
      const oldYellow = room.getString("yellow")
      const oldRedKey = C.redKeyOf(room)
      const oldYellowKey = C.yellowKeyOf(room)
      const oldRedName = room.getString("red_name")
      const oldYellowName = room.getString("yellow_name")
      const oldRedWins = room.getInt("red_wins") || 0
      const oldYellowWins = room.getInt("yellow_wins") || 0

      room.set("red", oldYellow)
      room.set("yellow", oldRed)
      room.set("red_key", oldYellowKey)
      room.set("yellow_key", oldRedKey)
      room.set("red_name", oldYellowName)
      room.set("yellow_name", oldRedName)
      room.set("red_wins", oldYellowWins)
      room.set("yellow_wins", oldRedWins)
      room.set("status", "playing")
      room.set("turn", "red")
      room.set("moves", "[]")
      room.set("winner", "none")
      room.set("win_reason", "none")
      room.set("win_line", "[]")
      room.set("undo_by", "none")
      room.set("rematch_red", false)
      room.set("rematch_yellow", false)
      room.set("round", (room.getInt("round") || 1) + 1)
    }

    txApp.save(room)
    out = C.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 双方聊天（仅对局双方可发，最多保留最近 60 条） ----------------
routerAdd("POST", "/api/openph/connect4/rooms/{code}/chat", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const C = require(`${__hooks}/connect4.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)
  const rawCode = e.request.pathValue("code")
  const text = String(body.text || "").replace(/\s+/g, " ").trim()

  if (!text) throw new BadRequestError("请输入消息内容。")
  if ([...text].length > C.CHAT_MAX_LEN) {
    throw new BadRequestError(`每条消息最多 ${C.CHAT_MAX_LEN} 个字。`)
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = C.findRoom(txApp, rawCode)
    const role = C.roleOf(room, player.key)
    if (role !== "red" && role !== "yellow") {
      throw new ForbiddenError("观战模式暂不支持发言。")
    }

    const chat = C.readJsonArray(room, "chat")
    const now = Date.now()
    for (let i = chat.length - 1; i >= 0; i--) {
      if (chat[i] && chat[i].uid === player.key) {
        if (now - Number(chat[i].at || 0) < C.CHAT_COOLDOWN_MS) {
          throw new TooManyRequestsError("发得太快啦，慢一点。")
        }
        break
      }
    }

    const senderName = role === "red" ? (room.getString("red_name") || player.name) : (room.getString("yellow_name") || player.name)
    chat.push({
      id: $security.randomString(8),
      uid: player.key,
      role: role,
      name: senderName,
      text: text,
      at: now,
    })
    if (chat.length > C.CHAT_MAX_ITEMS) {
      chat.splice(0, chat.length - C.CHAT_MAX_ITEMS)
    }
    room.set("chat", JSON.stringify(chat))
    txApp.save(room)
    out = C.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 每小时清理超过 24 小时无活动的房间 ----------------
cronAdd("openph_connect4_cleanup", "23 * * * *", () => {
  try {
    const lib = require(`${__hooks}/lib.js`)
    const C = require(`${__hooks}/connect4.js`)
    const cutoff = lib.pbDate(Date.now() - C.ROOM_TTL_MS)
    $app.db()
      .newQuery("DELETE FROM connect4_rooms WHERE updated < {:c}")
      .bind({ c: cutoff })
      .execute()
  } catch (_) {}
})
