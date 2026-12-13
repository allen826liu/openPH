/// <reference path="../pb_data/types.d.ts" />
// 意见（许愿池）。提交：登录后直接公开，每人每天 3 条；审核员可以改进展或撤下。
// 投票：不登录也能投（按浏览器匿名编号算一票），登录后按账号算；校内认证账号的票是「认证票」。

// ---------------- 提交 ----------------
onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()

  const lib = require(`${__hooks}/lib.js`)
  const W = require(`${__hooks}/wishes.js`)
  const auth = e.auth
  if (!W.isUser(auth)) throw new UnauthorizedError("请先登录再提意见。")

  const r = e.record
  const title = r.getString("title").replace(/\s+/g, " ").trim()
  const desc = r.getString("desc").trim()
  if (!title) throw new BadRequestError("请写一句话说明问题。")
  if (!desc) throw new BadRequestError("请补充一下场景：什么时候遇到，希望怎么解决。")
  if ([...title].length > 90) throw new BadRequestError("问题最多 90 个字。")
  if ([...desc].length > 1000) throw new BadRequestError("场景补充最多 1000 个字。")

  const today = $app.countRecords("wishes", $dbx.exp("author = {:a} AND created >= {:t}", { a: auth.id, t: lib.shanghaiDayStartUTC() }))
  if (today >= W.MAX_PER_DAY) throw new TooManyRequestsError(`今天已经提了 ${W.MAX_PER_DAY} 条，明天再来吧。`)

  // 服务端决定的字段
  r.set("title", title)
  r.set("desc", desc)
  r.set("author", auth.id)
  r.set("grade", auth.getString("grade"))
  r.set("status", "open")
  r.set("status_note", "")
  r.set("verified_votes", 0)
  r.set("anon_votes", 0)
  r.set("removed_by", "")
  e.next()

  // 提的人自动投一票（返回给前端的记录里票数还是 0，前端自己加上这一票）
  W.addVote(r.id, W.userVoter(auth.id), auth.getBool("campus"))
  W.recount(r.id)
}, "wishes")

// ---------------- 审核员：改进展 / 撤下 ----------------
onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const r = e.record
  const o = r.original()
  for (const f of ["title", "desc", "category", "grade", "author", "verified_votes", "anon_votes"]) {
    if (String(r.get(f)) !== String(o.get(f))) throw new ForbiddenError("只能修改进展和进展说明。")
  }
  r.set("status_note", r.getString("status_note").trim())
  r.set("removed_by", r.getString("status") === "removed" ? e.auth.id : "")
  e.next()
}, "wishes")

// ---------------- 投票：再点一次取消 ----------------
// POST /api/openph/wishes/{id}/vote  body: { anon: 浏览器匿名编号 }
routerAdd("POST", "/api/openph/wishes/{id}/vote", (e) => {
  const W = require(`${__hooks}/wishes.js`)
  const body = e.requestInfo().body || {}
  const anon = String(body.anon || "")
  const auth = W.isUser(e.auth) ? e.auth : null

  let wish
  try {
    wish = $app.findRecordById("wishes", e.request.pathValue("id"))
  } catch (_) {
    throw new NotFoundError("没有找到这条意见。")
  }
  if (wish.getString("status") === "removed") throw new NotFoundError("没有找到这条意见。")

  let voter, verified
  if (auth) {
    voter = W.userVoter(auth.id)
    verified = auth.getBool("campus")
    // 这个浏览器登录前投过的票，并到账号上，避免同一个人算两票
    if (W.validAnon(anon)) W.deleteVote(wish.id, W.anonVoter(anon))
  } else {
    if (!W.validAnon(anon)) throw new BadRequestError("投票失败：浏览器禁止了本地存储，请登录后再投。")
    voter = W.anonVoter(anon)
    verified = false
  }

  let voted
  if (W.findVote(wish.id, voter)) {
    W.deleteVote(wish.id, voter)
    voted = false
  } else {
    W.addVote(wish.id, voter, verified)
    voted = true
  }
  const c = W.recount(wish.id)
  return e.json(200, { voted: voted, verified: voted && verified, verified_votes: c.verified_votes, anon_votes: c.anon_votes })
})

// ---------------- 我投过哪些 ----------------
// GET /api/openph/wishes-votes?anon=...  → { ids: [...] }
routerAdd("GET", "/api/openph/wishes-votes", (e) => {
  const W = require(`${__hooks}/wishes.js`)
  const anon = e.request.url.query().get("anon") || ""
  const voters = []
  if (W.isUser(e.auth)) voters.push(W.userVoter(e.auth.id))
  if (W.validAnon(anon)) voters.push(W.anonVoter(anon))
  if (!voters.length) return e.json(200, { ids: [] })

  const rows = arrayOf(new DynamicModel({ wish: "" }))
  $app.db()
    .newQuery("SELECT DISTINCT wish FROM wish_votes WHERE voter IN ({:a}, {:b})")
    .bind({ a: voters[0], b: voters[voters.length - 1] })
    .all(rows)
  const ids = []
  for (let i = 0; i < rows.length; i++) ids.push(rows[i].wish)
  return e.json(200, { ids: ids })
})

// ---------------- 登录后：把登录前在这个浏览器投的票并到账号上 ----------------
// POST /api/openph/wishes/claim  body: { anon }
routerAdd("POST", "/api/openph/wishes/claim", (e) => {
  const W = require(`${__hooks}/wishes.js`)
  if (!W.isUser(e.auth)) throw new UnauthorizedError("请先登录。")
  const anon = String((e.requestInfo().body || {}).anon || "")
  if (!W.validAnon(anon)) return e.json(200, { claimed: 0 })
  const ids = W.claim(anon, W.userVoter(e.auth.id), e.auth.getBool("campus"))
  return e.json(200, { claimed: ids.length })
})
