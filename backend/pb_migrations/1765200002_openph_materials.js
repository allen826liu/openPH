/// <reference path="../pb_data/types.d.ts" />
// materials：资料表
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  const materials = new Collection({
    type: "base",
    name: "materials",
  })
  materials.fields.add(new TextField({ name: "title", required: true, max: 80 }))
  materials.fields.add(new TextField({ name: "summary", max: 500 }))
  materials.fields.add(new SelectField({ name: "kind", required: true, maxSelect: 1, values: ["pdf", "image", "link", "html"] }))
  materials.fields.add(new FileField({ name: "file", maxSelect: 1, maxSize: 20 * 1024 * 1024, protected: false }))
  materials.fields.add(new URLField({ name: "url" }))
  materials.fields.add(new SelectField({ name: "curriculum", maxSelect: 1, values: ["IB", "AP", "A-Level", "通用"] }))
  materials.fields.add(new TextField({ name: "subject", max: 60 }))
  materials.fields.add(new JSONField({ name: "tags", maxSize: 2000 }))
  materials.fields.add(new RelationField({ name: "author", required: true, maxSelect: 1, collectionId: users.id, cascadeDelete: true }))
  materials.fields.add(new SelectField({ name: "status", required: true, maxSelect: 1, values: ["pending", "approved", "rejected", "removed"] }))
  materials.fields.add(new TextField({ name: "reject_reason", max: 500 }))
  materials.fields.add(new RelationField({ name: "reviewed_by", maxSelect: 1, collectionId: users.id, cascadeDelete: false }))
  materials.fields.add(new DateField({ name: "reviewed_at" }))
  materials.fields.add(new NumberField({ name: "views", min: 0, onlyInt: true }))
  materials.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  materials.fields.add(new AutodateField({ name: "updated", onCreate: true, onUpdate: true }))
  materials.indexes = [
    "CREATE INDEX idx_materials_author_created ON materials (author, created)",
    "CREATE INDEX idx_materials_status_created ON materials (status, created)",
  ]
  app.save(materials)

  // 规则要等字段存在之后再设置（重新取一次集合）
  const m = app.findCollectionByNameOrId("materials")
  m.listRule = 'status = "approved" || (@request.auth.id != "" && author = @request.auth.id) || @request.auth.role = "moderator"'
  m.viewRule = 'status = "approved" || (@request.auth.id != "" && author = @request.auth.id) || @request.auth.role = "moderator"'
  m.createRule = '@request.auth.id != ""'
  // 粗粒度：作者或 moderator。字段级限制（pending 才能改、只能改成 removed）在 pb_hooks/materials.pb.js
  m.updateRule = '@request.auth.id != "" && (author = @request.auth.id || @request.auth.role = "moderator")'
  m.deleteRule = null // 真删只有 superuser
  app.save(m)
}, (app) => {
  const c = app.findCollectionByNameOrId("materials")
  app.delete(c)
})
