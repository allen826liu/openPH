/// <reference path="../pb_data/types.d.ts" />
// 五子棋个人战绩统计：纯加法迁移。
// 1. 新增 gomoku_matches 集合，持久化每局结束后的对局记录（仅通过自定义接口查询登录用户自己的记录，集合 API 全关）。
// 2. 在 gomoku_rooms 上增加可选字段 round_start_ms，用于计算每局对局时长（老房间或旧代码忽略它不受影响）。
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  const m = new Collection({
    type: "base",
    name: "gomoku_matches",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
  })
  m.fields.add(new TextField({ name: "room_code", max: 12 }))
  m.fields.add(new NumberField({ name: "round", onlyInt: true, min: 1 }))
  m.fields.add(new RelationField({ name: "black", maxSelect: 1, collectionId: users.id, cascadeDelete: false }))
  m.fields.add(new RelationField({ name: "white", maxSelect: 1, collectionId: users.id, cascadeDelete: false }))
  m.fields.add(new TextField({ name: "black_name", max: 30 }))
  m.fields.add(new TextField({ name: "white_name", max: 30 }))
  m.fields.add(new SelectField({ name: "winner", required: true, maxSelect: 1, values: ["black", "white", "draw"] }))
  m.fields.add(new SelectField({ name: "win_reason", required: true, maxSelect: 1, values: ["five", "resign", "draw"] }))
  m.fields.add(new NumberField({ name: "move_count", onlyInt: true, min: 0 }))
  m.fields.add(new TextField({ name: "opening", max: 16 }))
  m.fields.add(new NumberField({ name: "duration_sec", onlyInt: true, min: 0 }))
  m.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  m.indexes = [
    "CREATE INDEX idx_gm_matches_black ON gomoku_matches (black, created)",
    "CREATE INDEX idx_gm_matches_white ON gomoku_matches (white, created)",
  ]
  app.save(m)

  const rooms = app.findCollectionByNameOrId("gomoku_rooms")
  if (!rooms.fields.getByName("round_start_ms")) {
    rooms.fields.add(new NumberField({ name: "round_start_ms", onlyInt: true, min: 0 }))
    app.save(rooms)
  }
}, (app) => {
  try {
    app.delete(app.findCollectionByNameOrId("gomoku_matches"))
  } catch (_) {}
  try {
    const rooms = app.findCollectionByNameOrId("gomoku_rooms")
    const f = rooms.fields.getByName("round_start_ms")
    if (f) {
      rooms.fields.removeById(f.id)
      app.save(rooms)
    }
  } catch (_) {}
})
