/// <reference path="../pb_data/types.d.ts" />
// 网站里的「超级管理员」（users.role = "admin"）：
//   - 拥有审核员的全部权限（审核资料、看统计）；
//   - 另外能在网站的「账号管理」页（admin.html）设审核员 / 超级管理员、删除账号。
// 和 PocketBase 自带的后台 superuser 不是一回事：admin 用邮箱验证码在网站上登录，不用开 SSH 隧道。
// 这次迁移顺便把两位维护者的账号设成 admin（账号还没注册就跳过；以后在账号管理页里加人）。
// 资料表的三条规则，和 1765200002 里的一样，只是「审核员」换成「审核员或超级管理员」
const rules = (mod) => ({
  listRule: 'status = "approved" || (@request.auth.id != "" && author = @request.auth.id) || ' + mod,
  viewRule: 'status = "approved" || (@request.auth.id != "" && author = @request.auth.id) || ' + mod,
  updateRule: '@request.auth.id != "" && (author = @request.auth.id || ' + mod + ')',
})
const MOD = '@request.auth.role = "moderator"'
const MOD_OR_ADMIN = '(@request.auth.role = "moderator" || @request.auth.role = "admin")'
const FIRST_ADMINS = ["liudaocheng26@shphschool.com", "easonwyx@outlook.com"]

migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  users.fields.getByName("role").values = ["user", "moderator", "admin"]
  app.save(users)

  const m = app.findCollectionByNameOrId("materials")
  Object.assign(m, rules(MOD_OR_ADMIN))
  app.save(m)

  for (const email of FIRST_ADMINS) {
    try {
      const u = app.findAuthRecordByEmail("users", email)
      u.set("role", "admin")
      app.save(u)
    } catch (_) {
      // 还没注册
    }
  }
}, (app) => {
  const m = app.findCollectionByNameOrId("materials")
  Object.assign(m, rules(MOD))
  app.save(m)

  app.db().newQuery("UPDATE users SET role = 'moderator' WHERE role = 'admin'").execute()
  const users = app.findCollectionByNameOrId("users")
  users.fields.getByName("role").values = ["user", "moderator"]
  app.save(users)
})
