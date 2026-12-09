/// <reference path="../pb_data/types.d.ts" />
// users：OTP 登录、扩展字段、权限规则
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")

  // 登录方式：只留邮箱验证码
  users.passwordAuth.enabled = false
  users.otp.enabled = true
  users.otp.length = 6
  users.otp.duration = 600
  users.otp.emailTemplate.subject = "openPH 登录验证码"
  users.otp.emailTemplate.body =
    "<p>你好，</p>" +
    "<p>你的 openPH 登录验证码是：<strong style=\"font-size:20px;letter-spacing:3px\">{OTP}</strong></p>" +
    "<p>验证码 10 分钟内有效。如果不是你本人操作，请忽略这封邮件。</p>" +
    "<p>openPH</p>"
  users.authAlert.enabled = false // 验证码登录很频繁，不发「新位置登录」提醒
  users.authToken.duration = 60 * 60 * 24 * 30 // 登录保持 30 天

  // 自带字段调整
  const name = users.fields.getByName("name")
  name.max = 24
  const avatar = users.fields.getByName("avatar")
  avatar.maxSelect = 1
  avatar.maxSize = 1048576
  avatar.mimeTypes = ["image/jpeg", "image/png", "image/webp"]
  avatar.thumbs = ["100x100"]

  users.fields.add(new TextField({ name: "bio", max: 200 }))
  users.fields.add(new SelectField({
    name: "grade", maxSelect: 1,
    values: ["G9", "G10", "G11", "G12", "teacher", "alumni", "other"],
  }))
  users.fields.add(new BoolField({ name: "campus" }))
  users.fields.add(new SelectField({
    name: "role", maxSelect: 1, required: true,
    values: ["user", "moderator"],
  }))

  // 规则
  users.listRule = null          // 不开放公开列表
  users.viewRule = ""            // 任何人可按 id 查看（邮箱靠 emailVisibility=false 隐藏）
  users.createRule = null        // 注册走 OTP 钩子（服务端建号），不开放直接创建
  users.updateRule =
    'id = @request.auth.id' +
    ' && @request.body.campus:changed = false' +
    ' && @request.body.role:changed = false' +
    ' && @request.body.verified:changed = false' +
    ' && @request.body.email:changed = false' +
    ' && @request.body.emailVisibility:changed = false' +
    ' && @request.body.password:isset = false' +
    ' && @request.body.passwordConfirm:isset = false' +
    ' && @request.body.oldPassword:isset = false' +
    ' && @request.body.tokenKey:isset = false'
  users.deleteRule = "id = @request.auth.id"

  app.save(users)
}, (app) => {
})
