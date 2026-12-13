/// <reference path="../pb_data/types.d.ts" />
// 圣诞树留言板（tree_notes）。开放时间：每年 12 月 1 日到 1 月 1 日（上海时间），其余时间只读。

// ---------------- 留言 ----------------
onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()

  const lib = require(`${__hooks}/lib.js`)
  const auth = e.auth
  if (!auth || auth.collection().name !== "users") throw new UnauthorizedError("请先登录再留言。")
  if (!lib.treeOpen()) throw new ForbiddenError("今年的圣诞树已经收起来了，留言只能看不能写。")

  const r = e.record
  const text = r.getString("text").replace(/\s+/g, " ").trim()
  if (!text) throw new BadRequestError("写点什么再挂上去吧。")
  if ([...text].length > lib.TREE_MAX_LEN) throw new BadRequestError(`一句话最多 ${lib.TREE_MAX_LEN} 个字。`)
  r.set("text", text)

  const today = $app.countRecords("tree_notes", $dbx.exp("author = {:a} AND created >= {:t}", { a: auth.id, t: lib.shanghaiDayStartUTC() }))
  if (today >= lib.TREE_MAX_PER_DAY) {
    throw new TooManyRequestsError(`今天已经挂了 ${lib.TREE_MAX_PER_DAY} 句，明天再来吧。`)
  }

  // 服务端决定的字段。显示名只用昵称，不用邮箱前缀。
  const anon = r.getBool("anonymous")
  r.set("author", auth.id)
  r.set("display_name", anon ? "" : auth.getString("name").trim().slice(0, 40))
  r.set("status", "visible")
  r.set("removed_by", "")
  e.next()
}, "tree_notes")

// ---------------- moderator 撤下 / 恢复 ----------------
onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const r = e.record
  const o = r.original()
  for (const f of ["text", "color", "anonymous", "display_name", "author"]) {
    if (String(r.get(f)) !== String(o.get(f))) throw new ForbiddenError("留言内容不能修改，只能撤下。")
  }
  r.set("removed_by", r.getString("status") === "removed" ? e.auth.id : "")
  e.next()
}, "tree_notes")

// ---------------- 我挂的（author 字段不公开，单独给本人一个 id 列表） ----------------
routerAdd("GET", "/api/openph/tree/mine", (e) => {
  const auth = e.auth
  if (!auth || auth.collection().name !== "users") throw new UnauthorizedError("请先登录。")
  const rows = $app.findRecordsByFilter("tree_notes", "author = {:a}", "-created", 200, 0, { a: auth.id })
  const lib = require(`${__hooks}/lib.js`)
  return e.json(200, { ids: rows.map((x) => x.id), open: lib.treeOpen() })
})

routerAdd("GET", "/api/openph/tree/status", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  return e.json(200, { open: lib.treeOpen() })
})
