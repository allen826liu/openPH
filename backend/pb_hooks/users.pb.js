/// <reference path="../pb_data/types.d.ts" />

// ---- 校内认证 + 默认值：每次保存都重算 campus ----
const fillUser = (e) => {
  const lib = require(`${__hooks}/lib.js`)
  e.record.set("campus", lib.isCampusEmail(e.record.getString("email")))
  if (!e.record.getString("role")) e.record.set("role", "user")
  e.next()
}
onRecordCreate(fillUser, "users")
onRecordUpdate(fillUser, "users")

// ---- 注册 + 发码：前端直接用标准的 requestOTP(email) ----
// 邮箱不存在时先建号（随机密码，密码登录已关闭），再走标准发码流程。
// 同一邮箱 10 分钟内最多发 3 次（对标准接口同样生效）。
onRecordRequestOTPRequest((e) => {
  const lib = require(`${__hooks}/lib.js`)
  const email = String((e.requestInfo().body || {}).email || "").trim().toLowerCase()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    throw new BadRequestError("邮箱格式不正确，请检查后重试。")
  }
  if (!lib.hit("otp:" + email, 3, 10 * 60 * 1000)) {
    throw new TooManyRequestsError("这个邮箱请求验证码太频繁了，请 10 分钟后再试。")
  }

  if (!e.record) {
    const users = $app.findCollectionByNameOrId("users")
    const rec = new Record(users)
    rec.set("email", email)
    rec.set("emailVisibility", false)
    rec.set("role", "user")
    rec.setPassword($security.randomString(40))
    $app.save(rec)
    e.record = rec
  }

  e.next()
})
