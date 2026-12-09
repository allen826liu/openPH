/// <reference path="../pb_data/types.d.ts" />
// 应用级设置：名称、发件人名、限流规则。
// SMTP / 发件地址 / appURL / 限流开关依赖环境变量，每次启动由 pb_hooks/settings.pb.js 同步。
migrate((app) => {
  const s = app.settings()
  s.meta.appName = "openPH"
  s.meta.senderName = "openPH"
  s.rateLimits.enabled = $os.getenv("OPENPH_RATE_LIMIT") !== "off" // 全新数据库首次启动时迁移晚于 pb_hooks/settings.pb.js，所以这里也读环境变量
  // 规则按顺序匹配，第一条命中的生效，所以具体的放前面
  s.rateLimits.rules = [
    // 请求验证码：同一 IP 每分钟最多 3 次
    { label: "POST /api/collections/users/request-otp", audience: "", duration: 60, maxRequests: 3 },
    // 验证码登录：防暴力猜码
    { label: "*:auth", audience: "", duration: 3, maxRequests: 5 },
    { label: "*:create", audience: "", duration: 10, maxRequests: 20 },
    { label: "/api/batch", audience: "", duration: 1, maxRequests: 3 },
    { label: "/api/", audience: "", duration: 10, maxRequests: 300 },
  ]
  app.save(s)
}, (app) => {
  // 不回滚设置
})
