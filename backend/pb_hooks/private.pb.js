/// <reference path="../pb_data/types.d.ts" />
// 私密资料（private_materials）：只有本人能看，不审核、不进资料库。
// 谁能读写靠集合规则（owner = 本人）；这里管字段、文件校验和空间限额。

// ---------------- 创建 ----------------
onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()

  const lib = require(`${__hooks}/lib.js`)
  const auth = e.auth
  if (!auth || auth.collection().name !== "users") {
    throw new UnauthorizedError("请先登录再保存私密资料。")
  }
  const r = e.record

  const size = lib.checkUpload(r)
  lib.checkTags(r)

  const usage = lib.privateUsage(auth.id)
  if (usage.count >= lib.PRIVATE_MAX_ITEMS) {
    throw new TooManyRequestsError(`私密资料最多 ${lib.PRIVATE_MAX_ITEMS} 条，删掉一些不用的再存吧。`)
  }
  const quota = lib.privateQuotaBytes()
  if (usage.used + size > quota) {
    const left = Math.max(0, quota - usage.used)
    throw new BadRequestError(`私密空间不够了：总共 ${Math.round(quota / 1048576)} MB，还剩 ${(left / 1048576).toFixed(1)} MB。删掉一些不用的文件再存吧。`)
  }
  const today = $app.countRecords("private_materials", $dbx.exp("owner = {:o} AND created >= {:t}", { o: auth.id, t: lib.shanghaiDayStartUTC() }))
  if (today >= lib.PRIVATE_MAX_PER_DAY) {
    throw new TooManyRequestsError(`今天已经存了 ${lib.PRIVATE_MAX_PER_DAY} 条私密资料，明天再来吧。`)
  }

  // 服务端决定的字段
  r.set("owner", auth.id)
  r.set("size", size)
  e.next()
}, "private_materials")

// ---------------- 修改：只能改标题、简介、学科、标签 ----------------
onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()

  const lib = require(`${__hooks}/lib.js`)
  const r = e.record
  const o = r.original()
  const val = (rec, f) => (f === "tags" ? JSON.stringify(lib.readTags(rec)) : String(rec.get(f)))
  const changed = (f) => (f === "file" ? r.getUnsavedFiles("file").length > 0 || val(r, f) !== val(o, f) : val(r, f) !== val(o, f))

  lib.checkTags(r)
  const LOCKED = ["kind", "file", "url", "owner", "size"]
  if (LOCKED.some(changed)) throw new ForbiddenError("类型、文件和链接不能修改，可以删掉重新保存。")
  e.next()
}, "private_materials")

// ---------------- 用量 ----------------
routerAdd("GET", "/api/openph/private/usage", (e) => {
  const auth = e.auth
  if (!auth || auth.collection().name !== "users") throw new UnauthorizedError("请先登录。")
  const lib = require(`${__hooks}/lib.js`)
  const u = lib.privateUsage(auth.id)
  return e.json(200, { used: u.used, count: u.count, quota: lib.privateQuotaBytes(), maxItems: lib.PRIVATE_MAX_ITEMS })
})
