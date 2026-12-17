/// <reference path="../pb_data/types.d.ts" />
// 从仓库发布资料：后端每次启动、之后每 10 分钟，把 pb_hooks/content/*.md 和 *.html 同步进资料库。
// 说明见 pb_hooks/content/README.md。
onBootstrap((e) => {
  e.next()
  try {
    require(`${__hooks}/content_sync.js`).sync()
  } catch (err) {
    console.log("[content-sync] 出错：" + (err && err.message ? err.message : err))
  }
})

cronAdd("openph_content_sync", "*/10 * * * *", () => {
  try {
    require(`${__hooks}/content_sync.js`).sync()
  } catch (err) {
    console.log("[content-sync] 出错：" + (err && err.message ? err.message : err))
  }
})
