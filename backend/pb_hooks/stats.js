// 匿名使用统计的共用函数（模块，不是钩子文件；在 handler 内用 require(`${__hooks}/stats.js`) 引入）

const DAY_MS = 24 * 3600 * 1000
const H8 = 8 * 3600 * 1000

module.exports = {
  // 事件名：前缀:名字。前缀固定，名字只允许小写字母、数字和 . _ -
  KEY_RE: /^(page|tool|study|res|search|auth|upload|board|material|tree):[a-z0-9][a-z0-9._-]{0,47}$/,
  VISITOR_RE: /^[A-Za-z0-9_-]{16,40}$/,
  // 和 web/assets/app.js 里的 BOT_UA_RE 保持一致
  BOT_UA_RE: /bot|spider|crawl|slurp|headless|lighthouse|phantom|puppeteer|playwright|selenium|prerender/i,
  MAX_KEYS_PER_DAY: 3000, // 防止有人刷出大量不同的事件名
  KEEP_VISITOR_DAYS: 35,

  // Asia/Shanghai 的日期，YYYY-MM-DD；offsetDays 为负表示往前数
  day(offsetDays) {
    return new Date(Date.now() + H8 + (offsetDays || 0) * DAY_MS).toISOString().slice(0, 10)
  },

  newId() {
    return $security.randomStringWithAlphabet(15, "abcdefghijklmnopqrstuvwxyz0123456789")
  },

  // 记一次事件。key / visitorId 须已通过校验。
  record(key, visitorId) {
    const db = $app.db()
    const day = this.day(0)

    const found = arrayOf(new DynamicModel({ hits: 0 }))
    db.newQuery("SELECT hits FROM stats_daily WHERE day = {:day} AND key = {:key} LIMIT 1")
      .bind({ day: day, key: key })
      .all(found)
    if (found.length) {
      db.newQuery("UPDATE stats_daily SET hits = hits + 1 WHERE day = {:day} AND key = {:key}")
        .bind({ day: day, key: key })
        .execute()
    } else {
      const n = arrayOf(new DynamicModel({ c: 0 }))
      db.newQuery("SELECT COUNT(*) AS c FROM stats_daily WHERE day = {:day}").bind({ day: day }).all(n)
      if (n.length && n[0].c >= this.MAX_KEYS_PER_DAY) return
      db.newQuery(
        "INSERT INTO stats_daily (id, day, key, hits) VALUES ({:id}, {:day}, {:key}, 1) " +
          "ON CONFLICT (day, key) DO UPDATE SET hits = hits + 1"
      )
        .bind({ id: this.newId(), day: day, key: key })
        .execute()
    }

    // 只存访客编号哈希的前 16 位，算人数够用
    const v = $security.sha256("openph:" + visitorId).slice(0, 16)
    db.newQuery(
      "INSERT OR IGNORE INTO stats_visitors (id, day, key, v) VALUES ({:id}, {:day}, {:key}, {:v})"
    )
      .bind({ id: this.newId(), day: day, key: key, v: v })
      .execute()
  },

  // 汇总最近 days 天（含今天）
  summary(days) {
    const db = $app.db()
    const from = this.day(-(days - 1))
    const p = { from: from }

    const byKey = arrayOf(new DynamicModel({ key: "", hits: 0 }))
    db.newQuery("SELECT key, SUM(hits) AS hits FROM stats_daily WHERE day >= {:from} GROUP BY key").bind(p).all(byKey)

    const usersByKey = arrayOf(new DynamicModel({ key: "", users: 0 }))
    db.newQuery("SELECT key, COUNT(DISTINCT v) AS users FROM stats_visitors WHERE day >= {:from} GROUP BY key")
      .bind(p)
      .all(usersByKey)

    const daily = arrayOf(new DynamicModel({ day: "", users: 0 }))
    db.newQuery("SELECT day, COUNT(DISTINCT v) AS users FROM stats_visitors WHERE day >= {:from} GROUP BY day ORDER BY day")
      .bind(p)
      .all(daily)

    const dailyViews = arrayOf(new DynamicModel({ day: "", hits: 0 }))
    db.newQuery(
      "SELECT day, SUM(hits) AS hits FROM stats_daily WHERE day >= {:from} AND key LIKE 'page:%' GROUP BY day ORDER BY day"
    )
      .bind(p)
      .all(dailyViews)

    const total = arrayOf(new DynamicModel({ users: 0 }))
    db.newQuery("SELECT COUNT(DISTINCT v) AS users FROM stats_visitors WHERE day >= {:from}").bind(p).all(total)

    // arrayOf 返回的是 Go 切片：用下标循环，再拼成普通 JS 数组
    const users = {}
    for (let i = 0; i < usersByKey.length; i++) users[usersByKey[i].key] = usersByKey[i].users
    const views = {}
    for (let i = 0; i < dailyViews.length; i++) views[dailyViews[i].day] = dailyViews[i].hits

    const events = []
    for (let i = 0; i < byKey.length; i++) {
      const r = byKey[i]
      events.push({ key: r.key, hits: r.hits, users: users[r.key] || 0 })
    }
    events.sort((a, b) => b.users - a.users || b.hits - a.hits)

    const series = []
    for (let i = 0; i < daily.length; i++) {
      series.push({ day: daily[i].day, users: daily[i].users, views: views[daily[i].day] || 0 })
    }

    return {
      from: from,
      to: this.day(0),
      days: days,
      users: total.length ? total[0].users : 0,
      events: events,
      daily: series,
      trees: this.trees(from),
    }
  },

  // 个人圣诞树：只给总数（全部 + 这段时间新增），不带树名、主人或留言内容。
  // from 是上海日期 YYYY-MM-DD；created 存的是 UTC "YYYY-MM-DD HH:MM:SS.sssZ"，按字符串比较即可。
  trees(from) {
    const db = $app.db()
    const since = new Date(Date.parse(from + "T00:00:00Z") - H8).toISOString().replace("T", " ")
    const one = (sql) => {
      const r = arrayOf(new DynamicModel({ c: 0 }))
      db.newQuery(sql).bind({ since: since }).all(r)
      return r.length ? r[0].c : 0
    }
    return {
      trees: one("SELECT COUNT(*) AS c FROM my_trees"),
      trees_new: one("SELECT COUNT(*) AS c FROM my_trees WHERE created >= {:since}"),
      letters: one("SELECT COUNT(*) AS c FROM tree_letters WHERE status = 'visible'"),
      letters_new: one("SELECT COUNT(*) AS c FROM tree_letters WHERE status = 'visible' AND created >= {:since}"),
      with_letters: one("SELECT COUNT(DISTINCT tree) AS c FROM tree_letters WHERE status = 'visible'"),
    }
  },
}
