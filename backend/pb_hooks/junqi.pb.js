/// <reference path="../pb_data/types.d.ts" />
// 在线对战军棋（标准布阵暗棋）：免登录凭房间号建房 / 加入 / 布阵 / 准备 / 走子与碰子裁判 / 提和 / 认输 / 换先手再来一局 / 聊天 / 观战。

// ---------------- 创建房间 ----------------
routerAdd("POST", "/api/openph/junqi/rooms", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)

  const today = $app.countRecords(
    "junqi_rooms",
    $dbx.exp("red_key = {:k} AND created >= {:t}", { k: player.key, t: lib.shanghaiDayStartUTC() })
  )
  if (today >= J.MAX_ROOMS_PER_DAY) {
    throw new TooManyRequestsError("今天创建的房间太多了，请复用已有房间或明天再来。")
  }

  let code = ""
  for (let i = 0; i < 8; i++) {
    const cand = $security.randomStringWithAlphabet(6, J.CODE_ALPHABET)
    if ($app.countRecords("junqi_rooms", $dbx.hashExp({ code: cand })) === 0) {
      code = cand
      break
    }
  }
  if (!code) throw new InternalServerError("生成房间号失败，请重试。")

  const board = J.emptyBoard()
  J.applyHalfLayout(board, "red", J.generateLayout("red", "defense"))

  const rec = new Record($app.findCollectionByNameOrId("junqi_rooms"))
  rec.set("code", code)
  rec.set("status", "waiting")
  rec.set("red_key", player.key)
  rec.set("blue_key", "")
  rec.set("red_name", player.name)
  rec.set("blue_name", "")
  rec.set("red_ready", false)
  rec.set("blue_ready", false)
  rec.set("red_commander_dead", false)
  rec.set("blue_commander_dead", false)
  rec.set("turn", "red")
  rec.set("board", JSON.stringify(board))
  rec.set("last_move", "null")
  rec.set("move_count", 0)
  rec.set("winner", "none")
  rec.set("win_reason", "none")
  rec.set("draw_by", "none")
  rec.set("rematch_red", false)
  rec.set("rematch_blue", false)
  rec.set("round", 1)
  rec.set("red_wins", 0)
  rec.set("blue_wins", 0)
  rec.set("chat", "[]")
  $app.save(rec)

  return e.json(200, J.serialize(rec, player.key))
})

// ---------------- 获取房间状态（按当前视角脱敏） ----------------
routerAdd("GET", "/api/openph/junqi/rooms/{code}", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const player = GA.resolvePlayer(e)
  const room = J.findRoom($app, e.request.pathValue("code"))
  return e.json(200, J.serialize(room, player.key))
})

