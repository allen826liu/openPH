/// <reference path="../pb_data/types.d.ts" />
// 在线对战五子棋：通过 6 位房间号联通，不设大厅。
// gomoku_rooms：listRule = null（不能枚举房间），viewRule = 登录用户（用于 PocketBase Realtime 订阅单个房间），
// 所有写入（创建、加入、落子、悔棋、认输、再来一局）全部走 pb_hooks/gomoku.pb.js 的自定义接口。
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  const g = new Collection({ type: "base", name: "gomoku_rooms" })
  g.fields.add(new TextField({ name: "code", required: true, min: 6, max: 12, pattern: "^[A-Z0-9]+$" }))
  g.fields.add(new SelectField({ name: "status", required: true, maxSelect: 1, values: ["waiting", "playing", "finished"] }))
  g.fields.add(new RelationField({ name: "black", maxSelect: 1, collectionId: users.id, cascadeDelete: false }))
  g.fields.add(new RelationField({ name: "white", maxSelect: 1, collectionId: users.id, cascadeDelete: false }))
  g.fields.add(new TextField({ name: "black_name", max: 30 }))
  g.fields.add(new TextField({ name: "white_name", max: 30 }))
  g.fields.add(new SelectField({ name: "turn", required: true, maxSelect: 1, values: ["black", "white"] }))
  g.fields.add(new JSONField({ name: "moves", maxSize: 16384 }))
  g.fields.add(new SelectField({ name: "winner", required: true, maxSelect: 1, values: ["none", "black", "white", "draw"] }))
  g.fields.add(new SelectField({ name: "win_reason", required: true, maxSelect: 1, values: ["none", "five", "resign", "draw"] }))
  g.fields.add(new JSONField({ name: "win_line", maxSize: 2000 }))
  g.fields.add(new SelectField({ name: "undo_by", required: true, maxSelect: 1, values: ["none", "black", "white"] }))
  g.fields.add(new BoolField({ name: "rematch_black" }))
  g.fields.add(new BoolField({ name: "rematch_white" }))
  g.fields.add(new NumberField({ name: "round", onlyInt: true, min: 1 }))
  g.fields.add(new NumberField({ name: "black_wins", onlyInt: true, min: 0 }))
  g.fields.add(new NumberField({ name: "white_wins", onlyInt: true, min: 0 }))
  g.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  g.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  g.indexes = [
    "CREATE UNIQUE INDEX idx_gomoku_rooms_code ON gomoku_rooms (code)",
    "CREATE INDEX idx_gomoku_rooms_updated ON gomoku_rooms (updated)",
    "CREATE INDEX idx_gomoku_rooms_black_created ON gomoku_rooms (black, created)",
  ]
  app.save(g)

  const gc = app.findCollectionByNameOrId("gomoku_rooms")
  gc.listRule = null // 不设大厅，禁止列出房间
  gc.viewRule = '@request.auth.id != ""' // 允许已登录用户通过房间 ID 订阅 Realtime
  gc.createRule = null
  gc.updateRule = null
  gc.deleteRule = null
  app.save(gc)

  // 五子棋接口单独限流：同一 IP 每分钟最多 120 次（覆盖落子、悔棋、再来一局等操作）
  const s = app.settings()
  const label = "POST /api/openph/gomoku/"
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
    app.delete(app.findCollectionByNameOrId("gomoku_rooms"))
  } catch (_) {}
})
