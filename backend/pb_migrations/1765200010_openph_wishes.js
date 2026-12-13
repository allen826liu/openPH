/// <reference path="../pb_data/types.d.ts" />
// 意见（许愿池）：wishes 存意见，wish_votes 存投票。见 pb_hooks/wishes.pb.js。
// wishes：登录后提交，直接公开；审核员可以改进展、撤下。author 是 hidden 字段，API 不返回。
// wish_votes：只由钩子读写（API 规则全部为 null）。voter 是哈希：登录用户按账号，没登录按浏览器的匿名编号；
// 不存 IP、不存原始编号。票数汇总写回 wishes.verified_votes / anon_votes。
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  const w = new Collection({ type: "base", name: "wishes" })
  w.fields.add(new TextField({ name: "title", required: true, max: 90 }))
  w.fields.add(new TextField({ name: "desc", required: true, max: 1000 }))
  w.fields.add(new SelectField({ name: "category", required: true, maxSelect: 1, values: ["campus", "study"] }))
  w.fields.add(new SelectField({ name: "status", required: true, maxSelect: 1, values: ["open", "adopted", "building", "shipped", "removed"] }))
  w.fields.add(new TextField({ name: "status_note", max: 200 }))
  w.fields.add(new TextField({ name: "grade", max: 20 }))
  w.fields.add(new NumberField({ name: "verified_votes", onlyInt: true, min: 0 }))
  w.fields.add(new NumberField({ name: "anon_votes", onlyInt: true, min: 0 }))
  w.fields.add(new RelationField({ name: "author", required: true, maxSelect: 1, collectionId: users.id, cascadeDelete: true, hidden: true }))
  w.fields.add(new RelationField({ name: "removed_by", maxSelect: 1, collectionId: users.id, cascadeDelete: false, hidden: true }))
  w.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  w.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  w.indexes = [
    "CREATE INDEX idx_wishes_status_created ON wishes (status, created)",
    "CREATE INDEX idx_wishes_author_created ON wishes (author, created)",
  ]
  app.save(w)

  const wc = app.findCollectionByNameOrId("wishes")
  wc.listRule = 'status != "removed" || @request.auth.role = "moderator"'
  wc.viewRule = 'status != "removed" || @request.auth.role = "moderator"'
  wc.createRule = '@request.auth.id != ""' // author / status / 票数由钩子写
  wc.updateRule = '@request.auth.role = "moderator"' // 只能改 status / status_note（钩子限制）
  wc.deleteRule = null // 删除只有 superuser；审核员用「撤下」
  app.save(wc)

  const v = new Collection({
    type: "base",
    name: "wish_votes",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
  })
  v.fields.add(new RelationField({ name: "wish", required: true, maxSelect: 1, collectionId: wc.id, cascadeDelete: true }))
  v.fields.add(new TextField({ name: "voter", required: true, max: 40 }))
  v.fields.add(new BoolField({ name: "verified" }))
  v.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  v.indexes = [
    "CREATE UNIQUE INDEX idx_wish_votes_wish_voter ON wish_votes (wish, voter)",
    "CREATE INDEX idx_wish_votes_voter ON wish_votes (voter)",
  ]
  app.save(v)

  // 投票接口单独限流：同一 IP 每分钟最多 40 次（放在最前面，先于通用规则匹配）
  const s = app.settings()
  const label = "POST /api/openph/wishes/"
  const rules = [{ label: label, audience: "", duration: 60, maxRequests: 40 }]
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
  for (const name of ["wish_votes", "wishes"]) {
    try {
      app.delete(app.findCollectionByNameOrId(name))
    } catch (_) {}
  }
})
