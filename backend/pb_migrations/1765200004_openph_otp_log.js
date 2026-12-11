/// <reference path="../pb_data/types.d.ts" />
// otp_log：每次请求验证码记一行，用来做「同一邮箱 10 分钟最多 3 次」。
// 存在数据库里，服务重启后计数还在（以前放在进程内存，重启清零）。
// 只有服务端钩子读写：API 规则全部为 null，任何人（包括登录用户）都读不到。
migrate((app) => {
  const log = new Collection({
    type: "base",
    name: "otp_log",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
  })
  log.fields.add(new TextField({ name: "email", required: true, max: 200 }))
  log.fields.add(new AutodateField({ name: "created", onCreate: true, onUpdate: false }))
  log.indexes = ["CREATE INDEX idx_otp_log_email_created ON otp_log (email, created)"]
  app.save(log)
}, (app) => {
  const log = app.findCollectionByNameOrId("otp_log")
  app.delete(log)
})
