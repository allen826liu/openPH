/// <reference path="../pb_data/types.d.ts" />
// materials.kind 增加 markdown：.md / .markdown / .txt，前端渲染成排版好的笔记（文件里的 HTML 一律当文字显示）。
migrate((app) => {
  const c = app.findCollectionByNameOrId("materials")
  c.fields.getByName("kind").values = ["pdf", "image", "link", "html", "markdown"]
  app.save(c)
}, (app) => {
  const c = app.findCollectionByNameOrId("materials")
  c.fields.getByName("kind").values = ["pdf", "image", "link", "html"]
  app.save(c)
})
