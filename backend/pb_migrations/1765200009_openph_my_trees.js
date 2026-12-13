/// <reference path="../pb_data/types.d.ts" />
// 个人圣诞树：每个账号一棵（my_trees），别人凭链接给你留言（tree_letters），不用登录。
// 留言只有树的主人能看，而且 12 月 25 日才拆开；主人可以删、可以举报，审核员只看得到被举报的。
// 读写都走 pb_hooks/mytree.pb.js 里的接口，集合规则基本全关。
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  const trees = new Collection({ type: "base", name: "my_trees" })
  trees.fields.add(new RelationField({ name: "owner", required: true, maxSelect: 1, collectionId: users.id, cascadeDelete: true, hidden: true }))
  trees.fields.add(new TextField({ name: "slug", required: true, min: 8, max: 16, pattern: "^[a-z0-9]+$" }))
  trees.fields.add(new TextField({ name: "title", max: 20 }))
  trees.fields.add(new BoolField({ name: "accepting" }))
  trees.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  trees.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  trees.indexes = [
    "CREATE UNIQUE INDEX idx_my_trees_slug ON my_trees (slug)",
    "CREATE UNIQUE INDEX idx_my_trees_owner ON my_trees (owner)",
  ]
  app.save(trees)

  const t = app.findCollectionByNameOrId("my_trees")
  const own = '@request.auth.id != "" && owner = @request.auth.id'
  t.listRule = own
  t.viewRule = own
  t.createRule = '@request.auth.id != ""' // owner / slug 由钩子写，一人一棵
  t.updateRule = own // 只能改 title / accepting（钩子限制）
  t.deleteRule = own // 留言跟着删
  app.save(t)

  const letters = new Collection({ type: "base", name: "tree_letters" })
  letters.fields.add(new RelationField({ name: "tree", required: true, maxSelect: 1, collectionId: t.id, cascadeDelete: true }))
  letters.fields.add(new TextField({ name: "text", required: true, max: 100 }))
  letters.fields.add(new TextField({ name: "from_name", max: 20 }))
  letters.fields.add(new SelectField({ name: "color", required: true, maxSelect: 1, values: ["red", "gold", "blue", "coral", "cream"] }))
  // 发信人当天的匿名指纹：sha256(随机盐 + IP + 日期) 前 16 位，只用来限流，第二天就对不上了
  letters.fields.add(new TextField({ name: "sender_key", max: 32, hidden: true }))
  letters.fields.add(new BoolField({ name: "reported" }))
  letters.fields.add(new SelectField({ name: "status", required: true, maxSelect: 1, values: ["visible", "removed"] }))
  letters.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  letters.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  letters.indexes = [
    "CREATE INDEX idx_letters_tree_created ON tree_letters (tree, created)",
    "CREATE INDEX idx_letters_sender ON tree_letters (sender_key, created)",
  ]
  app.save(letters)

  const l = app.findCollectionByNameOrId("tree_letters")
  const mod = '@request.auth.role = "moderator" && reported = true'
  l.listRule = mod // 审核员只看得到被举报的
  l.viewRule = mod
  l.createRule = null // 只能走 POST /api/openph/trees/{slug}/letters
  l.updateRule = mod // 只能改 status（钩子限制）
  l.deleteRule = null // 主人删除走 /api/openph/mytree/letters/{id}
  app.save(l)

  // 限流指纹用的随机盐，只在服务器上
  const kv = new Collection({ type: "base", name: "openph_kv" })
  kv.fields.add(new TextField({ name: "key", required: true, max: 64 }))
  kv.fields.add(new TextField({ name: "value", max: 512 }))
  kv.indexes = ["CREATE UNIQUE INDEX idx_openph_kv_key ON openph_kv (key)"]
  app.save(kv)
  const rec = new Record(app.findCollectionByNameOrId("openph_kv"))
  rec.set("key", "tree_salt")
  rec.set("value", $security.randomString(40))
  app.save(rec)
}, (app) => {
  for (const n of ["tree_letters", "my_trees", "openph_kv"]) app.delete(app.findCollectionByNameOrId(n))
})
