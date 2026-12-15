/// <reference path="../pb_data/types.d.ts" />
// 在线对战国际象棋：免登录凭房间号创建 / 加入 / 走子（完整规则） / 悔棋 / 提和 / 认输 / 换先手再来一局 / 聊天 / 观战。

// ---------------- 创建房间 ----------------
routerAdd("POST", "/api/openph/chess/rooms", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const GA = require(`${__hooks}/game_auth.js`)
  const CH = require(`${__hooks}/chess.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)

  const today = $app.countRecords(
    "chess_rooms",
    $dbx.exp("white_key = {:k} AND created >= {:t}", { k: player.key, t: lib.shanghaiDayStartUTC() })
  )
  if (today >= CH.MAX_ROOMS_PER_DAY) {
    throw new TooManyRequestsError("今天创建的房间太多了，请复用已有房间或明天再来。")
  }

  let code = ""
  for (let i = 0; i < 8; i++) {
    const cand = $security.randomStringWithAlphabet(6, CH.CODE_ALPHABET)
    if ($app.countRecords("chess_rooms", $dbx.hashExp({ code: cand })) === 0) {
      code = cand
      break
    }
  }
  if (!code) throw new InternalServerError("生成房间号失败，请重试。")

  const rec = new Record($app.findCollectionByNameOrId("chess_rooms"))
  rec.set("code", code)
  rec.set("status", "waiting")
  rec.set("white_key", player.key)
  rec.set("black_key", "")
  rec.set("white_name", player.name)
  rec.set("black_name", "")
  rec.set("turn", "w")
  rec.set("fen", CH.INITIAL_FEN)
  rec.set("moves", "[]")
  rec.set("winner", "none")
  rec.set("win_reason", "none")
  rec.set("in_check", false)
  rec.set("undo_by", "none")
  rec.set("draw_by", "none")
  rec.set("rematch_w", false)
  rec.set("rematch_b", false)
  rec.set("round", 1)
  rec.set("white_wins", 0)
  rec.set("black_wins", 0)
  rec.set("chat", "[]")
  $app.save(rec)

  return e.json(200, CH.serialize(rec, player.key))
})

// ---------------- 获取房间状态 ----------------
routerAdd("GET", "/api/openph/chess/rooms/{code}", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const CH = require(`${__hooks}/chess.js`)
  const player = GA.resolvePlayer(e)
  const room = CH.findRoom($app, e.request.pathValue("code"))
  return e.json(200, CH.serialize(room, player.key))
})

// ---------------- 加入房间（空黑位入座，满员自动观战） ----------------
routerAdd("POST", "/api/openph/chess/rooms/{code}/join", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const CH = require(`${__hooks}/chess.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = CH.findRoom(txApp, rawCode)
    const wk = room.getString("white_key")
    const bk = room.getString("black_key")

    if (wk === player.key) {
      if (body.name && room.getString("white_name") !== player.name) {
        room.set("white_name", player.name)
        txApp.save(room)
      }
    } else if (bk === player.key) {
      if (body.name && room.getString("black_name") !== player.name) {
        room.set("black_name", player.name)
        txApp.save(room)
      }
    } else if (!bk && room.getString("status") === "waiting") {
      room.set("black_key", player.key)
      room.set("black_name", player.name)
      room.set("status", "playing")
      txApp.save(room)
    }
    out = CH.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 走子（服务端全量校验合法性） ----------------
routerAdd("POST", "/api/openph/chess/rooms/{code}/move", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const CH = require(`${__hooks}/chess.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const from = String(body.from || "").trim().toLowerCase()
  const to = String(body.to || "").trim().toLowerCase()
  const promo = String(body.promo || "").trim().toLowerCase()

  if (!CH.sqToRC(from) || !CH.sqToRC(to)) {
    throw new BadRequestError("无效的棋盘坐标。")
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = CH.findRoom(txApp, rawCode)
    const role = CH.roleOf(room, player.key)
    if (role !== "w" && role !== "b") {
      throw new ForbiddenError("你当前处于观战模式，不能走子。")
    }
    const status = room.getString("status")
    if (status === "waiting") throw new BadRequestError("对手还没加入房间，请稍候。")
    if (status !== "playing") throw new BadRequestError("本局已经结束了。")
    if (room.getString("turn") !== role) throw new BadRequestError("还没轮到你走子。")

    const fenBefore = room.getString("fen") || CH.INITIAL_FEN
    const st = CH.parseFen(fenBefore)
    const allLegal = CH.legalMoves(st)
    const wantPromo = ["q", "r", "b", "n"].indexOf(promo) >= 0 ? promo : "q"
    let chosen = null
    for (let i = 0; i < allLegal.length; i++) {
      const m = allLegal[i]
      if (m.from === from && m.to === to) {
        if (!m.promo || m.promo === wantPromo) {
          chosen = m
          break
        }
      }
    }
    if (!chosen) throw new BadRequestError("这步走法不符合规则。")

    const nextSt = CH.applyMove(st, chosen)
    const fenAfter = CH.toFen(nextSt)
    const opp = role === "w" ? "b" : "w"
    const oppInCheck = CH.isKingInCheck(nextSt.board, opp)
    const nextLegal = CH.legalMoves(nextSt)
    const san = CH.makeSan(st, chosen, allLegal, nextSt, nextLegal.length, oppInCheck)

    const moves = CH.readJsonArray(room, "moves")
    moves.push({
      from: chosen.from,
      to: chosen.to,
      san: san,
      piece: chosen.piece,
      captured: nextSt.captured || "",
      promo: chosen.promo || "",
      fenBefore: fenBefore,
      fenAfter: fenAfter,
    })

    room.set("fen", fenAfter)
    room.set("moves", JSON.stringify(moves))
    room.set("in_check", oppInCheck)
    room.set("undo_by", "none")
    room.set("draw_by", "none")

    // 胜负与和棋判定
    if (nextLegal.length === 0) {
      room.set("status", "finished")
      if (oppInCheck) {
        room.set("winner", role)
        room.set("win_reason", "checkmate")
        if (role === "w") room.set("white_wins", (room.getInt("white_wins") || 0) + 1)
        else room.set("black_wins", (room.getInt("black_wins") || 0) + 1)
      } else {
        room.set("winner", "draw")
        room.set("win_reason", "stalemate")
      }
    } else if (CH.isInsufficientMaterial(nextSt.board)) {
      room.set("status", "finished")
      room.set("winner", "draw")
      room.set("win_reason", "insufficient")
    } else if (nextSt.halfmove >= 100) {
      room.set("status", "finished")
      room.set("winner", "draw")
      room.set("win_reason", "fifty")
    } else {
      // 三次重复局面
      const curKey = CH.posKey(fenAfter)
      let rep = CH.posKey(CH.INITIAL_FEN) === curKey ? 1 : 0
      for (let i = 0; i < moves.length; i++) {
        if (CH.posKey(moves[i].fenAfter) === curKey) rep += 1
      }
      if (rep >= 3) {
        room.set("status", "finished")
        room.set("winner", "draw")
        room.set("win_reason", "repetition")
      } else {
        room.set("turn", opp)
      }
    }

    txApp.save(room)
    out = CH.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 悔棋 ----------------
routerAdd("POST", "/api/openph/chess/rooms/{code}/undo", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const CH = require(`${__hooks}/chess.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const action = String(body.action || "")
  if (["request", "cancel", "accept", "reject"].indexOf(action) < 0) {
    throw new BadRequestError("无效的悔棋操作。")
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = CH.findRoom(txApp, rawCode)
    const role = CH.roleOf(room, player.key)
    if (role !== "w" && role !== "b") throw new ForbiddenError("观战者不能操作悔棋。")
    if (room.getString("status") !== "playing") throw new BadRequestError("当前不在对局中。")

    const opp = role === "w" ? "b" : "w"
    const moves = CH.readJsonArray(room, "moves")
    const curUndo = room.getString("undo_by")

    if (action === "request") {
      const minMoves = role === "w" ? 1 : 2
      if (moves.length < minMoves) throw new BadRequestError("你还没有走子，无法悔棋。")
      if (curUndo === role) { out = CH.serialize(room, player.key); return }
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
      if (moves.length < popCount) throw new BadRequestError("步数不足，无法悔棋。")
      const popped = moves.splice(moves.length - popCount, popCount)
      const restoredFen = (popped[0] && popped[0].fenBefore) || CH.INITIAL_FEN
      const st = CH.parseFen(restoredFen)
      room.set("moves", JSON.stringify(moves))
      room.set("fen", restoredFen)
      room.set("turn", st.turn)
      room.set("in_check", CH.isKingInCheck(st.board, st.turn))
      room.set("undo_by", "none")
      room.set("draw_by", "none")
    }

    txApp.save(room)
    out = CH.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 提和 ----------------
routerAdd("POST", "/api/openph/chess/rooms/{code}/draw", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const CH = require(`${__hooks}/chess.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const action = String(body.action || "")
  if (["offer", "cancel", "accept", "reject"].indexOf(action) < 0) {
    throw new BadRequestError("无效的提和操作。")
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = CH.findRoom(txApp, rawCode)
    const role = CH.roleOf(room, player.key)
    if (role !== "w" && role !== "b") throw new ForbiddenError("观战者不能提和。")
    if (room.getString("status") !== "playing") throw new BadRequestError("当前不在对局中。")

    const opp = role === "w" ? "b" : "w"
    const curDraw = room.getString("draw_by")

    if (action === "offer") {
      if (curDraw === role) { out = CH.serialize(room, player.key); return }
      if (curDraw === opp) {
        room.set("status", "finished")
        room.set("winner", "draw")
        room.set("win_reason", "agreement")
        room.set("draw_by", "none")
        room.set("undo_by", "none")
      } else {
        room.set("draw_by", role)
      }
    } else if (action === "cancel") {
      if (curDraw !== role) throw new BadRequestError("当前没有你发起的提和。")
      room.set("draw_by", "none")
    } else if (action === "reject") {
      if (curDraw !== opp) throw new BadRequestError("当前没有待处理的提和。")
      room.set("draw_by", "none")
    } else if (action === "accept") {
      if (curDraw !== opp) throw new BadRequestError("当前没有待处理的提和。")
      room.set("status", "finished")
      room.set("winner", "draw")
      room.set("win_reason", "agreement")
      room.set("draw_by", "none")
      room.set("undo_by", "none")
    }

    txApp.save(room)
    out = CH.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 认输 ----------------
routerAdd("POST", "/api/openph/chess/rooms/{code}/resign", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const CH = require(`${__hooks}/chess.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = CH.findRoom(txApp, rawCode)
    const role = CH.roleOf(room, player.key)
    if (role !== "w" && role !== "b") throw new ForbiddenError("观战者不能认输。")
    if (room.getString("status") !== "playing") throw new BadRequestError("当前不在对局中。")

    const opp = role === "w" ? "b" : "w"
    room.set("status", "finished")
    room.set("winner", opp)
    room.set("win_reason", "resign")
    room.set("undo_by", "none")
    room.set("draw_by", "none")
    if (opp === "w") room.set("white_wins", (room.getInt("white_wins") || 0) + 1)
    else room.set("black_wins", (room.getInt("black_wins") || 0) + 1)

    txApp.save(room)
    out = CH.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 再来一局（自动交换黑白先手） ----------------
routerAdd("POST", "/api/openph/chess/rooms/{code}/rematch", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const CH = require(`${__hooks}/chess.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = CH.findRoom(txApp, rawCode)
    const role = CH.roleOf(room, player.key)
    if (role !== "w" && role !== "b") throw new ForbiddenError("观战者不能发起再来一局。")
    if (room.getString("status") !== "finished") throw new BadRequestError("本局还没结束。")

    if (role === "w") room.set("rematch_w", true)
    else room.set("rematch_b", true)

    if (room.getBool("rematch_w") && room.getBool("rematch_b")) {
      const oldWk = room.getString("white_key")
      const oldBk = room.getString("black_key")
      const oldWn = room.getString("white_name")
      const oldBn = room.getString("black_name")
      const oldWw = room.getInt("white_wins") || 0
      const oldBw = room.getInt("black_wins") || 0

      room.set("white_key", oldBk)
      room.set("black_key", oldWk)
      room.set("white_name", oldBn)
      room.set("black_name", oldWn)
      room.set("white_wins", oldBw)
      room.set("black_wins", oldWw)
      room.set("status", "playing")
      room.set("turn", "w")
      room.set("fen", CH.INITIAL_FEN)
      room.set("moves", "[]")
      room.set("winner", "none")
      room.set("win_reason", "none")
      room.set("in_check", false)
      room.set("undo_by", "none")
      room.set("draw_by", "none")
      room.set("rematch_w", false)
      room.set("rematch_b", false)
      room.set("round", (room.getInt("round") || 1) + 1)
    }

    txApp.save(room)
    out = CH.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 双方聊天 ----------------
routerAdd("POST", "/api/openph/chess/rooms/{code}/chat", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const CH = require(`${__hooks}/chess.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)
  const rawCode = e.request.pathValue("code")
  const text = String(body.text || "").replace(/\s+/g, " ").trim()

  if (!text) throw new BadRequestError("请输入消息内容。")
  if ([...text].length > CH.CHAT_MAX_LEN) throw new BadRequestError(`每条消息最多 ${CH.CHAT_MAX_LEN} 个字。`)

  let out = null
  $app.runInTransaction((txApp) => {
    const room = CH.findRoom(txApp, rawCode)
    const role = CH.roleOf(room, player.key)
    if (role !== "w" && role !== "b") throw new ForbiddenError("观战模式暂不支持发言。")

    const chat = CH.readJsonArray(room, "chat")
    const now = Date.now()
    for (let i = chat.length - 1; i >= 0; i--) {
      if (chat[i] && chat[i].uid === player.key) {
        if (now - Number(chat[i].at || 0) < CH.CHAT_COOLDOWN_MS) {
          throw new TooManyRequestsError("发得太快啦，慢一点。")
        }
        break
      }
    }

    const senderName = role === "w" ? (room.getString("white_name") || player.name) : (room.getString("black_name") || player.name)
    chat.push({
      id: $security.randomString(8),
      uid: player.key,
      role: role,
      name: senderName,
      text: text,
      at: now,
    })
    if (chat.length > CH.CHAT_MAX_ITEMS) chat.splice(0, chat.length - CH.CHAT_MAX_ITEMS)
    room.set("chat", JSON.stringify(chat))
    txApp.save(room)
    out = CH.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 每小时清理超过 24 小时无活动的房间 ----------------
cronAdd("openph_chess_cleanup", "29 * * * *", () => {
  try {
    const lib = require(`${__hooks}/lib.js`)
    const CH = require(`${__hooks}/chess.js`)
    const cutoff = lib.pbDate(Date.now() - CH.ROOM_TTL_MS)
    $app.db()
      .newQuery("DELETE FROM chess_rooms WHERE updated < {:c}")
      .bind({ c: cutoff })
      .execute()
  } catch (_) {}
})
