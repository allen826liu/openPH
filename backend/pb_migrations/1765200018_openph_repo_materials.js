/// <reference path="../pb_data/types.d.ts" />
// materials：给「从仓库发布的资料」加两个字段（只加字段，旧代码不受影响）。
//   source       仓库里的资料编号（文件名 slug），网站上传的资料为空
//   source_hash  上次同步时文件内容的 sha256，内容没变就不动它
migrate((app) => {
  const c = app.findCollectionByNameOrId("materials")
  if (!c.fields.getByName("source")) c.fields.add(new TextField({ name: "source", max: 100 }))
  if (!c.fields.getByName("source_hash")) c.fields.add(new TextField({ name: "source_hash", max: 64 }))
  c.indexes = (c.indexes || []).filter((x) => x.indexOf("idx_materials_source") < 0)
  c.indexes.push("CREATE INDEX idx_materials_source ON materials (source)")
  app.save(c)
}, (app) => {
})
