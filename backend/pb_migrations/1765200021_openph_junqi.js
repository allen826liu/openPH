/// <reference path="../pb_data/types.d.ts" />
// 在线对战军棋（标准布阵暗棋）：免登录凭房间号直连，不设大厅。
// 防作弊设计：board / red_key / blue_key 全部设为 hidden: true，
// PocketBase Realtime 只推送非敏感的状态变更信号，前端收到后再调用 GET /api/openph/junqi/rooms/{code}
// 由服务端按当前视角做战争迷雾脱敏（对手暗子只返回 { side, hidden: true }，绝不泄露棋子级别）。
migrate((app) => {
  const j = new Collection({ type: "base", name: "junqi_rooms" })
  j.fields.add(new TextField({ name: "code", required: true, min: 6, max: 12, pattern: "^[A-Z0-9]+$" }))
  j.fields.add(new SelectField({ name: "status", required: true, maxSelect: 1, values: ["waiting", "setup", "playing", "finished"] }))
  j.fields.add(new TextField({ name: "red_key", max: 64, hidden: true }))
  j.fields.add(new TextField({ name: "blue_key", max: 64, hidden: true }))
  j.fields.add(new TextField({ name: "red_name", max: 30 }))
  j.fields.add(new TextField({ name: "blue_name", max: 30 }))
  j.fields.add(new BoolField({ name: "red_ready" }))
  j.fields.add(new BoolField({ name: "blue_ready" }))
  j.fields.add(new BoolField({ name: "red_commander_dead" }))
  j.fields.add(new BoolField({ name: "blue_commander_dead" }))
  j.fields.add(new SelectField({ name: "turn", required: true, maxSelect: 1, values: ["red", "blue"] }))
  // 完整 12×5 棋盘严格 hidden，绝不通过 Realtime 或原生集合接口下发
  j.fields.add(new JSONField({ name: "board", maxSize: 32768, hidden: true }))
  j.fields.add(new JSONField({ name: "last_move", maxSize: 2048 }))
  j.fields.add(new NumberField({ name: "move_count", onlyInt: true, min: 0 }))
  j.fields.add(new SelectField({ name: "winner", required: true, maxSelect: 1, values: ["none", "red", "blue", "draw"] }))
  j.fields.add(new SelectField({ name: "win_reason", required: true, maxSelect: 1, values: ["none", "flag", "nomoves", "resign", "agreement"] }))
  j.fields.add(new SelectField({ name: "draw_by", required: true, maxSelect: 1, values: ["none", "red", "blue"] }))
  j.fields.add(new BoolField({ name: "rematch_red" }))
  j.fields.add(new BoolField({ name: "rematch_blue" }))
  j.fields.add(new NumberField({ name: "round", onlyInt: true, min: 1 }))
  j.fields.add(new NumberField({ name: "red_wins", onlyInt: true, min: 0 }))
  j.fields.add(new NumberField({ name: "blue_wins", onlyInt: true, min: 0 }))
  j.fields.add(new JSONField({ name: "chat", maxSize: 32768 }))
  j.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  j.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  j.indexes = [
    "CREATE UNIQUE INDEX idx_junqi_rooms_code ON junqi_rooms (code)",
    "CREATE INDEX idx_junqi_rooms_updated ON junqi_rooms (updated)",
    "CREATE INDEX idx_junqi_rooms_rk_created ON junqi_rooms (red_key, created)",
  ]
  app.save(j)

  const jc = app.findCollectionByNameOrId("junqi_rooms")
  jc.listRule = null
  jc.viewRule = "" // 仅用于按记录 ID 订阅 Realtime 变更通知；敏感字段均为 hidden
  jc.createRule = null
  jc.updateRule = null
  jc.deleteRule = null
  app.save(jc)

  const s = app.settings()
  const label = "POST /api/openph/junqi/"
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
  try {
    app.delete(app.findCollectionByNameOrId("junqi_rooms"))
  } catch (_) {}
})
