/// <reference path="../pb_data/types.d.ts" />
// 本地开发（backend/dev.sh 用 --publicDir 托管 ../web）时让 /study 打开 study.html，和线上的
// Caddy（try_files {path} {path}.html）一致。线上 Caddy 只把 /api/* 转给 PocketBase，这里不会生效。
routerUse((e) => {
  const p = e.request.url.path
  if ((e.request.method === "GET" || e.request.method === "HEAD") && /^\/[a-z0-9-]+$/.test(p)) {
    e.request.setPathValue("path", p.slice(1) + ".html")
  }
  return e.next()
})
