/// <reference path="../pb_data/types.d.ts" />
// 在网站上设置审核员（moderator）。
// - 只有审核员能看名单、设别人为审核员、取消别人的审核员。
// - 不能改自己的角色：普通用户没有入口给自己提权，审核员也不会把自己取消导致没人能管。
// - users 表规则里 role:changed = false 不变，普通的 users.update 仍然改不了 role；这里用服务端 $app.save 改。
// - 每次改动记到 role_log，名单页能看到最近的记录。

// ---- 名单 + 最近记录 ----
routerAdd("GET", "/api/openph/moderators", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const roles = require(`${__hooks}/roles.js`)
  if (!lib.isModerator(e.auth)) throw new ForbiddenError("只有审核员可以管理审核员。")
  const mods = $app.findRecordsByFilter("users", 'role = "moderator"', "created", 200, 0)
  const logs = $app.findRecordsByFilter("role_log", "", "-created", 20, 0)
  return e.json(200, {
    moderators: mods.map((u) => roles.userOut(u, e.auth.id)),
    log: logs.map((l) => ({
      action: l.getString("action"),
      actor: l.getString("actor_name"),
      target: l.getString("target_name"),
      created: l.getString("created"),
    })),
  })
})

// ---- 设为 / 取消审核员：{ target: 邮箱或个人主页链接或用户 id, role: "moderator" | "user" } ----
routerAdd("POST", "/api/openph/moderators", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const roles = require(`${__hooks}/roles.js`)
  if (!lib.isModerator(e.auth)) throw new ForbiddenError("只有审核员可以管理审核员。")

  const body = e.requestInfo().body || {}
  const role = String(body.role || "")
  if (role !== "moderator" && role !== "user") throw new BadRequestError("角色只能是 moderator 或 user。")

  const target = roles.findTarget(String(body.target || ""))
  if (target.id === e.auth.id) throw new BadRequestError("不能修改自己的角色。")

  const before = target.getString("role") || "user"
  if (before === role) {
    throw new BadRequestError(role === "moderator" ? "对方已经是审核员了。" : "对方本来就不是审核员。")
  }

  $app.runInTransaction((txApp) => {
    const fresh = txApp.findRecordById("users", target.id)
    fresh.set("role", role)
    txApp.save(fresh)
    const log = new Record(txApp.findCollectionByNameOrId("role_log"))
    log.set("actor", e.auth.id)
    log.set("actor_name", e.auth.getString("name"))
    log.set("target", target.id)
    log.set("target_name", target.getString("name"))
    log.set("action", role === "moderator" ? "add" : "remove")
    txApp.save(log)
  })
  console.log(`role change: ${e.auth.id} set ${target.id} -> ${role}`)

  return e.json(200, roles.userOut($app.findRecordById("users", target.id), e.auth.id))
})
