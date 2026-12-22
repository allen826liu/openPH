/// <reference path="../pb_data/types.d.ts" />
// Prometheus 监控指标：统计全站 /api/* 调用次数与响应延迟，并在 Linux 服务器上附带主机 CPU / 内存 / 进程 RSS。
// 访问需要环境变量 OPENPH_METRICS_TOKEN（Bearer 鉴权）；未设置时接口返回 404，不对外暴露。

onBootstrap((e) => {
  e.next()
  const m = require(`${__hooks}/metrics.js`)
  m.ensureStartTime($app.store())
})

// 优先级 -1050：位于 PanicRecover (-9999) 之后、ActivityLogger / RateLimit / 鉴权 / 路由处理器之前，
// 能完整捕获所有 /api/* 请求（含 400 / 401 / 403 / 404 / 429 / 5xx）的真实耗时与状态码。
routerUse(
  new Middleware(
    (e) => {
      const m = require(`${__hooks}/metrics.js`)
      return m.middleware(e)
    },
    -1050,
    "openph_metrics"
  )
)

routerAdd("GET", "/api/openph/metrics", (e) => {
  const m = require(`${__hooks}/metrics.js`)
  m.checkMetricsAuth(e)
  e.response.header().set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  e.response.header().set("Cache-Control", "no-store")
  return e.string(200, m.renderPrometheus())
})
