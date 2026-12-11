/// <reference path="../pb_data/types.d.ts" />

// ---------------- 创建 ----------------
onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next() // 管理后台手动录入，不套规则

  const lib = require(`${__hooks}/lib.js`)
  const { MAX_PER_DAY, MAX_PENDING_NON_CAMPUS } = lib
  const auth = e.auth
  if (!auth || auth.collection().name !== "users") {
    throw new UnauthorizedError("请先登录再上传资料。")
  }
  const r = e.record
  const campus = auth.getBool("campus")
  const kind = r.getString("kind")

  // 1. 类型 / 文件 / 链接
  const files = r.getUnsavedFiles("file")
  const url = r.getString("url").trim()
  if (kind === "link") {
    if (files.length > 0) throw new BadRequestError("链接类资料不能带文件。")
    if (!url) throw new BadRequestError("请填写链接地址。")
    if (!/^https?:\/\/[^\s]+$/i.test(url)) throw new BadRequestError("链接必须以 http:// 或 https:// 开头。")
  } else if (kind === "pdf" || kind === "image" || kind === "html" || kind === "markdown") {
    if (url) throw new BadRequestError("文件类资料不需要填写链接地址。")
    if (files.length !== 1) throw new BadRequestError("请选择 1 个文件。")
    const f = files[0]
    if (f.size > lib.MAX_SIZE[kind]) {
      throw new BadRequestError(`文件太大了：${lib.KIND_NAME[kind]} 最大 ${lib.MAX_SIZE[kind] / 1048576} MB。`)
    }
    const head = lib.head(f, 1024)
    if (kind === "markdown") {
      if (!lib.MARKDOWN_EXT.test(f.originalName || f.name || "")) {
        throw new BadRequestError("Markdown 资料请上传 .md、.markdown 或 .txt 文件。")
      }
      if (!lib.isUtf8Text(head)) {
        throw new BadRequestError("Markdown 文件需要是 UTF-8 编码的纯文本，请检查后重新上传。")
      }
    } else if (lib.sniff(head) !== kind) {
      throw new BadRequestError(`文件内容和所选类型不一致（所选：${lib.KIND_NAME[kind]}），请检查后重新上传。`)
    }
  } else {
    throw new BadRequestError("请选择资料类型。")
  }

  if (kind === "html" && !campus) {
    throw new ForbiddenError("只有校内认证账号可以上传 HTML 资料。")
  }

  lib.checkTags(r)

  // 2. 限额
  const dayStart = lib.shanghaiDayStartUTC()
  const today = $app.countRecords("materials", $dbx.exp("author = {:a} AND created >= {:t}", { a: auth.id, t: dayStart }))
  if (today >= MAX_PER_DAY) {
    throw new TooManyRequestsError(`今天已经上传了 ${MAX_PER_DAY} 条资料，达到每日上限，明天再来吧。`)
  }
  if (!campus) {
    const pending = $app.countRecords("materials", $dbx.exp("author = {:a} AND status = 'pending'", { a: auth.id }))
    if (pending >= MAX_PENDING_NON_CAMPUS) {
      throw new TooManyRequestsError(`你有 ${MAX_PENDING_NON_CAMPUS} 条资料还在审核中，请等审核完再上传新的。`)
    }
  }

  // 3. 服务端决定的字段，客户端传的一律覆盖
  r.set("author", auth.id)
  r.set("status", campus && kind !== "html" ? "approved" : "pending")
  r.set("reject_reason", "")
  r.set("reviewed_by", "")
  r.set("reviewed_at", "")
  r.set("views", 0)

  e.next()
}, "materials")

// ---------------- 修改 ----------------
onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()

  const lib = require(`${__hooks}/lib.js`)
  const { MAX_PER_DAY, MAX_PENDING_NON_CAMPUS } = lib
  const r = e.record
  const o = r.original()
  const val = (rec, f) => (f === "tags" ? JSON.stringify(lib.readTags(rec)) : String(rec.get(f)))
  const changed = (f) => {
    if (f === "file") return r.getUnsavedFiles("file").length > 0 || val(r, f) !== val(o, f)
    return val(r, f) !== val(o, f)
  }
  const statusChanged = changed("status")

  lib.checkTags(r)

  // moderator：可改任何字段；改 status 时自动盖审核章，没改 status 时审核记录保持原样
  if (lib.isModerator(e.auth)) {
    if (statusChanged) {
      r.set("reviewed_by", e.auth.id)
      r.set("reviewed_at", new Date().toISOString().replace("T", " "))
    } else {
      r.set("reviewed_by", o.getString("reviewed_by"))
      r.set("reviewed_at", o.getString("reviewed_at"))
    }
    return e.next()
  }

  // 作者
  if (!e.auth || o.getString("author") !== e.auth.id) {
    throw new ForbiddenError("你没有权限修改这条资料。")
  }
  const LOCKED = ["kind", "file", "url", "author", "reject_reason", "reviewed_by", "reviewed_at", "views"]
  if (LOCKED.some(changed)) throw new ForbiddenError("这些内容不能修改（类型、文件、链接、审核信息等）。")

  const EDITABLE = ["title", "summary", "tags", "curriculum", "subject"]
  const edited = EDITABLE.filter(changed)

  if (statusChanged) {
    if (r.getString("status") !== "removed") {
      throw new ForbiddenError("你只能删除自己的资料，不能自己更改审核状态。")
    }
    if (edited.length) throw new BadRequestError("删除资料时不能同时修改其他内容。")
    return e.next()
  }
  if (edited.length && o.getString("status") !== "pending") {
    throw new ForbiddenError("只有审核中的资料可以修改。")
  }
  e.next()
}, "materials")

// ---------------- 浏览数 ----------------
routerAdd("POST", "/api/openph/materials/{id}/view", (e) => {
  const id = e.request.pathValue("id")
  let rec
  try {
    rec = $app.findRecordById("materials", id)
  } catch (_) {
    throw new NotFoundError("资料不存在。")
  }
  if (rec.getString("status") !== "approved") throw new NotFoundError("资料不存在。")
  $app.db().newQuery("UPDATE materials SET views = COALESCE(views, 0) + 1 WHERE id = {:id}").bind({ id: id }).execute()
  const views = $app.findRecordById("materials", id).getInt("views")
  return e.json(200, { views: views })
})
