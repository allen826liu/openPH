/// <reference path="../pb_data/types.d.ts" />
// 匿名使用统计：前端 OpenPH.track(key) 用 sendBeacon 发 { k: 事件名, v: 浏览器里的随机匿名编号 }。
// 不存 IP、不关联账号；访客编号只存哈希的前 16 位，35 天后删除。汇总只给审核员看（web/stats.html）。

// ---- 收事件：格式不对就静默丢掉，总是返回 204 ----
routerAdd("POST", "/api/openph/e", (e) => {
  const st = require(`${__hooks}/stats.js`)
  const body = e.requestInfo().body || {}
  const key = String(body.k || "")
  const vid = String(body.v || "")
  // 没有 User-Agent 或者自称爬虫 / 无头浏览器的请求不记（前端也会先挡一道）
  const ua = String(e.request.header.get("User-Agent") || "")
  if (!ua || st.BOT_UA_RE.test(ua)) return e.noContent(204)
  if (st.KEY_RE.test(key) && st.VISITOR_RE.test(vid)) {
    try {
      st.record(key, vid)
    } catch (err) {
      console.log("stats record failed:", String(err))
    }
  }
  return e.noContent(204)
})

// ---- 查汇总：只给审核员。?days=1..35（人数只能算 35 天内）----
routerAdd("GET", "/api/openph/stats", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const st = require(`${__hooks}/stats.js`)
  if (!lib.isModerator(e.auth)) throw new ForbiddenError("只有审核员可以查看统计。")
  let days = parseInt(e.request.url.query().get("days") || "7", 10)
  if (!(days >= 1)) days = 7
  if (days > st.KEEP_VISITOR_DAYS) days = st.KEEP_VISITOR_DAYS
  return e.json(200, st.summary(days))
})

// ---- 每天 4 点（服务器时间）删掉 35 天前的访客记录；每日次数长期保留 ----
cronAdd("openph_stats_prune", "0 4 * * *", () => {
  const st = require(`${__hooks}/stats.js`)
  $app.db()
    .newQuery("DELETE FROM stats_visitors WHERE day < {:before}")
    .bind({ before: st.day(-st.KEEP_VISITOR_DAYS) })
    .execute()
})
