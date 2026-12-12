/// <reference path="../pb_data/types.d.ts" />
// private_materials：私密资料，只有上传者本人能看（换设备登录同一个账号也能看）。
// 不进资料库、不审核、不计浏览数；文件是 protected，下载要带本人的 file token。
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  const c = new Collection({ type: "base", name: "private_materials" })
  c.fields.add(new TextField({ name: "title", required: true, max: 80 }))
  c.fields.add(new TextField({ name: "summary", max: 500 }))
  c.fields.add(new SelectField({ name: "kind", required: true, maxSelect: 1, values: ["pdf", "image", "link", "html", "markdown"] }))
  c.fields.add(new FileField({ name: "file", maxSelect: 1, maxSize: 20 * 1024 * 1024, protected: true }))
  c.fields.add(new URLField({ name: "url" }))
  c.fields.add(new TextField({ name: "subject", max: 60 }))
  c.fields.add(new JSONField({ name: "tags", maxSize: 2000 }))
  c.fields.add(new RelationField({ name: "owner", required: true, maxSelect: 1, collectionId: users.id, cascadeDelete: true }))
  c.fields.add(new NumberField({ name: "size", min: 0, onlyInt: true }))
  c.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  c.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  c.indexes = ["CREATE INDEX idx_private_owner_created ON private_materials (owner, created)"]
  app.save(c)

  const p = app.findCollectionByNameOrId("private_materials")
  const own = '@request.auth.id != "" && owner = @request.auth.id'
  p.listRule = own
  p.viewRule = own // 也决定谁能拿 file token 下载 protected 文件
  p.createRule = '@request.auth.id != ""' // owner 由钩子强制设成本人
  p.updateRule = own // 能改哪些字段在 pb_hooks/private.pb.js
  p.deleteRule = own // 本人真删，文件一起删掉，腾出空间
  app.save(p)
}, (app) => {
  app.delete(app.findCollectionByNameOrId("private_materials"))
})