// ---------------- 加入房间（空蓝位入座并进入布阵阶段，满员自动观战） ----------------
routerAdd("POST", "/api/openph/junqi/rooms/{code}/join", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = J.findRoom(txApp, rawCode)
    const rk = room.getString("red_key")
    const bk = room.getString("blue_key")

    if (rk === player.key) {
      if ((body.name || !player.isGuest) && room.getString("red_name") !== player.name) {
        room.set("red_name", player.name)
        txApp.save(room)
      }
    } else if (bk === player.key) {
      if ((body.name || !player.isGuest) && room.getString("blue_name") !== player.name) {
        room.set("blue_name", player.name)
        txApp.save(room)
      }
    } else if (!bk && room.getString("status") === "waiting") {
      const board = J.readJson(room, "board", J.emptyBoard())
      J.applyHalfLayout(board, "blue", J.generateLayout("blue", "defense"))
      room.set("blue_key", player.key)
      room.set("blue_name", player.name)
      room.set("board", JSON.stringify(board))
      room.set("status", "setup")
      txApp.save(room)
    }
    out = J.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 提交布阵（支持手动数组或一键预设 random / defense / attack） ----------------
routerAdd("POST", "/api/openph/junqi/rooms/{code}/setup", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}

  let out = null
  $app.runInTransaction((txApp) => {
    const room = J.findRoom(txApp, rawCode)
    const role = J.roleOf(room, player.key)
    if (role !== "red" && role !== "blue") throw new ForbiddenError("观战者不能布阵。")
    const st = room.getString("status")
    if (st !== "waiting" && st !== "setup") throw new BadRequestError("对局已开始，不能再调整布阵。")

    let layout
    if (typeof body.preset === "string" && ["random", "defense", "attack"].indexOf(body.preset) >= 0) {
      layout = J.generateLayout(role, body.preset)
    } else {
      layout = body.layout
      J.validateLayout(role, layout)
    }

    const board = J.readJson(room, "board", J.emptyBoard())
    J.applyHalfLayout(board, role, layout)
    room.set("board", JSON.stringify(board))
    if (role === "red") room.set("red_ready", false)
    else room.set("blue_ready", false)

    txApp.save(room)
    out = J.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 准备开战 / 取消准备（双方均准备则正式开局） ----------------
routerAdd("POST", "/api/openph/junqi/rooms/{code}/ready", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const wantReady = body.ready !== false

  let out = null
  $app.runInTransaction((txApp) => {
    const room = J.findRoom(txApp, rawCode)
    const role = J.roleOf(room, player.key)
    if (role !== "red" && role !== "blue") throw new ForbiddenError("观战者不能操作准备。")
    const st = room.getString("status")
    if (st !== "waiting" && st !== "setup") throw new BadRequestError("当前不在布阵阶段。")

    // 如果顺带传了 layout，先校验并保存
    if (Array.isArray(body.layout)) {
      J.validateLayout(role, body.layout)
      const board = J.readJson(room, "board", J.emptyBoard())
      J.applyHalfLayout(board, role, body.layout)
      room.set("board", JSON.stringify(board))
    }

    if (role === "red") room.set("red_ready", wantReady)
    else room.set("blue_ready", wantReady)

    if (room.getString("status") === "setup" && room.getBool("red_ready") && room.getBool("blue_ready")) {
      room.set("status", "playing")
      room.set("turn", "red")
    }

    txApp.save(room)
    out = J.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 走子与服务端碰子裁判 ----------------
routerAdd("POST", "/api/openph/junqi/rooms/{code}/move", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const fr = Array.isArray(body.from) ? Number(body.from[0]) : Number(body.fr)
  const fc = Array.isArray(body.from) ? Number(body.from[1]) : Number(body.fc)
  const tr = Array.isArray(body.to) ? Number(body.to[0]) : Number(body.tr)
  const tc = Array.isArray(body.to) ? Number(body.to[1]) : Number(body.tc)

  if (!Number.isInteger(fr) || !Number.isInteger(fc) || !Number.isInteger(tr) || !Number.isInteger(tc) || !J.inBounds(fr, fc) || !J.inBounds(tr, tc)) {
    throw new BadRequestError("无效的棋盘坐标。")
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = J.findRoom(txApp, rawCode)
    const role = J.roleOf(room, player.key)
    if (role !== "red" && role !== "blue") throw new ForbiddenError("观战模式不能走子。")
    if (room.getString("status") !== "playing") throw new BadRequestError("当前不在对局中。")
    if (room.getString("turn") !== role) throw new BadRequestError("还没轮到你走子。")

    const board = J.readJson(room, "board", J.emptyBoard())
    const atk = board[fr][fc]
    if (!atk || atk.side !== role) throw new BadRequestError("请选择你自己的棋子。")

    const targets = J.legalTargets(board, fr, fc)
    let legal = false
    for (let i = 0; i < targets.length; i++) {
      if (targets[i][0] === tr && targets[i][1] === tc) { legal = true; break }
    }
    if (!legal) throw new BadRequestError("这步走法不符合规则。")

    const opp = role === "red" ? "blue" : "red"
    const def = board[tr][tc]
    let outcome = "move"
    let cmdDeadEvent = ""

    if (!def) {
      board[tr][tc] = atk
      board[fr][fc] = null
    } else {
      const res = J.resolveCombat(atk.type, def.type)
      outcome = res.outcome
      board[fr][fc] = null
      if (res.atkDead && res.defDead) {
        board[tr][tc] = null
      } else if (!res.atkDead && res.defDead) {
        board[tr][tc] = atk
      }
      // else: atkDead && !defDead -> def stays at (tr, tc)

      // 检查是否阵亡司令（触发亮军旗）
      let redDeadNow = false
      let blueDeadNow = false
      if (res.atkDead && atk.type === "9") {
        if (atk.side === "red") { room.set("red_commander_dead", true); redDeadNow = true }
        else { room.set("blue_commander_dead", true); blueDeadNow = true }
      }
      if (res.defDead && def.type === "9") {
        if (def.side === "red") { room.set("red_commander_dead", true); redDeadNow = true }
        else { room.set("blue_commander_dead", true); blueDeadNow = true }
      }
      if (redDeadNow && blueDeadNow) cmdDeadEvent = "both"
      else if (redDeadNow) cmdDeadEvent = "red"
      else if (blueDeadNow) cmdDeadEvent = "blue"
    }

    const moveCount = (room.getInt("move_count") || 0) + 1
    room.set("board", JSON.stringify(board))
    room.set("move_count", moveCount)
    room.set("draw_by", "none")
    room.set("last_move", JSON.stringify({
      from: [fr, fc],
      to: [tr, tc],
      side: role,
      outcome: outcome,
      commander_dead: cmdDeadEvent,
    }))

    if (outcome === "flag") {
      room.set("status", "finished")
      room.set("winner", role)
      room.set("win_reason", "flag")
      if (role === "red") room.set("red_wins", (room.getInt("red_wins") || 0) + 1)
      else room.set("blue_wins", (room.getInt("blue_wins") || 0) + 1)
    } else if (!J.hasAnyLegalMove(board, opp)) {
      room.set("status", "finished")
      room.set("winner", role)
      room.set("win_reason", "nomoves")
      if (role === "red") room.set("red_wins", (room.getInt("red_wins") || 0) + 1)
      else room.set("blue_wins", (room.getInt("blue_wins") || 0) + 1)
    } else {
      room.set("turn", opp)
    }

    txApp.save(room)
    out = J.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 提和 ----------------
routerAdd("POST", "/api/openph/junqi/rooms/{code}/draw", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")
  const body = e.requestInfo().body || {}
  const action = String(body.action || "")
  if (["offer", "cancel", "accept", "reject"].indexOf(action) < 0) {
    throw new BadRequestError("无效的提和操作。")
  }

  let out = null
  $app.runInTransaction((txApp) => {
    const room = J.findRoom(txApp, rawCode)
    const role = J.roleOf(room, player.key)
    if (role !== "red" && role !== "blue") throw new ForbiddenError("观战者不能提和。")
    if (room.getString("status") !== "playing") throw new BadRequestError("当前不在对局中。")

    const opp = role === "red" ? "blue" : "red"
    const curDraw = room.getString("draw_by")
    if (action === "offer") {
      if (curDraw === role) { out = J.serialize(room, player.key); return }
      if (curDraw === opp) {
        room.set("status", "finished")
        room.set("winner", "draw")
        room.set("win_reason", "agreement")
        room.set("draw_by", "none")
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
    }

    txApp.save(room)
    out = J.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 认输 ----------------
routerAdd("POST", "/api/openph/junqi/rooms/{code}/resign", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = J.findRoom(txApp, rawCode)
    const role = J.roleOf(room, player.key)
    if (role !== "red" && role !== "blue") throw new ForbiddenError("观战者不能认输。")
    if (room.getString("status") !== "playing") throw new BadRequestError("当前不在对局中。")

    const opp = role === "red" ? "blue" : "red"
    room.set("status", "finished")
    room.set("winner", opp)
    room.set("win_reason", "resign")
    room.set("draw_by", "none")
    if (opp === "red") room.set("red_wins", (room.getInt("red_wins") || 0) + 1)
    else room.set("blue_wins", (room.getInt("blue_wins") || 0) + 1)

    txApp.save(room)
    out = J.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 再来一局（自动交换红蓝先手，进入新一轮布阵） ----------------
routerAdd("POST", "/api/openph/junqi/rooms/{code}/rematch", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const player = GA.resolvePlayer(e)
  const rawCode = e.request.pathValue("code")

  let out = null
  $app.runInTransaction((txApp) => {
    const room = J.findRoom(txApp, rawCode)
    const role = J.roleOf(room, player.key)
    if (role !== "red" && role !== "blue") throw new ForbiddenError("观战者不能发起再来一局。")
    if (room.getString("status") !== "finished") throw new BadRequestError("本局还没结束。")

    if (role === "red") room.set("rematch_red", true)
    else room.set("rematch_blue", true)

    if (room.getBool("rematch_red") && room.getBool("rematch_blue")) {
      const oldRk = room.getString("red_key")
      const oldBk = room.getString("blue_key")
      const oldRn = room.getString("red_name")
      const oldBn = room.getString("blue_name")
      const oldRw = room.getInt("red_wins") || 0
      const oldBw = room.getInt("blue_wins") || 0

      const board = J.emptyBoard()
      J.applyHalfLayout(board, "red", J.generateLayout("red", "defense"))
      J.applyHalfLayout(board, "blue", J.generateLayout("blue", "defense"))

      room.set("red_key", oldBk)
      room.set("blue_key", oldRk)
      room.set("red_name", oldBn)
      room.set("blue_name", oldRn)
      room.set("red_wins", oldBw)
      room.set("blue_wins", oldRw)
      room.set("status", "setup")
      room.set("red_ready", false)
      room.set("blue_ready", false)
      room.set("red_commander_dead", false)
      room.set("blue_commander_dead", false)
      room.set("turn", "red")
      room.set("board", JSON.stringify(board))
      room.set("last_move", "null")
      room.set("move_count", 0)
      room.set("winner", "none")
      room.set("win_reason", "none")
      room.set("draw_by", "none")
      room.set("rematch_red", false)
      room.set("rematch_blue", false)
      room.set("round", (room.getInt("round") || 1) + 1)
    }

    txApp.save(room)
    out = J.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 双方聊天 ----------------
routerAdd("POST", "/api/openph/junqi/rooms/{code}/chat", (e) => {
  const GA = require(`${__hooks}/game_auth.js`)
  const J = require(`${__hooks}/junqi.js`)
  const body = e.requestInfo().body || {}
  const player = GA.resolvePlayer(e, body.name)
  const rawCode = e.request.pathValue("code")
  const text = String(body.text || "").replace(/\s+/g, " ").trim()

  if (!text) throw new BadRequestError("请输入消息内容。")
  if ([...text].length > J.CHAT_MAX_LEN) throw new BadRequestError(`每条消息最多 ${J.CHAT_MAX_LEN} 个字。`)

  let out = null
  $app.runInTransaction((txApp) => {
    const room = J.findRoom(txApp, rawCode)
    const role = J.roleOf(room, player.key)
    if (role !== "red" && role !== "blue") throw new ForbiddenError("观战模式暂不支持发言。")

    const chat = J.readJson(room, "chat", [])
    const now = Date.now()
    for (let i = chat.length - 1; i >= 0; i--) {
      if (chat[i] && chat[i].uid === player.key) {
        if (now - Number(chat[i].at || 0) < J.CHAT_COOLDOWN_MS) {
          throw new TooManyRequestsError("发得太快啦，慢一点。")
        }
        break
      }
    }

    const senderName = role === "red" ? (room.getString("red_name") || player.name) : (room.getString("blue_name") || player.name)
    chat.push({
      id: $security.randomString(8),
      uid: player.key,
      role: role,
      name: senderName,
      text: text,
      at: now,
    })
    if (chat.length > J.CHAT_MAX_ITEMS) chat.splice(0, chat.length - J.CHAT_MAX_ITEMS)
    room.set("chat", JSON.stringify(chat))
    txApp.save(room)
    out = J.serialize(room, player.key)
  })

  return e.json(200, out)
})

// ---------------- 每小时清理超过 24 小时无活动的房间 ----------------
cronAdd("openph_junqi_cleanup", "37 * * * *", () => {
  try {
    const lib = require(`${__hooks}/lib.js`)
    const J = require(`${__hooks}/junqi.js`)
    const cutoff = lib.pbDate(Date.now() - J.ROOM_TTL_MS)
    $app.db()
      .newQuery("DELETE FROM junqi_rooms WHERE updated < {:c}")
      .bind({ c: cutoff })
      .execute()
  } catch (_) {}
})
