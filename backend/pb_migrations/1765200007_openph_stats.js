/// <reference path="../pb_data/types.d.ts" />
// 匿名使用统计（见 pb_hooks/stats.pb.js）。
// stats_daily：每天每个事件的次数，长期保留。
// stats_visitors：每天每个事件有哪些匿名访客（访客编号的哈希），用来算人数；35 天后由定时任务删除。
// 两张表都只给服务端钩子读写：API 规则全部为 null。不存 IP、不关联账号。
migrate((app) => {
  const daily = new Collection({
    type: "base",
    name: "stats_daily",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
  })
  daily.fields.add(new TextField({ name: "day", required: true, max: 10 }))
  daily.fields.add(new TextField({ name: "key", required: true, max: 64 }))
  daily.fields.add(new NumberField({ name: "hits", onlyInt: true, min: 0 }))
  daily.indexes = ["CREATE UNIQUE INDEX idx_stats_daily_day_key ON stats_daily (day, key)"]
  app.save(daily)

  const visitors = new Collection({
    type: "base",
    name: "stats_visitors",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
  })
  visitors.fields.add(new TextField({ name: "day", required: true, max: 10 }))
  visitors.fields.add(new TextField({ name: "key", required: true, max: 64 }))
  visitors.fields.add(new TextField({ name: "v", required: true, max: 16 }))
  visitors.indexes = [
    "CREATE UNIQUE INDEX idx_stats_visitors_day_key_v ON stats_visitors (day, key, v)",
    "CREATE INDEX idx_stats_visitors_day_v ON stats_visitors (day, v)",
  ]
  app.save(visitors)

  // 统计接口单独限流：同一 IP 每分钟最多 120 条（规则按顺序匹配，放在最前面）
  // （rules 是 Go 切片，逐条复制成普通对象再拼新数组）
  const s = app.settings()
  const label = "POST /api/openph/e"
  const rules = [{ label: label, audience: "", duration: 60, maxRequests: 120 }]
  let present = false
  for (let i = 0; i < s.rateLimits.rules.length; i++) {
    const r = s.rateLimits.rules[i]
    if (r.label === label) present = true
    rules.push({ label: r.label, audience: r.audience, duration: r.duration, maxRequests: r.maxRequests })
  }
  if (!present) {
    s.rateLimits.rules = rules
    app.save(s)
  }
}, (app) => {
  for (const name of ["stats_visitors", "stats_daily"]) {
    try {
      app.delete(app.findCollectionByNameOrId(name))
    } catch (_) {}
  }
})
