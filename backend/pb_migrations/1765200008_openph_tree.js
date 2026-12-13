/// <reference path="../pb_data/types.d.ts" />
// tree_notes：圣诞树留言板。登录后留言，直接上树；作者可删，moderator 可撤下。
// author 是 hidden 字段：API 永远不返回，匿名留言不会被反查；显示名在创建时写进 display_name。
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  const c = new Collection({ type: "base", name: "tree_notes" })
  c.fields.add(new TextField({ name: "text", required: true, max: 80 }))
  c.fields.add(new SelectField({ name: "color", required: true, maxSelect: 1, values: ["red", "gold", "blue", "coral", "cream"] }))
  c.fields.add(new BoolField({ name: "anonymous" }))
  c.fields.add(new TextField({ name: "display_name", max: 40 }))
  c.fields.add(new RelationField({ name: "author", required: true, maxSelect: 1, collectionId: users.id, cascadeDelete: true, hidden: true }))
  c.fields.add(new SelectField({ name: "status", required: true, maxSelect: 1, values: ["visible", "removed"] }))
  c.fields.add(new RelationField({ name: "removed_by", maxSelect: 1, collectionId: users.id, cascadeDelete: false, hidden: true }))
  c.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  c.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  c.indexes = [
    "CREATE INDEX idx_tree_status_created ON tree_notes (status, created)",
    "CREATE INDEX idx_tree_author_created ON tree_notes (author, created)",
  ]
  app.save(c)

  const t = app.findCollectionByNameOrId("tree_notes")
  t.listRule = 'status = "visible" || @request.auth.role = "moderator"'
  t.viewRule = 'status = "visible" || @request.auth.role = "moderator"'
  t.createRule = '@request.auth.id != ""' // author / display_name / status 由钩子写
  t.updateRule = '@request.auth.role = "moderator"' // 只能改 status（钩子限制）
  t.deleteRule = '@request.auth.id != "" && author = @request.auth.id'
  app.save(t)
}, (app) => {
  app.delete(app.findCollectionByNameOrId("tree_notes"))
})
