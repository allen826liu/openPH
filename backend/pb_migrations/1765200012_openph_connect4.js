/// <reference path="../pb_data/types.d.ts" />
// 在线对战四子棋（Connect Four）：7×6 重力棋盘，通过 6 位房间号联通，不设大厅。
// connect4_rooms：listRule = null，viewRule = 登录用户（用于 PocketBase Realtime 订阅单个房间），
// 所有写入走 pb_hooks/connect4.pb.js 的自定义接口。
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  const c = new Collection({ type: "base", name: "connect4_rooms" })
  c.fields.add(new TextField({ name: "code", required: true, min: 6, max: 12, pattern: "^[A-Z0-9]+$" }))
  c.fields.add(new SelectField({ name: "status", required: true, maxSelect: 1, values: ["waiting", "playing", "finished"] }))
  c.fields.add(new RelationField({ name: "red", maxSelect: 1, collectionId: users.id, cascadeDelete: false }))
  c.fields.add(new RelationField({ name: "yellow", maxSelect: 1, collectionId: users.id, cascadeDelete: false }))
  c.fields.add(new TextField({ name: "red_name", max: 30 }))
  c.fields.add(new TextField({ name: "yellow_name", max: 30 }))
  c.fields.add(new SelectField({ name: "turn", required: true, maxSelect: 1, values: ["red", "yellow"] }))
  c.fields.add(new JSONField({ name: "moves", maxSize: 8192 }))
  c.fields.add(new SelectField({ name: "winner", required: true, maxSelect: 1, values: ["none", "red", "yellow", "draw"] }))
  c.fields.add(new SelectField({ name: "win_reason", required: true, maxSelect: 1, values: ["none", "four", "resign", "draw"] }))
  c.fields.add(new JSONField({ name: "win_line", maxSize: 2000 }))
  c.fields.add(new SelectField({ name: "undo_by", required: true, maxSelect: 1, values: ["none", "red", "yellow"] }))
  c.fields.add(new BoolField({ name: "rematch_red" }))
  c.fields.add(new BoolField({ name: "rematch_yellow" }))
  c.fields.add(new NumberField({ name: "round", onlyInt: true, min: 1 }))
  c.fields.add(new NumberField({ name: "red_wins", onlyInt: true, min: 0 }))
  c.fields.add(new NumberField({ name: "yellow_wins", onlyInt: true, min: 0 }))
  c.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  c.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  c.indexes = [
    "CREATE UNIQUE INDEX idx_connect4_rooms_code ON connect4_rooms (code)",
    "CREATE INDEX idx_connect4_rooms_updated ON connect4_rooms (updated)",
    "CREATE INDEX idx_connect4_rooms_red_created ON connect4_rooms (red, created)",
  ]
  app.save(c)

  const cc = app.findCollectionByNameOrId("connect4_rooms")
  cc.listRule = null
  cc.viewRule = '@request.auth.id != ""'
  cc.createRule = null
  cc.updateRule = null
  cc.deleteRule = null
  app.save(cc)

  const s = app.settings()
  const label = "POST /api/openph/connect4/"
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
    app.delete(app.findCollectionByNameOrId("connect4_rooms"))
  } catch (_) {}
})
