/// <reference path="../pb_data/types.d.ts" />
// 网站「账号管理」页（web/admin.html）用的接口，只给超级管理员（users.role = "admin"）。
// 普通的 users 接口看不到别人的邮箱、也不能改 role，所以单独开这几条路由，在服务端检查身份。

// ---- 列出全部账号（含邮箱、上传数）----
routerAdd("GET", "/api/openph/admin/users", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.isAdmin(e.auth)) throw new ForbiddenError("只有超级管理员可以管理账号。")

  const counts = {}
  const rows = arrayOf(new DynamicModel({ author: "", n: 0 }))
  $app.db().newQuery("SELECT author, COUNT(*) AS n FROM materials GROUP BY author").all(rows)
  for (const r of rows) counts[r.author] = r.n

  const recs = $app.findRecordsByFilter("users", "id != ''", "-created", 2000, 0)
  return e.json(200, {
    me: e.auth.id,
    items: recs.map((u) => ({
      id: u.id,
      email: u.getString("email"),
      name: u.getString("name"),
      campus: u.getBool("campus"),
      role: u.getString("role") || "user",
      created: u.getString("created"),
      uploads: counts[u.id] || 0,
    })),
  })
})

// ---- 改身份：user / moderator / admin。不能改自己（防止把最后一个管理员降掉）----
routerAdd("POST", "/api/openph/admin/users/{id}/role", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.isAdmin(e.auth)) throw new ForbiddenError("只有超级管理员可以管理账号。")
  const id = e.request.pathValue("id")
  const role = String((e.requestInfo().body || {}).role || "")
  if (["user", "moderator", "admin"].indexOf(role) < 0) throw new BadRequestError("身份只能是普通用户、审核员或超级管理员。")
  if (id === e.auth.id) throw new BadRequestError("不能修改自己的身份，请让另一位超级管理员来改。")
  let u
  try {
    u = $app.findRecordById("users", id)
  } catch (_) {
    throw new NotFoundError("找不到这个账号。")
  }
  u.set("role", role)
  $app.save(u)
  return e.json(200, { id: u.id, role: u.getString("role") })
})

// ---- 删除账号（他上传的资料、私密资料一起删掉）。不能删自己 ----
routerAdd("DELETE", "/api/openph/admin/users/{id}", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.isAdmin(e.auth)) throw new ForbiddenError("只有超级管理员可以管理账号。")
  const id = e.request.pathValue("id")
  if (id === e.auth.id) throw new BadRequestError("不能删除自己的账号。")
  let u
  try {
    u = $app.findRecordById("users", id)
  } catch (_) {
    throw new NotFoundError("找不到这个账号。")
  }
  $app.delete(u)
  return e.noContent(204)
})
