/// <reference path="../pb_data/types.d.ts" />
// 1. 取消课间小憩联机游戏登录限制（纯加法）：
//    - 给 gomoku_rooms / gomoku_matches 增加 black_key / white_key，给 connect4_rooms 增加 red_key / yellow_key
//      （兼容已有 users 关联字段，老数据无缝保留，同时支持浏览器游客 key）。
//    - 将 gomoku_rooms / connect4_rooms 的 viewRule 放开为 ""（仍保持 listRule = null 禁止枚举房间），
//      使免登录游客也能通过房间记录 ID 订阅 PocketBase Realtime。
// 2. 新增国际象棋房间表 chess_rooms 及接口限流。
migrate((app) => {
  // --- gomoku_rooms ---
  const gr = app.findCollectionByNameOrId("gomoku_rooms")
  if (!gr.fields.getByName("black_key")) {
    gr.fields.add(new TextField({ name: "black_key", max: 64, hidden: true }))
  }
  if (!gr.fields.getByName("white_key")) {
    gr.fields.add(new TextField({ name: "white_key", max: 64, hidden: true }))
  }
  gr.viewRule = ""
  if (!gr.indexes.some((x) => String(x).indexOf("idx_gomoku_rooms_bk_created") >= 0)) {
    gr.indexes.push("CREATE INDEX idx_gomoku_rooms_bk_created ON gomoku_rooms (black_key, created)")
  }
  app.save(gr)

  // --- gomoku_matches (仍严格私有，全部规则保持 null) ---
  const gm = app.findCollectionByNameOrId("gomoku_matches")
  if (!gm.fields.getByName("black_key")) {
    gm.fields.add(new TextField({ name: "black_key", max: 64, hidden: true }))
  }
  if (!gm.fields.getByName("white_key")) {
    gm.fields.add(new TextField({ name: "white_key", max: 64, hidden: true }))
  }
  if (!gm.indexes.some((x) => String(x).indexOf("idx_gm_matches_bk") >= 0)) {
    gm.indexes.push("CREATE INDEX idx_gm_matches_bk ON gomoku_matches (black_key, created)")
  }
  if (!gm.indexes.some((x) => String(x).indexOf("idx_gm_matches_wk") >= 0)) {
    gm.indexes.push("CREATE INDEX idx_gm_matches_wk ON gomoku_matches (white_key, created)")
  }
  app.save(gm)

  // --- connect4_rooms ---
  const c4 = app.findCollectionByNameOrId("connect4_rooms")
  if (!c4.fields.getByName("red_key")) {
    c4.fields.add(new TextField({ name: "red_key", max: 64, hidden: true }))
  }
  if (!c4.fields.getByName("yellow_key")) {
    c4.fields.add(new TextField({ name: "yellow_key", max: 64, hidden: true }))
  }
  c4.viewRule = ""
  if (!c4.indexes.some((x) => String(x).indexOf("idx_connect4_rooms_rk_created") >= 0)) {
    c4.indexes.push("CREATE INDEX idx_connect4_rooms_rk_created ON connect4_rooms (red_key, created)")
  }
  app.save(c4)

  // --- chess_rooms ---
  const ch = new Collection({ type: "base", name: "chess_rooms" })
  ch.fields.add(new TextField({ name: "code", required: true, min: 6, max: 12, pattern: "^[A-Z0-9]+$" }))
  ch.fields.add(new SelectField({ name: "status", required: true, maxSelect: 1, values: ["waiting", "playing", "finished"] }))
  ch.fields.add(new TextField({ name: "white_key", max: 64, hidden: true }))
  ch.fields.add(new TextField({ name: "black_key", max: 64, hidden: true }))
  ch.fields.add(new TextField({ name: "white_name", max: 30 }))
  ch.fields.add(new TextField({ name: "black_name", max: 30 }))
  ch.fields.add(new SelectField({ name: "turn", required: true, maxSelect: 1, values: ["w", "b"] }))
  ch.fields.add(new TextField({ name: "fen", required: true, max: 128 }))
  ch.fields.add(new JSONField({ name: "moves", maxSize: 65536 }))
  ch.fields.add(new SelectField({ name: "winner", required: true, maxSelect: 1, values: ["none", "w", "b", "draw"] }))
  ch.fields.add(new SelectField({
    name: "win_reason",
    required: true,
    maxSelect: 1,
    values: ["none", "checkmate", "resign", "stalemate", "insufficient", "fifty", "repetition", "agreement"],
  }))
  ch.fields.add(new BoolField({ name: "in_check" }))
  ch.fields.add(new SelectField({ name: "undo_by", required: true, maxSelect: 1, values: ["none", "w", "b"] }))
  ch.fields.add(new SelectField({ name: "draw_by", required: true, maxSelect: 1, values: ["none", "w", "b"] }))
  ch.fields.add(new BoolField({ name: "rematch_w" }))
  ch.fields.add(new BoolField({ name: "rematch_b" }))
  ch.fields.add(new NumberField({ name: "round", onlyInt: true, min: 1 }))
  ch.fields.add(new NumberField({ name: "white_wins", onlyInt: true, min: 0 }))
  ch.fields.add(new NumberField({ name: "black_wins", onlyInt: true, min: 0 }))
  ch.fields.add(new JSONField({ name: "chat", maxSize: 32768 }))
  ch.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  ch.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  ch.indexes = [
    "CREATE UNIQUE INDEX idx_chess_rooms_code ON chess_rooms (code)",
    "CREATE INDEX idx_chess_rooms_updated ON chess_rooms (updated)",
    "CREATE INDEX idx_chess_rooms_wk_created ON chess_rooms (white_key, created)",
  ]
  app.save(ch)

  const chc = app.findCollectionByNameOrId("chess_rooms")
  chc.listRule = null
  chc.viewRule = ""
  chc.createRule = null
  chc.updateRule = null
  chc.deleteRule = null
  app.save(chc)

  // 国际象棋接口限流：同一 IP 每分钟最多 120 次
  const s = app.settings()
  const label = "POST /api/openph/chess/"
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
    app.delete(app.findCollectionByNameOrId("chess_rooms"))
  } catch (_) {}
})
