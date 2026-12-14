/// <reference path="../pb_data/types.d.ts" />
// 一次性：把 Eason 的账号设为审核员（之后就能在 admins.html 上管理审核员）。
// 仓库是公开的，所以这里只放邮箱的 sha256，不放邮箱本身。账号不存在时什么也不做。
migrate((app) => {
  const want = "c53b2117c4d932e47065656b1f5a100ea1c7bf565203251922e9759a0fd47dc8"
  const users = app.findAllRecords("users")
  for (const u of users) {
    if ($security.sha256(u.getString("email").trim().toLowerCase()) !== want) continue
    if (u.getString("role") === "moderator") return
    u.set("role", "moderator")
    app.save(u)
    try {
      const log = new Record(app.findCollectionByNameOrId("role_log"))
      log.set("actor_name", "（部署脚本）")
      log.set("target", u.id)
      log.set("target_name", u.getString("name"))
      log.set("action", "add")
      app.save(log)
    } catch (_) {}
    return
  }
}, (app) => {
})
