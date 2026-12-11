/// <reference path="../pb_data/types.d.ts" />
// 项目改名 PHub -> openPH：旧迁移已在现有数据库执行过，这里把已落库的名称和 OTP 邮件模板同步过去。
migrate((app) => {
  const s = app.settings()
  s.meta.appName = "openPH"
  s.meta.senderName = "openPH"
  app.save(s)

  const users = app.findCollectionByNameOrId("users")
  users.otp.emailTemplate.subject = users.otp.emailTemplate.subject.replace(/PHub/g, "openPH")
  users.otp.emailTemplate.body = users.otp.emailTemplate.body.replace(/PHub/g, "openPH")
  app.save(users)
}, (app) => {
  // 不回滚
})
