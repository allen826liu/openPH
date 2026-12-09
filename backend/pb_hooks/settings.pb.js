/// <reference path="../pb_data/types.d.ts" />
// 每次启动把依赖环境变量的设置同步进数据库（迁移只跑一次，环境变量会变，所以放这里。
// 注意：0.40 的 JSVM 没有 onServe；全新数据库首次启动时这里先于迁移执行，所以迁移里也读了同样的环境变量）
onBootstrap((e) => {
  e.next()

  const env = (k, d) => {
    const v = $os.getenv(k)
    return v ? v : d
  }
  const s = $app.settings()

  s.smtp.enabled = true
  s.smtp.host = env("OPENPH_SMTP_HOST", "127.0.0.1")
  s.smtp.port = parseInt(env("OPENPH_SMTP_PORT", "1025"), 10)
  s.smtp.username = env("OPENPH_SMTP_USER", "")
  s.smtp.password = env("OPENPH_SMTP_PASS", "")
  s.smtp.tls = s.smtp.port === 465 // 465 隐式 TLS；587/25/1025 走 STARTTLS 或明文
  s.meta.senderAddress = env("OPENPH_SMTP_SENDER", "no-reply@openph.local")
  s.meta.appURL = env("OPENPH_APP_URL", "http://127.0.0.1:8090")
  s.rateLimits.enabled = env("OPENPH_RATE_LIMIT", "on") !== "off"

  $app.save(s)
})
