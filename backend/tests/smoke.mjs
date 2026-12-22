// 冒烟测试：用 PocketBase JS SDK 走一遍注册 / 权限 / 上传 / 审核 / 限额。
// 由 tests/run.sh 启动（需要 PB_URL、MAILPIT_URL、SU_EMAIL、SU_PASS）。
import PocketBase, { ClientResponseError } from "pocketbase"

const PB_URL = process.env.PB_URL
const MAILPIT_URL = process.env.MAILPIT_URL
const SU_EMAIL = process.env.SU_EMAIL
const SU_PASS = process.env.SU_PASS

// ---------- 小工具 ----------
const results = []
let currentSection = ""
async function test(name, fn) {
  try {
    await fn()
    results.push({ name, ok: true })
    console.log(`  ok   ${name}`)
  } catch (err) {
    results.push({ name, ok: false, err })
    console.log(`  FAIL ${name}\n       ${String(err && err.message || err).split("\n").join("\n       ")}`)
  }
}
function section(s) { currentSection = s; console.log(`\n# ${s}`) }
function assert(cond, msg) { if (!cond) throw new Error(msg || "assertion failed") }
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || "不相等"}：期望 ${JSON.stringify(b)}，实际 ${JSON.stringify(a)}`) }

// 期望请求失败；可指定 HTTP 状态码（单个或数组）
async function fails(promise, status) {
  try {
    await promise
  } catch (err) {
    if (!(err instanceof ClientResponseError)) throw err
    if (status !== undefined) {
      const want = Array.isArray(status) ? status : [status]
      if (!want.includes(err.status)) throw new Error(`期望状态码 ${want.join("/")}，实际 ${err.status}：${err.message}`)
    }
    return err
  }
  throw new Error("本应失败，但成功了")
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const newClient = () => { const pb = new PocketBase(PB_URL); pb.autoCancellation(false); return pb }

async function mailCount(email) {
  const r = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent("to:" + email)}`)
  const j = await r.json()
  return j.messages_count ?? (j.messages || []).length
}
async function latestCode(email, before) {
  for (let i = 0; i < 40; i++) {
    const r = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent("to:" + email)}`)
    const j = await r.json()
    if ((j.messages || []).length > before) {
      const id = j.messages[0].ID
      const m = await (await fetch(`${MAILPIT_URL}/api/v1/message/${id}`)).json()
      const mt = /(?<!\d)(\d{6})(?!\d)/.exec(m.Text || m.HTML || "")
      if (mt) return mt[1]
    }
    await sleep(150)
  }
  throw new Error(`没有收到 ${email} 的验证码邮件`)
}
// 请求验证码并返回 { otpId, code }
async function requestCode(pb, email) {
  const before = await mailCount(email)
  const { otpId } = await pb.collection("users").requestOTP(email)
  assert(otpId, "没有返回 otpId")
  return { otpId, code: await latestCode(email, before) }
}
async function login(email) {
  const pb = newClient()
  const { otpId, code } = await requestCode(pb, email)
  const auth = await pb.collection("users").authWithOTP(otpId, code)
  return { pb, user: auth.record }
}

// ---------- 样例文件 ----------
const PDF = () => new Blob(["%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"], { type: "application/pdf" })
const PNG_BYTES = Uint8Array.from(Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"))
const PNG = () => new Blob([PNG_BYTES], { type: "image/png" })
const HTML = () => new Blob(["<!doctype html><html><head><title>t</title></head><body>hi</body></html>"], { type: "text/html" })
const TEXT = () => new Blob(["just some plain text, nothing html-like here"], { type: "text/plain" })
const MD = () => new Blob(["# 第四章\n\n- **需求** 和 <b>供给</b>\n"], { type: "text/markdown" })
const GBK = () => new Blob([Uint8Array.from([0x23, 0x20, 0xc4, 0xe3, 0xba, 0xc3, 0x0a])], { type: "text/markdown" })

function form(fields, file) {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) f.append(k, typeof v === "string" ? v : JSON.stringify(v))
  if (file) f.append("file", file.blob, file.name)
  return f
}
const base = { title: "测试资料", curriculum: "IB", subject: "Chemistry" }
const pdfForm = (extra = {}) => form({ ...base, kind: "pdf", ...extra }, { blob: PDF(), name: "a.pdf" })
const imgForm = (extra = {}) => form({ ...base, kind: "image", ...extra }, { blob: PNG(), name: "a.png" })
const htmlForm = (extra = {}) => form({ ...base, kind: "html", ...extra }, { blob: HTML(), name: "a.html" })
const linkForm = (extra = {}) => form({ ...base, kind: "link", url: "https://example.com/x", ...extra })
const M = (pb) => pb.collection("materials")

// ---------- 开始 ----------
const admin = newClient()
await admin.collection("_superusers").authWithPassword(SU_EMAIL, SU_PASS)

const stamp = Date.now().toString(36)
const mail = (n) => `${n}-${stamp}@gmail.test`
const campusMail = (n) => `${n}-${stamp}@campus.test`

let alice, bob, carol, mod
const state = {}

section("注册与登录（邮箱验证码）")
await test("新邮箱请求验证码 -> 从 Mailpit 读到 6 位码 -> 登录成功", async () => {
  alice = await login(mail("alice"))
  assert(alice.pb.authStore.isValid, "登录后 authStore 应有效")
  eq(alice.user.email, mail("alice"))
})
await test("新用户默认值：role=user、campus=false、邮箱不公开", async () => {
  const u = await admin.collection("users").getOne(alice.user.id)
  eq(u.role, "user"); eq(u.campus, false); eq(u.emailVisibility, false)
})
await test("再次登录（已存在的邮箱）同样成功", async () => {
  const again = await login(mail("alice"))
  eq(again.user.id, alice.user.id)
})
await test("错误的验证码登录失败", async () => {
  const pb = newClient()
  const { otpId, code } = await requestCode(pb, mail("wrongcode"))
  const bad = code === "000000" ? "111111" : "000000"
  await fails(pb.collection("users").authWithOTP(otpId, bad), 400)
  assert(!pb.authStore.isValid)
})
await test("同一邮箱 10 分钟内第 4 次请求验证码被拒（429）", async () => {
  const pb = newClient(); const e = mail("ratelimit")
  for (let i = 0; i < 3; i++) await pb.collection("users").requestOTP(e)
  const err = await fails(pb.collection("users").requestOTP(e), 429)
  assert(/频繁|稍后|分钟/.test(err.message), "应有中文提示：" + err.message)
})
await test("验证码计数表 otp_log 对外不可读（未登录、普通用户都不行）", async () => {
  await fails(newClient().collection("otp_log").getList(1, 1), [403, 404])
  const { pb } = await login(mail("otplog"))
  await fails(pb.collection("otp_log").getList(1, 1), [403, 404])
})
await test("邮箱格式不对被拒", async () => {
  await fails(newClient().collection("users").requestOTP("not-an-email"), 400)
})
await test("不能绕过验证码直接创建用户", async () => {
  await fails(newClient().collection("users").create({ email: mail("direct"), password: "12345678", passwordConfirm: "12345678", role: "moderator" }), [400, 403])
})

section("个人资料")
await test("设置昵称、简介、年级、头像成功", async () => {
  const f = new FormData()
  f.append("name", "小爱"); f.append("bio", "我是 Alice"); f.append("grade", "G11")
  f.append("avatar", PNG(), "me.png")
  const u = await alice.pb.collection("users").update(alice.user.id, f)
  eq(u.name, "小爱"); eq(u.bio, "我是 Alice"); eq(u.grade, "G11"); assert(u.avatar, "头像应已保存")
})
await test("头像缩略图 100x100 可访问", async () => {
  const u = await alice.pb.collection("users").getOne(alice.user.id)
  const url = alice.pb.files.getURL(u, u.avatar, { thumb: "100x100" })
  const r = await fetch(url)
  eq(r.status, 200)
})
await test("昵称超过 24 字被拒；简介超过 200 字被拒", async () => {
  await fails(alice.pb.collection("users").update(alice.user.id, { name: "x".repeat(25) }), 400)
  await fails(alice.pb.collection("users").update(alice.user.id, { bio: "x".repeat(201) }), 400)
})
await test("头像不能是 SVG / 超过 1MB", async () => {
  const f1 = new FormData(); f1.append("avatar", new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: "image/svg+xml" }), "a.svg")
  await fails(alice.pb.collection("users").update(alice.user.id, f1), 400)
  const big = new Uint8Array(1048576 + 100); big.set(PNG_BYTES)
  const f2 = new FormData(); f2.append("avatar", new Blob([big], { type: "image/png" }), "big.png")
  await fails(alice.pb.collection("users").update(alice.user.id, f2), 400)
})
await test("不能改自己的 campus / role", async () => {
  await fails(alice.pb.collection("users").update(alice.user.id, { campus: true }), [400, 403, 404])
  await fails(alice.pb.collection("users").update(alice.user.id, { role: "moderator" }), [400, 403, 404])
  const u = await admin.collection("users").getOne(alice.user.id)
  eq(u.campus, false); eq(u.role, "user")
})
await test("不能改自己的邮箱 / 公开邮箱设置", async () => {
  await fails(alice.pb.collection("users").update(alice.user.id, { email: mail("evil") }), [400, 403, 404])
  await fails(alice.pb.collection("users").update(alice.user.id, { emailVisibility: true }), [400, 403, 404])
})
await test("不能改别人的资料", async () => {
  bob = await login(mail("bob"))
  await fails(alice.pb.collection("users").update(bob.user.id, { name: "hacked" }), [403, 404])
  const u = await admin.collection("users").getOne(bob.user.id)
  assert(u.name !== "hacked")
})
await test("任何人可按 id 查看用户，但看不到邮箱；没有公开列表", async () => {
  const anon = newClient()
  const u = await anon.collection("users").getOne(alice.user.id)
  eq(u.name, "小爱")
  assert(!u.email, "邮箱不应公开")
  await fails(anon.collection("users").getList(1, 10), [400, 403])
  await fails(alice.pb.collection("users").getList(1, 10), [400, 403])
})

section("校内认证")
await test("校内邮箱注册后 campus=true（大小写不敏感）", async () => {
  carol = await login(campusMail("carol"))
  eq((await admin.collection("users").getOne(carol.user.id)).campus, true)
  const upper = await login(`Upper-${stamp}@CAMPUS.TEST`)
  eq((await admin.collection("users").getOne(upper.user.id)).campus, true)
  const other = await login(`o-${stamp}@other.edu`)
  eq((await admin.collection("users").getOne(other.user.id)).campus, true)
})
await test("普通邮箱 campus=false；子域名（x.campus.test）不算校内", async () => {
  eq((await admin.collection("users").getOne(alice.user.id)).campus, false)
  const sub = await login(`sub-${stamp}@x.campus.test`)
  eq((await admin.collection("users").getOne(sub.user.id)).campus, false)
  const look = await login(`look-${stamp}@campus.test.evil.com`)
  eq((await admin.collection("users").getOne(look.user.id)).campus, false)
})
await test("每次保存都重算 campus（管理员手改成 true 会被改回去）", async () => {
  const u = await admin.collection("users").update(alice.user.id, { campus: true })
  eq(u.campus, false)
})

section("上传：普通账号")
await test("普通账号传 PDF -> pending，author 是自己", async () => {
  const m = await M(alice.pb).create(pdfForm())
  eq(m.status, "pending"); eq(m.author, alice.user.id); eq(m.views, 0)
  state.alicePdf = m
})
await test("普通账号传图片 / 链接 -> pending", async () => {
  eq((await M(alice.pb).create(imgForm())).status, "pending")
  state.aliceLink = await M(alice.pb).create(linkForm())
  eq(state.aliceLink.status, "pending")
})
await test("普通账号传 HTML 被拒（403，中文提示）", async () => {
  const err = await fails(M(alice.pb).create(htmlForm()), 403)
  assert(/校内/.test(err.message), err.message)
})
await test("未登录不能上传", async () => {
  await fails(M(newClient()).create(linkForm()), [400, 401, 403])
})
await test("非校内账号同时 pending 最多 5 条", async () => {
  const h = await login(mail("harry"))
  for (let i = 0; i < 5; i++) await M(h.pb).create(linkForm({ title: `p${i}` }))
  const err = await fails(M(h.pb).create(linkForm()), 429)
  assert(/审核/.test(err.message), err.message)
})

section("上传：校内账号")
await test("校内账号传 PDF / 链接 -> approved", async () => {
  state.carolPdf = await M(carol.pb).create(pdfForm())
  eq(state.carolPdf.status, "approved")
  state.carolLink = await M(carol.pb).create(linkForm())
  eq(state.carolLink.status, "approved")
})
await test("校内账号传 HTML -> pending", async () => {
  state.carolHtml = await M(carol.pb).create(htmlForm())
  eq(state.carolHtml.status, "pending")
})

section("上传校验")
await test("kind=pdf 但文件是 PNG 被拒（MIME 不符）", async () => {
  await fails(M(alice.pb).create(form({ ...base, kind: "pdf" }, { blob: PNG(), name: "fake.pdf" })), 400)
})
await test("kind=image 但文件是 PDF 被拒；kind=html 但文件不是 HTML 被拒", async () => {
  await fails(M(alice.pb).create(form({ ...base, kind: "image" }, { blob: PDF(), name: "a.png" })), 400)
  await fails(M(carol.pb).create(form({ ...base, kind: "html" }, { blob: TEXT(), name: "a.html" })), 400)
})
await test("kind=link 却带文件被拒；kind=pdf 带 url 被拒；缺文件被拒；缺链接被拒", async () => {
  await fails(M(alice.pb).create(form({ ...base, kind: "link", url: "https://example.com" }, { blob: PDF(), name: "a.pdf" })), 400)
  await fails(M(alice.pb).create(form({ ...base, kind: "pdf", url: "https://example.com" }, { blob: PDF(), name: "a.pdf" })), 400)
  await fails(M(alice.pb).create(form({ ...base, kind: "pdf" })), 400)
  await fails(M(alice.pb).create(form({ ...base, kind: "link" })), 400)
})
await test("Markdown：.md/.txt 可传（校内 -> approved）；扩展名不对、PDF 冒充、非 UTF-8 被拒", async () => {
  const md = await M(carol.pb).create(form({ ...base, kind: "markdown" }, { blob: MD(), name: "notes.md" }))
  eq(md.status, "approved")
  await fails(M(carol.pb).create(form({ ...base, kind: "markdown" }, { blob: MD(), name: "notes.html" })), 400)
  await fails(M(carol.pb).create(form({ ...base, kind: "markdown" }, { blob: PDF(), name: "a.md" })), 400)
  await fails(M(carol.pb).create(form({ ...base, kind: "markdown" }, { blob: GBK(), name: "a.md" })), 400)
  await fails(M(carol.pb).create(form({ ...base, kind: "markdown", url: "https://example.com" }, { blob: MD(), name: "a.md" })), 400)
})
await test("链接必须是 http/https（javascript: 被拒）", async () => {
  await fails(M(alice.pb).create(linkForm({ url: "javascript:alert(1)" })), 400)
})
await test("标签：最多 6 个、每个 ≤20 字、必须是字符串数组", async () => {
  await fails(M(alice.pb).create(linkForm({ tags: ["1", "2", "3", "4", "5", "6", "7"] })), 400)
  await fails(M(alice.pb).create(linkForm({ tags: ["x".repeat(21)] })), 400)
  await fails(M(alice.pb).create(linkForm({ tags: [1, 2] })), 400)
  await fails(M(alice.pb).create(linkForm({ tags: "abc" })), 400)
  const ok = await M(carol.pb).create(linkForm({ tags: ["a", "b", "c", "d", "e", "f"] }))
  eq(ok.tags.length, 6)
})
await test("文件大小上限：图片 >5MB 被拒", async () => {
  const big = new Uint8Array(5 * 1048576 + 10); big.set(PNG_BYTES)
  await fails(M(alice.pb).create(form({ ...base, kind: "image" }, { blob: new Blob([big], { type: "image/png" }), name: "big.png" })), 400)
})
await test("标题必填、≤80 字", async () => {
  await fails(M(alice.pb).create(linkForm({ title: "" })), 400)
  await fails(M(alice.pb).create(linkForm({ title: "x".repeat(81) })), 400)
})

section("客户端伪造字段无效")
await test("自己传 status=approved、author=别人、views、reviewed_* 都被忽略", async () => {
  const m = await M(alice.pb).create(linkForm({
    status: "approved", author: carol.user.id, views: "999",
    reviewed_by: carol.user.id, reviewed_at: "2020-01-01 00:00:00.000Z", reject_reason: "x",
  }))
  eq(m.status, "pending"); eq(m.author, alice.user.id); eq(m.views, 0)
  eq(m.reviewed_by, ""); eq(m.reviewed_at, ""); eq(m.reject_reason, "")
})

section("可见性")
await test("未登录只能看到 approved", async () => {
  const anon = newClient()
  const list = await M(anon).getFullList()
  assert(list.length > 0)
  assert(list.every((m) => m.status === "approved"), "列表里混进了非 approved")
  assert(list.some((m) => m.id === state.carolPdf.id))
  await fails(M(anon).getOne(state.alicePdf.id), 404)
  await fails(M(anon).getOne(state.carolHtml.id), 404)
})
await test("作者能看到自己的 pending", async () => {
  eq((await M(alice.pb).getOne(state.alicePdf.id)).id, state.alicePdf.id)
  const list = await M(alice.pb).getFullList({ filter: `author = "${alice.user.id}"` })
  assert(list.some((m) => m.id === state.alicePdf.id))
})
await test("别的用户看不到别人的 pending", async () => {
  await fails(M(bob.pb).getOne(state.alicePdf.id), 404)
  const list = await M(bob.pb).getFullList()
  assert(list.every((m) => m.status === "approved"))
  assert(!list.some((m) => m.id === state.alicePdf.id))
})
await test("列表可以展开作者（公开资料 + 作者昵称）", async () => {
  const list = await M(newClient()).getList(1, 5, { expand: "author", filter: `id = "${state.carolPdf.id}"` })
  eq(list.items[0].expand.author.id, carol.user.id)
  assert(!list.items[0].expand.author.email, "展开的作者也不能带邮箱")
})

section("作者修改 / 删除")
await test("作者能在 pending 时改标题 / 简介 / 标签", async () => {
  const m = await M(alice.pb).update(state.alicePdf.id, { title: "新标题", summary: "简介", tags: ["a"] })
  eq(m.title, "新标题"); eq(m.tags[0], "a")
})
await test("作者不能改 kind / url / views / reviewed_by / author", async () => {
  await fails(M(alice.pb).update(state.aliceLink.id, { url: "https://evil.example" }), [400, 403, 404])
  await fails(M(alice.pb).update(state.aliceLink.id, { kind: "pdf" }), [400, 403, 404])
  await fails(M(alice.pb).update(state.aliceLink.id, { views: 500 }), [400, 403, 404])
  await fails(M(alice.pb).update(state.aliceLink.id, { reviewed_by: alice.user.id }), [400, 403, 404])
  await fails(M(alice.pb).update(state.aliceLink.id, { author: bob.user.id }), [400, 403, 404])
})
await test("作者把 pending 改成 approved 失败（也不能改成 rejected）", async () => {
  await fails(M(alice.pb).update(state.alicePdf.id, { status: "approved" }), [400, 403, 404])
  await fails(M(alice.pb).update(state.alicePdf.id, { status: "rejected" }), [400, 403, 404])
  eq((await admin.collection("materials").getOne(state.alicePdf.id)).status, "pending")
})
await test("别人不能改我的资料", async () => {
  await fails(M(bob.pb).update(state.alicePdf.id, { title: "x" }), [403, 404])
  await fails(M(bob.pb).update(state.carolPdf.id, { status: "removed" }), [403, 404])
})
await test("作者不能直接 DELETE（真删只有 superuser）", async () => {
  await fails(M(alice.pb).delete(state.aliceLink.id), [403, 404])
})
await test("作者把自己的资料改成 removed 成功（pending 和 approved 都行）", async () => {
  eq((await M(alice.pb).update(state.aliceLink.id, { status: "removed" })).status, "removed")
  eq((await M(carol.pb).update(state.carolLink.id, { status: "removed" })).status, "removed")
  await fails(M(newClient()).getOne(state.carolLink.id), 404) // 公开不可见
})
await test("approved 的资料作者不能再改标题", async () => {
  await fails(M(carol.pb).update(state.carolPdf.id, { title: "改标题" }), [400, 403, 404])
})
await test("removed 的资料不能被作者「复活」", async () => {
  await fails(M(carol.pb).update(state.carolLink.id, { status: "approved" }), [400, 403, 404])
  await fails(M(carol.pb).update(state.carolLink.id, { status: "pending" }), [400, 403, 404])
})

section("审核（moderator）")
await test("superuser 把用户提升为 moderator", async () => {
  mod = await login(mail("mod"))
  await admin.collection("users").update(mod.user.id, { role: "moderator" })
  eq((await mod.pb.collection("users").getOne(mod.user.id)).role, "moderator")
})
await test("moderator 能看到别人的 pending", async () => {
  const m = await M(mod.pb).getOne(state.alicePdf.id)
  eq(m.status, "pending")
  const pend = await M(mod.pb).getFullList({ filter: 'status = "pending"' })
  assert(pend.some((x) => x.id === state.alicePdf.id))
})
await test("moderator 审核通过 -> reviewed_by / reviewed_at 自动写入，资料公开可见", async () => {
  const m = await M(mod.pb).update(state.alicePdf.id, { status: "approved" })
  eq(m.status, "approved"); eq(m.reviewed_by, mod.user.id)
  assert(m.reviewed_at && !m.reviewed_at.startsWith("0001"), "reviewed_at 应有值：" + m.reviewed_at)
  eq((await M(newClient()).getOne(state.alicePdf.id)).id, state.alicePdf.id)
})
await test("moderator 审核时不能伪造 reviewed_by（只改别的字段时保持原样）", async () => {
  const m = await M(mod.pb).update(state.alicePdf.id, { summary: "mod 改的", reviewed_by: bob.user.id })
  eq(m.reviewed_by, mod.user.id)
})
await test("moderator 驳回并写原因；作者能看到原因", async () => {
  const m = await M(mod.pb).update(state.carolHtml.id, { status: "rejected", reject_reason: "内容不合适" })
  eq(m.status, "rejected")
  const mine = await M(carol.pb).getOne(state.carolHtml.id)
  eq(mine.reject_reason, "内容不合适")
  await fails(M(newClient()).getOne(state.carolHtml.id), 404)
})
await test("普通用户改不了 reject_reason / 审核信息", async () => {
  await fails(M(bob.pb).update(state.alicePdf.id, { status: "removed" }), [403, 404])
})
await test("moderator 不能真删除（只有 superuser）", async () => {
  await fails(M(mod.pb).delete(state.alicePdf.id), [403, 404])
})
await test("moderator 能下架别人已上架的资料，也能恢复（资料页「下架」按钮）", async () => {
  const m = await M(carol.pb).create(linkForm({ title: "待下架" }))
  eq(m.status, "approved", "校内用户直接上架")
  const down = await M(mod.pb).update(m.id, { status: "removed" })
  eq(down.status, "removed")
  eq(down.reviewed_by, mod.user.id)
  await fails(M(newClient()).getOne(m.id), 404)
  const back = await M(mod.pb).update(m.id, { status: "approved" })
  eq(back.status, "approved")
  eq((await M(newClient()).getOne(m.id)).id, m.id)
})
await test("普通用户不能下架别人的资料", async () => {
  const m = await M(carol.pb).create(linkForm({ title: "别人的" }))
  await fails(M(bob.pb).update(m.id, { status: "removed" }), [403, 404])
})

section("在网站上设置审核员")
const modsGet = (pb) => pb.send("/api/openph/moderators", {})
const modsSet = (pb, target, role) => pb.send("/api/openph/moderators", { method: "POST", body: { target, role } })
await test("未登录 / 普通用户不能看名单、不能设审核员（403）", async () => {
  await fails(modsGet(newClient()), 403)
  await fails(modsGet(bob.pb), 403)
  await fails(modsSet(bob.pb, mail("alice"), "moderator"), 403)
  await fails(modsSet(bob.pb, bob.user.id, "moderator"), 403)
  eq((await admin.collection("users").getOne(bob.user.id)).role, "user")
})
await test("普通用户仍然不能通过 users.update 改自己的 role", async () => {
  await fails(bob.pb.collection("users").update(bob.user.id, { role: "moderator" }), [400, 403, 404])
})
await test("审核员看名单：有自己，邮箱打码", async () => {
  const r = await modsGet(mod.pb)
  const me = r.moderators.find((u) => u.id === mod.user.id)
  assert(me && me.me, "名单里应有自己")
  assert(me.email.includes("***") && !me.email.includes(mail("mod")), "邮箱应打码：" + me.email)
})
await test("审核员用邮箱把别人设为审核员；对方立刻有审核权限；记录写入", async () => {
  const u = await modsSet(mod.pb, mail("alice").toUpperCase(), "moderator")
  eq(u.id, alice.user.id); eq(u.role, "moderator")
  eq((await admin.collection("users").getOne(alice.user.id)).role, "moderator")
  await modsGet(alice.pb)
  const r = await modsGet(mod.pb)
  eq(r.log[0].action, "add")
})
await test("也可以用个人主页链接；重复设置给出提示（400）", async () => {
  await fails(modsSet(mod.pb, `https://openph.cn/me.html?u=${alice.user.id}`, "moderator"), 400)
})
await test("不能修改自己的角色（400）", async () => {
  await fails(modsSet(mod.pb, mod.user.id, "user"), 400)
  await fails(modsSet(mod.pb, mail("mod"), "user"), 400)
  eq((await admin.collection("users").getOne(mod.user.id)).role, "moderator")
})
await test("找不到的邮箱 / id 返回 404；角色值不对返回 400", async () => {
  await fails(modsSet(mod.pb, mail("nobody"), "moderator"), 404)
  await fails(modsSet(mod.pb, "abcdefghijklmno", "moderator"), 404)
  await fails(modsSet(mod.pb, bob.user.id, "admin"), 400)
  await fails(modsSet(mod.pb, "", "moderator"), 400)
})
await test("审核员取消别人的审核员；对方立刻失去权限", async () => {
  const u = await modsSet(mod.pb, `me.html?u=${alice.user.id}`, "user")
  eq(u.role, "user")
  await fails(modsGet(alice.pb), 403)
  eq((await modsGet(mod.pb)).log[0].action, "remove")
})
await test("role_log 对外不可读", async () => {
  await fails(newClient().collection("role_log").getList(1, 1), [403, 404])
  await fails(mod.pb.collection("role_log").getList(1, 1), [403, 404])
})

section("浏览数")
await test("approved 资料 +1（不需要登录）", async () => {
  const id = state.carolPdf.id
  for (let i = 1; i <= 2; i++) {
    const r = await fetch(`${PB_URL}/api/openph/materials/${id}/view`, { method: "POST" })
    eq(r.status, 200); eq((await r.json()).views, i)
  }
  eq((await admin.collection("materials").getOne(id)).views, 2)
})
await test("pending 资料不加浏览数（404）", async () => {
  const p = await M(alice.pb).create(linkForm({ title: "待审" }))
  const r = await fetch(`${PB_URL}/api/openph/materials/${p.id}/view`, { method: "POST" })
  eq(r.status, 404)
  eq((await admin.collection("materials").getOne(p.id)).views, 0)
  const r2 = await fetch(`${PB_URL}/api/openph/materials/nonexistent000/view`, { method: "POST" })
  eq(r2.status, 404)
})

section("每日限额")
await test("每天最多 10 条，第 11 条被拒（429，中文提示）", async () => {
  const f = await login(campusMail("frank"))
  for (let i = 0; i < 10; i++) await M(f.pb).create(linkForm({ title: `d${i}` }))
  const err = await fails(M(f.pb).create(linkForm({ title: "第11条" })), 429)
  assert(/每日|上限|今天/.test(err.message), err.message)
  // removed 的也算已创建
  const mine = await M(f.pb).getFullList({ filter: `author = "${f.user.id}"` })
  await M(f.pb).update(mine[0].id, { status: "removed" })
  await fails(M(f.pb).create(linkForm()), 429)
})

section("私密资料")
const P = (pb) => pb.collection("private_materials")
const pbase = { title: "我的私密笔记", subject: "Chemistry" }
const pPdf = (extra = {}, blob = PDF()) => form({ ...pbase, kind: "pdf", ...extra }, { blob, name: "p.pdf" })
const pMd = (extra = {}) => form({ ...pbase, kind: "markdown", ...extra }, { blob: MD(), name: "p.md" })
const pLink = (extra = {}) => form({ ...pbase, kind: "link", url: "https://example.com/p", ...extra })
await test("普通账号也能存私密资料，owner 强制为本人，size 由服务端记录", async () => {
  const r = await P(alice.pb).create(pPdf({ owner: bob.user.id, size: 999999999 }))
  eq(r.owner, alice.user.id)
  eq(r.size, (await PDF().arrayBuffer()).byteLength)
  state.priv = r
})
await test("私密 Markdown / 链接可以存；类型和内容不符照样拒绝", async () => {
  await P(alice.pb).create(pMd())
  await P(alice.pb).create(pLink())
  await fails(P(alice.pb).create(form({ ...pbase, kind: "pdf" }, { blob: PNG(), name: "x.pdf" })), 400)
  await fails(P(alice.pb).create(form({ ...pbase, kind: "markdown" }, { blob: GBK(), name: "x.md" })), 400)
})
await test("别人、未登录、moderator 都看不到私密资料", async () => {
  await fails(P(bob.pb).getOne(state.priv.id), 404)
  await fails(P(newClient()).getOne(state.priv.id), [403, 404])
  await fails(P(mod.pb).getOne(state.priv.id), 404)
  eq((await P(bob.pb).getList(1, 50)).totalItems, 0)
  eq((await P(mod.pb).getList(1, 50)).totalItems, 0)
  eq((await P(newClient()).getList(1, 50)).totalItems, 0)
  // 也不会混进公开资料
  eq((await M(mod.pb).getList(1, 200, { filter: `title = "我的私密笔记"` })).totalItems, 0)
})
await test("本人换个会话（另一台设备）也能列出和打开", async () => {
  const again = await login(mail("alice"))
  const list = await P(again.pb).getFullList()
  assert(list.length >= 3, `只列出 ${list.length} 条`)
  eq((await P(again.pb).getOne(state.priv.id)).title, "我的私密笔记")
})
await test("文件是 protected：没 token 打不开，本人 token 能打开，别人的 token 打不开", async () => {
  const url = alice.pb.files.getURL(state.priv, state.priv.file)
  const bare = await fetch(url)
  assert(bare.status === 403 || bare.status === 404, `无 token 状态码 ${bare.status}`)
  const tok = await alice.pb.files.getToken()
  const ok = await fetch(`${url}?token=${tok}`)
  eq(ok.status, 200)
  assert((await ok.text()).startsWith("%PDF-"), "内容不对")
  const btok = await bob.pb.files.getToken()
  const other = await fetch(`${url}?token=${btok}`)
  assert(other.status === 403 || other.status === 404, `别人 token 状态码 ${other.status}`)
})
await test("本人可以改标题和标签，不能改类型/文件/owner；别人不能改也不能删", async () => {
  const u = await P(alice.pb).update(state.priv.id, { title: "改个名", tags: JSON.stringify(["期末"]) })
  eq(u.title, "改个名")
  await fails(P(alice.pb).update(state.priv.id, { kind: "link" }), 403)
  await fails(P(alice.pb).update(state.priv.id, { owner: bob.user.id }), 403)
  await fails(P(bob.pb).update(state.priv.id, { title: "x" }), 404)
  await fails(P(bob.pb).delete(state.priv.id), 404)
})
await test("用量接口：要登录，返回已用空间和条数", async () => {
  const r0 = await fetch(`${PB_URL}/api/openph/private/usage`)
  eq(r0.status, 401)
  const r = await fetch(`${PB_URL}/api/openph/private/usage`, { headers: { Authorization: alice.pb.authStore.token } })
  const j = await r.json()
  eq(j.count, 3)
  eq(j.quota, 1024 * 1024)
  assert(j.used > 0, "used 应该大于 0")
})
await test("本人删除后真的没了，空间释放", async () => {
  await P(alice.pb).delete(state.priv.id)
  await fails(P(alice.pb).getOne(state.priv.id), 404)
  await fails(admin.collection("private_materials").getOne(state.priv.id), 404)
})
await test("超出私密空间被拒（测试环境限额 1 MB）", async () => {
  const h = await login(mail("hana"))
  const big = () => new Blob(["%PDF-1.4\n" + "x".repeat(600 * 1024)], { type: "application/pdf" })
  await P(h.pb).create(pPdf({}, big()))
  const err = await fails(P(h.pb).create(pPdf({}, big())), 400)
  assert(/空间/.test(err.message), err.message)
  // 私密资料不占公开上传的每日额度
  await M(h.pb).create(linkForm({ title: "hana 公开" }))
})

section("圣诞树留言板")
const T = (pb) => pb.collection("tree_notes")
await test("未登录不能留言", async () => {
  await fails(T(newClient()).create({ text: "hi", color: "red" }), [400, 401, 403])
})
await test("登录后留言直接上树，服务端写显示名，不返回 author", async () => {
  await alice.pb.collection("users").update(alice.user.id, { name: "Alice" })
  const n = await T(alice.pb).create({ text: "  圣诞快乐\n大家  ", color: "gold", status: "removed", author: bob.user.id, display_name: "冒充" })
  eq(n.text, "圣诞快乐 大家")
  eq(n.status, "visible")
  eq(n.display_name, "Alice")
  assert(!("author" in n), "不应该返回 author")
  state.note = n
  const pub = await T(newClient()).getOne(n.id)
  assert(!("author" in pub) && !("removed_by" in pub), "公开读取不应该有 author / removed_by")
})
await test("匿名留言不显示名字，也不能按 author 反查", async () => {
  const n = await T(alice.pb).create({ text: "匿名的祝福", color: "blue", anonymous: true })
  eq(n.display_name, "")
  state.anonNote = n
  let total = 0
  try {
    total = (await T(newClient()).getList(1, 50, { filter: `author = "${alice.user.id}"` })).totalItems
  } catch (err) {
    if (!(err instanceof ClientResponseError)) throw err
  }
  eq(total, 0, "按 author 过滤不应该查到")
})
await test("内容校验：空的、超过 80 字、颜色不对都拒绝", async () => {
  await fails(T(bob.pb).create({ text: "   ", color: "red" }), 400)
  await fails(T(bob.pb).create({ text: "字".repeat(81), color: "red" }), 400)
  await fails(T(bob.pb).create({ text: "ok", color: "purple" }), 400)
})
await test("每天最多 3 条", async () => {
  const k = await login(mail("kim"))
  for (let i = 0; i < 3; i++) await T(k.pb).create({ text: `第${i + 1}句`, color: "red" })
  const err = await fails(T(k.pb).create({ text: "第4句", color: "red" }), 429)
  assert(/明天/.test(err.message), err.message)
})
await test("/tree/mine 只返回本人的留言 id", async () => {
  const r = await fetch(`${PB_URL}/api/openph/tree/mine`, { headers: { Authorization: alice.pb.authStore.token } })
  const j = await r.json()
  assert(j.ids.includes(state.note.id) && j.ids.includes(state.anonNote.id), "缺少自己的留言")
  const rb = await (await fetch(`${PB_URL}/api/openph/tree/mine`, { headers: { Authorization: bob.pb.authStore.token } })).json()
  assert(!rb.ids.includes(state.note.id), "bob 不该看到 alice 的")
  eq((await fetch(`${PB_URL}/api/openph/tree/mine`)).status, 401)
  eq((await (await fetch(`${PB_URL}/api/openph/tree/status`)).json()).open, true)
})
await test("别人不能删、不能改；作者可以删自己的", async () => {
  await fails(T(bob.pb).delete(state.anonNote.id), 404)
  await fails(T(bob.pb).update(state.anonNote.id, { status: "removed" }), [403, 404])
  await T(alice.pb).delete(state.anonNote.id)
  await fails(T(newClient()).getOne(state.anonNote.id), 404)
})
await test("moderator 可以撤下（别人看不到）和恢复，但不能改内容", async () => {
  const u = await T(mod.pb).update(state.note.id, { status: "removed" })
  eq(u.status, "removed")
  await fails(T(newClient()).getOne(state.note.id), 404)
  eq((await T(mod.pb).getOne(state.note.id)).status, "removed")
  await fails(T(mod.pb).update(state.note.id, { text: "改掉" }), 403)
  await T(mod.pb).update(state.note.id, { status: "visible" })
  eq((await T(newClient()).getOne(state.note.id)).status, "visible")
})

section("个人圣诞树")
const MT = (pb) => pb.collection("my_trees")
const kvSet = async (key, value) => {
  const ex = await admin.collection("openph_kv").getList(1, 1, { filter: `key = "${key}"` })
  if (ex.items.length) await admin.collection("openph_kv").update(ex.items[0].id, { value })
  else await admin.collection("openph_kv").create({ key, value })
}
const api = async (pb, method, path, body) => {
  const r = await fetch(`${PB_URL}${path}`, {
    method, headers: { "Content-Type": "application/json", ...(pb && pb.authStore.token ? { Authorization: pb.authStore.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  return { status: r.status, json: text ? JSON.parse(text) : null }
}
await test("登录后能种一棵树，链接码由服务端生成，一人只能一棵", async () => {
  await fails(MT(newClient()).create({ title: "x" }), [400, 401, 403])
  const t = await MT(bob.pb).create({ title: "Bob 的树", slug: "hacked1234", owner: alice.user.id })
  assert(/^[a-z0-9]{10}$/.test(t.slug) && t.slug !== "hacked1234", `slug 不对：${t.slug}`)
  assert(!("owner" in t), "不应该返回 owner")
  eq(t.accepting, true)
  state.tree = t
  await fails(MT(bob.pb).create({ title: "第二棵" }), 400)
  await fails(MT(bob.pb).update(t.id, { slug: "zzzzzzzzzz" }), 403)
  eq((await MT(alice.pb).getList(1, 10)).totalItems, 0, "别人列不出 bob 的树")
})
await test("不登录凭链接能看到树名和彩球数，看不到内容", async () => {
  const r = await api(null, "GET", `/api/openph/trees/${state.tree.slug}`)
  eq(r.status, 200)
  eq(r.json.title, "Bob 的树")
  eq(r.json.mine, false)
  eq(r.json.balls.length, 0)
  eq((await api(null, "GET", "/api/openph/trees/nosuchtree1")).status, 404)
  eq((await api(bob.pb, "GET", `/api/openph/trees/${state.tree.slug}`)).json.mine, true)
})
await test("不登录也能留言；内容、署名、颜色校验", async () => {
  const p = `/api/openph/trees/${state.tree.slug}/letters`
  const ok = await api(null, "POST", p, { text: "  Bob 圣诞快乐\n", from_name: "同桌", color: "gold" })
  eq(ok.status, 200)
  state.letter = ok.json.id
  eq((await api(null, "POST", p, { text: " ", color: "red" })).status, 400)
  eq((await api(null, "POST", p, { text: "字".repeat(101), color: "red" })).status, 400)
  eq((await api(null, "POST", p, { text: "hi", color: "purple" })).status, 400)
  eq((await api(null, "POST", p, { text: "hi", from_name: "名".repeat(21), color: "red" })).status, 400)
  const balls = (await api(null, "GET", `/api/openph/trees/${state.tree.slug}`)).json.balls
  eq(balls.length, 1)
  assert(!("text" in balls[0]), "彩球不应该带内容")
})
await test("同一个人一天给同一棵树最多 3 句", async () => {
  const p = `/api/openph/trees/${state.tree.slug}/letters`
  eq((await api(null, "POST", p, { text: "第二句", color: "red" })).status, 200)
  eq((await api(null, "POST", p, { text: "第三句", color: "blue" })).status, 200)
  const r = await api(null, "POST", p, { text: "第四句", color: "red" })
  eq(r.status, 429)
  assert(/明天/.test(r.json.message), r.json.message)
})
await test("留言集合不能直接读写：别人、未登录、主人都不行", async () => {
  await fails(newClient().collection("tree_letters").getOne(state.letter), [403, 404])
  await fails(bob.pb.collection("tree_letters").getOne(state.letter), [403, 404])
  eq((await bob.pb.collection("tree_letters").getList(1, 10)).totalItems, 0)
  await fails(newClient().collection("tree_letters").create({ tree: state.tree.id, text: "直接写", color: "red", status: "visible" }), [400, 403])
})
await test("25 日前主人只看到彩球数，看不到内容，也不能举报", async () => {
  await kvSet("tree_reveal", "off")
  const r = await api(bob.pb, "GET", "/api/openph/mytree")
  eq(r.json.revealed, false)
  eq(r.json.letters.length, 3)
  assert(r.json.letters.every((x) => !("text" in x)), "拆开前不该有内容")
  eq((await api(bob.pb, "POST", `/api/openph/mytree/letters/${state.letter}/report`)).status, 400)
  eq((await api(alice.pb, "GET", "/api/openph/mytree")).json.tree, null)
  eq((await api(null, "GET", "/api/openph/mytree")).status, 401)
})
await test("拆开后主人能看到内容；别人删不了、举报不了", async () => {
  await kvSet("tree_reveal", "on")
  const r = await api(bob.pb, "GET", "/api/openph/mytree")
  eq(r.json.revealed, true)
  const l = r.json.letters.find((x) => x.id === state.letter)
  eq(l.text, "Bob 圣诞快乐")
  eq(l.from_name, "同桌")
  assert(!("sender_key" in l), "不该返回发信指纹")
  eq((await api(alice.pb, "DELETE", `/api/openph/mytree/letters/${state.letter}`)).status, 404)
  eq((await api(alice.pb, "POST", `/api/openph/mytree/letters/${state.letter}/report`)).status, 404)
})
await test("举报后审核员能看到并撤下，撤下后主人那边消失", async () => {
  eq((await mod.pb.collection("tree_letters").getList(1, 10, { filter: `id = "${state.letter}"` })).totalItems, 0, "没举报前审核员看不到")
  eq((await api(bob.pb, "POST", `/api/openph/mytree/letters/${state.letter}/report`)).status, 200)
  const seen = await mod.pb.collection("tree_letters").getOne(state.letter)
  eq(seen.text, "Bob 圣诞快乐")
  assert(!("sender_key" in seen), "审核员也看不到指纹")
  await fails(mod.pb.collection("tree_letters").update(state.letter, { text: "改" }), 403)
  await mod.pb.collection("tree_letters").update(state.letter, { status: "removed" })
  const r = await api(bob.pb, "GET", "/api/openph/mytree")
  assert(!r.json.letters.some((x) => x.id === state.letter), "撤下后主人不该再看到")
})
await test("主人可以删留言、关掉收留言", async () => {
  const r = await api(bob.pb, "GET", "/api/openph/mytree")
  const id = r.json.letters[0].id
  eq((await api(bob.pb, "DELETE", `/api/openph/mytree/letters/${id}`)).status, 204)
  await MT(bob.pb).update(state.tree.id, { accepting: false })
  const p = await api(null, "POST", `/api/openph/trees/${state.tree.slug}/letters`, { text: "还能挂吗", color: "red" })
  eq(p.status, 403)
  await MT(bob.pb).update(state.tree.id, { accepting: true })
  await kvSet("tree_reveal", "")
})

// 不登录种树：钥匙只在浏览器里，请求头 X-Tree-Key 带上
const kapi = async (key, method, path, body, pb) => {
  const r = await fetch(`${PB_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(key ? { "X-Tree-Key": key } : {}), ...(pb && pb.authStore.token ? { Authorization: pb.authStore.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  return { status: r.status, json: text ? JSON.parse(text) : null }
}
await test("不登录也能种树：拿到本机钥匙，凭钥匙看自己的树", async () => {
  const r = await kapi(null, "POST", "/api/openph/mytree", { title: "  本机的 树 " })
  eq(r.status, 200, JSON.stringify(r.json))
  assert(/^[A-Za-z0-9]{40}$/.test(r.json.key), "钥匙格式不对")
  eq(r.json.tree.title, "本机的 树")
  eq(r.json.tree.local, true)
  state.anon = { key: r.json.key, slug: r.json.tree.slug, id: r.json.tree.id }
  const raw = await admin.collection("my_trees").getOne(state.anon.id)
  eq(raw.owner, "")
  assert(raw.owner_key && raw.owner_key !== state.anon.key, "库里只能存钥匙的哈希")
  const mine = await kapi(state.anon.key, "GET", "/api/openph/mytree")
  eq(mine.json.tree.slug, state.anon.slug)
  eq(mine.json.tree.local, true)
  eq((await kapi(null, "GET", "/api/openph/mytree")).status, 401)
  eq((await kapi("x".repeat(40), "GET", "/api/openph/mytree")).json.tree, null, "别的钥匙看不到")
  eq((await kapi(state.anon.key, "GET", `/api/openph/trees/${state.anon.slug}`)).json.mine, true)
  eq((await kapi(null, "GET", `/api/openph/trees/${state.anon.slug}`)).json.mine, false)
  eq((await kapi(state.anon.key, "POST", "/api/openph/mytree", { title: "再种一棵" })).status, 400, "一把钥匙只能一棵")
})
await test("不登录的树：集合接口读不到，钥匙能管留言、开关收留言", async () => {
  eq((await newClient().collection("my_trees").getList(1, 50)).items.filter((x) => x.id === state.anon.id).length, 0)
  eq((await MT(alice.pb).getList(1, 50)).items.filter((x) => x.id === state.anon.id).length, 0)
  await fails(MT(alice.pb).update(state.anon.id, { accepting: false }), [403, 404])
  const h = await kapi(null, "POST", `/api/openph/trees/${state.anon.slug}/letters`, { text: "给本机的树", color: "blue" })
  eq(h.status, 200)
  eq((await kapi("y".repeat(40), "DELETE", `/api/openph/mytree/letters/${h.json.id}`)).status, 401, "别的钥匙删不了")
  eq((await kapi(null, "DELETE", `/api/openph/mytree/letters/${h.json.id}`, null, alice.pb)).status, 404, "别的账号删不了")
  eq((await kapi(state.anon.key, "PATCH", "/api/openph/mytree", { accepting: false })).json.accepting, false)
  eq((await kapi(null, "POST", `/api/openph/trees/${state.anon.slug}/letters`, { text: "还能挂吗", color: "red" })).status, 403)
  eq((await kapi(state.anon.key, "PATCH", "/api/openph/mytree", { accepting: true })).json.accepting, true)
  eq((await kapi(state.anon.key, "DELETE", `/api/openph/mytree/letters/${h.json.id}`)).status, 204)
})
await test("登录后把本机的树认领到账号；账号已经有树就不动", async () => {
  eq((await kapi(state.anon.key, "POST", "/api/openph/mytree/claim", null, bob.pb)).json.reason, "has_tree")
  const carl = await login(`carl-${Date.now()}@gmail.test`)
  eq((await kapi(state.anon.key, "POST", "/api/openph/mytree/claim")).status, 401, "不登录不能认领")
  eq((await kapi(state.anon.key, "POST", "/api/openph/mytree/claim", null, carl.pb)).json.claimed, true)
  const raw = await admin.collection("my_trees").getOne(state.anon.id)
  eq(raw.owner, carl.user.id)
  eq(raw.owner_key, "", "认领后钥匙作废")
  eq((await kapi(state.anon.key, "GET", "/api/openph/mytree")).json.tree, null, "旧钥匙看不到了")
  const mine = await kapi(null, "GET", "/api/openph/mytree", null, carl.pb)
  eq(mine.json.tree.slug, state.anon.slug)
  eq(mine.json.tree.local, false)
  eq((await kapi(state.anon.key, "POST", "/api/openph/mytree/claim", null, carl.pb)).json.reason, "gone")
})
await test("不登录种树：同一网络每天有上限", async () => {
  let last = 0
  for (let i = 0; i < 32 && last !== 429; i++) last = (await kapi(null, "POST", "/api/openph/mytree", {})).status
  eq(last, 429)
  eq((await kapi(null, "POST", "/api/openph/mytree", { title: "登录的" }, (await login(`dan-${Date.now()}@gmail.test`)).pb)).status, 200, "登录了不受这个上限")
})

section("删除账号")
await test("删除账号后其资料不可见（级联删除）", async () => {
  const g = await login(campusMail("gina"))
  const m = await M(g.pb).create(linkForm({ title: "gina 的资料" }))
  eq((await M(newClient()).getOne(m.id)).id, m.id)
  await g.pb.collection("users").delete(g.user.id)
  await fails(M(newClient()).getOne(m.id), 404)
  await fails(admin.collection("materials").getOne(m.id), 404)
  await fails(newClient().collection("users").getOne(g.user.id), 404)
})
await test("删除账号后私密资料一起删掉", async () => {
  const g2 = await login(campusMail("gwen"))
  const p = await P(g2.pb).create(pLink())
  await g2.pb.collection("users").delete(g2.user.id)
  await fails(admin.collection("private_materials").getOne(p.id), 404)
})
await test("不能删除别人的账号", async () => {
  await fails(bob.pb.collection("users").delete(alice.user.id), [403, 404])
})

section("使用统计")
const ev = (k, v) => fetch(`${PB_URL}/api/openph/e`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ k, v }) })
const statsOf = (pb, days) => pb.send("/api/openph/stats", { query: { days: days || 7 } })
const visA = "a".repeat(32), visB = "b".repeat(32)
await test("合法事件返回 204", async () => {
  eq((await ev("page:home", visA)).status, 204)
  eq((await ev("page:home", visA)).status, 204)
  eq((await ev("page:home", visB)).status, 204)
  eq((await ev("tool:gpa", visA)).status, 204)
})
await test("不合法的事件名 / 访客编号：同样 204，但不记录", async () => {
  for (const [k, v] of [["evil:x", visA], ["page:../x", visA], ["page:HOME", visA], ["page:" + "x".repeat(60), visA], ["page:junk", "short"], ["page:junk2", ""]]) {
    eq((await ev(k, v)).status, 204, k)
  }
  const bad = await fetch(`${PB_URL}/api/openph/e`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "not json" })
  assert(bad.status === 204 || bad.status === 400, `非 JSON 返回 ${bad.status}`)
})
await test("爬虫 / 无头浏览器 / 没有 User-Agent：204 但不记录", async () => {
  for (const ua of ["Mozilla/5.0 (compatible; Baiduspider/2.0)", "Mozilla/5.0 HeadlessChrome/120.0", "Googlebot/2.1", ""]) {
    const r = await fetch(`${PB_URL}/api/openph/e`, { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": ua }, body: JSON.stringify({ k: "page:botcheck", v: "e".repeat(32) }) })
    eq(r.status, 204, ua || "(空)")
  }
})
await test("未登录 / 普通用户不能看统计（403）", async () => {
  await fails(statsOf(newClient()), 403)
  await fails(statsOf(alice.pb), 403)
})
await test("统计表不能通过集合接口读写", async () => {
  for (const c of ["stats_daily", "stats_visitors"]) {
    await fails(newClient().collection(c).getList(1, 1), [403, 404])
    await fails(alice.pb.collection(c).getList(1, 1), [403, 404])
    await fails(alice.pb.collection(c).create({ day: "2026-01-01", key: "page:home", hits: 999 }), [400, 403, 404])
  }
})
await test("审核员能看：次数和人数分开算，坏事件没进来", async () => {
  const r = await statsOf(mod.pb, 7)
  const home = r.events.find((e) => e.key === "page:home")
  eq(home.hits, 3, "page:home 次数")
  eq(home.users, 2, "page:home 人数")
  eq(r.events.find((e) => e.key === "tool:gpa").users, 1, "tool:gpa 人数")
  eq(r.users, 2, "总人数")
  assert(!r.events.some((e) => /evil|junk|botcheck|\.\./.test(e.key)), "坏事件被记录了：" + JSON.stringify(r.events))
  eq(r.daily.length, 1)
  eq(r.daily[0].views, 3, "当天页面浏览")
  eq(r.daily[0].users, 2)
})
await test("统计里有个人圣诞树的总数，只有数字", async () => {
  const r = await statsOf(mod.pb, 1)
  const count = async (c, filter) => (await admin.collection(c).getList(1, 1, filter ? { filter } : {})).totalItems
  const trees = await count("my_trees")
  const letters = await count("tree_letters", 'status = "visible"')
  assert(trees >= 1 && letters >= 1, "前面的测试应该已经种了树、挂了留言")
  eq(JSON.stringify(Object.keys(r.trees).sort()), JSON.stringify(["letters", "letters_new", "trees", "trees_new", "with_letters"]))
  eq(r.trees.trees, trees, "树")
  eq(r.trees.trees_new, trees, "今天新种（测试里的树都是今天种的）")
  eq(r.trees.letters, letters, "留言（不含撤下的）")
  eq(r.trees.letters_new, letters)
  assert(r.trees.with_letters >= 1 && r.trees.with_letters <= trees, "有留言的树：" + r.trees.with_letters)
})
await test("days 参数被夹在 1..35", async () => {
  eq((await statsOf(mod.pb, 999)).days, 35)
  eq((await statsOf(mod.pb, "abc")).days, 7)
  eq((await statsOf(mod.pb, 1)).days, 1)
})

section("意见（许愿池）")
const WISH = (pb) => pb.collection("wishes")
const anonA = "c".repeat(32), anonB = "d".repeat(32)
const vote = (pb, id, anon) => pb.send(`/api/openph/wishes/${id}/vote`, { method: "POST", body: { anon } })
const myVotes = (pb, anon) => pb.send("/api/openph/wishes-votes", { query: { anon } })
let wishId
await test("未登录不能提意见", async () => {
  await fails(WISH(newClient()).create({ title: "x", desc: "y", category: "campus" }), [400, 401, 403])
})
await test("登录后提交直接公开；作者、撤下人不返回；伪造的进展和票数无效；自己自动一票", async () => {
  const w = await WISH(carol.pb).create({ title: "  食堂  排队太久 ", desc: "中午 12 点", category: "campus", status: "shipped", verified_votes: 99, anon_votes: 99, author: alice.user.id })
  wishId = w.id
  eq(w.status, "open"); eq(w.title, "食堂 排队太久")
  const pub = await WISH(newClient()).getOne(wishId)
  eq(pub.author, undefined, "author 不应返回"); eq(pub.removed_by, undefined)
  eq(pub.verified_votes, 1, "校内账号自动一票认证票"); eq(pub.anon_votes, 0)
})
await test("缺内容、超长被拒", async () => {
  await fails(WISH(alice.pb).create({ title: "  ", desc: "y", category: "campus" }), 400)
  await fails(WISH(alice.pb).create({ title: "x", desc: "", category: "campus" }), 400)
  await fails(WISH(alice.pb).create({ title: "长".repeat(91), desc: "y", category: "campus" }), 400)
})
await test("每人每天最多 3 条", async () => {
  const { pb } = await login(mail("wishy"))
  for (let i = 0; i < 3; i++) await WISH(pb).create({ title: "t" + i, desc: "d", category: "study" })
  await fails(WISH(pb).create({ title: "t4", desc: "d", category: "study" }), 429)
})
await test("没登录也能投；再点取消；同一浏览器不能重复投", async () => {
  const pb = newClient()
  let r = await vote(pb, wishId, anonA)
  eq(r.voted, true); eq(r.anon_votes, 1); eq(r.verified_votes, 1)
  eq((await myVotes(pb, anonA)).ids.includes(wishId), true)
  r = await vote(pb, wishId, anonA)
  eq(r.voted, false); eq(r.anon_votes, 0)
  await vote(pb, wishId, anonA)
  eq((await WISH(pb).getOne(wishId)).anon_votes, 1, "票数写回意见")
})
await test("没有匿名编号、意见不存在时被拒", async () => {
  await fails(vote(newClient(), wishId, "short"), 400)
  await fails(vote(newClient(), "nope12345678901", anonA), 404)
})
await test("登录后把这个浏览器之前的匿名票并到账号上：校内账号变成认证票，不重复计", async () => {
  const k = await login(campusMail("wishclaim"))
  const r = await k.pb.send("/api/openph/wishes/claim", { method: "POST", body: { anon: anonA } })
  eq(r.claimed, 1)
  const w = await WISH(k.pb).getOne(wishId)
  eq(w.anon_votes, 0); eq(w.verified_votes, 2)
  eq((await myVotes(k.pb, "")).ids.includes(wishId), true, "换设备也认得")
  // 已经登录时再用旧编号投，算取消（同一个人）
  const again = await vote(k.pb, wishId, anonA)
  eq(again.voted, false); eq(again.verified_votes, 1)
})
await test("普通账号登录后投的是普通票", async () => {
  const r = await vote(alice.pb, wishId, anonB)
  eq(r.voted, true); eq(r.verified, false); eq(r.anon_votes, 1)
})
await test("投票表不能通过集合接口读写", async () => {
  await fails(newClient().collection("wish_votes").getList(1, 1), [403, 404])
  await fails(alice.pb.collection("wish_votes").create({ wish: wishId, voter: "x", verified: true }), [400, 403, 404])
})
await test("普通用户（包括作者）不能改、不能删", async () => {
  await fails(WISH(carol.pb).update(wishId, { status: "shipped" }), [403, 404])
  await fails(WISH(carol.pb).delete(wishId), [403, 404])
})
await test("审核员能改进展和说明，不能改内容、票数", async () => {
  const w = await WISH(mod.pb).update(wishId, { status: "adopted", status_note: " 交给 CS 社 " })
  eq(w.status, "adopted"); eq(w.status_note, "交给 CS 社")
  await fails(WISH(mod.pb).update(wishId, { title: "改掉" }), 403)
  await fails(WISH(mod.pb).update(wishId, { verified_votes: 50 }), 403)
})
await test("审核员撤下后别人看不到、不能投；恢复后又能看到", async () => {
  await WISH(mod.pb).update(wishId, { status: "removed" })
  await fails(WISH(newClient()).getOne(wishId), 404)
  await fails(vote(newClient(), wishId, anonB), 404)
  eq((await WISH(mod.pb).getOne(wishId)).status, "removed", "审核员还能看到")
  await WISH(mod.pb).update(wishId, { status: "open" })
  eq((await WISH(newClient()).getOne(wishId)).status, "open")
})

// ---------- 在线对战五子棋 ----------
section("在线对战五子棋（房间号 / 落子 / 悔棋 / 认输 / 再来一局 / 观战）")
const gmCreate = (pb) => pb.send("/api/openph/gomoku/rooms", { method: "POST" })
const gmGet = (pb, code) => pb.send(`/api/openph/gomoku/rooms/${code}`, { method: "GET" })
const gmJoin = (pb, code) => pb.send(`/api/openph/gomoku/rooms/${code}/join`, { method: "POST" })
const gmMove = (pb, code, row, col) => pb.send(`/api/openph/gomoku/rooms/${code}/move`, { method: "POST", body: { row, col } })
const gmUndo = (pb, code, action) => pb.send(`/api/openph/gomoku/rooms/${code}/undo`, { method: "POST", body: { action } })
const gmResign = (pb, code) => pb.send(`/api/openph/gomoku/rooms/${code}/resign`, { method: "POST" })
const gmRematch = (pb, code) => pb.send(`/api/openph/gomoku/rooms/${code}/rematch`, { method: "POST" })
const gmChat = (pb, code, text) => pb.send(`/api/openph/gomoku/rooms/${code}/chat`, { method: "POST", body: { text } })
const gmStats = (pb) => pb.send("/api/openph/gomoku/stats", { method: "GET" })

let gmCode = ""
await test("缺少登录且无游客头被拒；房间表不设公开列表", async () => {
  await fails(gmCreate(newClient()), 400)
  await fails(alice.pb.collection("gomoku_rooms").getList(1, 5), [403, 404])
  await fails(alice.pb.collection("gomoku_rooms").create({ code: "ABCDEF" }), [400, 403, 404])
})
await test("建房、凭房间号加入、第 3 人自动观战", async () => {
  const r1 = await gmCreate(alice.pb)
  assert(/^[A-Z0-9]{6}$/.test(r1.code), "房间号应为 6 位大写字母数字")
  eq(r1.status, "waiting"); eq(r1.role, "black")
  gmCode = r1.code

  // 对手未加入时不能落子
  await fails(gmMove(alice.pb, gmCode, 7, 7), 400)

  // bob 加入成为白方
  const r2 = await gmJoin(bob.pb, gmCode)
  eq(r2.status, "playing"); eq(r2.role, "white")

  // carol 第 3 人加入成为观战者
  const r3 = await gmJoin(carol.pb, gmCode)
  eq(r3.role, "spectator")
  await fails(gmMove(carol.pb, gmCode, 7, 7), 403)
  await fails(gmResign(carol.pb, gmCode), 403)
})
await test("落子校验、悔棋请求与同意/拒绝", async () => {
  // 轮到黑方，白方不能先落子
  await fails(gmMove(bob.pb, gmCode, 7, 7), 400)
  let r = await gmMove(alice.pb, gmCode, 7, 7)
  eq(r.turn, "white"); eq(r.moves.length, 1)

  // 重复位置被拒
  await fails(gmMove(bob.pb, gmCode, 7, 7), 400)

  // 黑方请求悔棋 -> 白方拒绝 -> 黑方再请求 -> 白方同意（退 1 步）
  r = await gmUndo(alice.pb, gmCode, "request")
  eq(r.undo_by, "black")
  r = await gmUndo(bob.pb, gmCode, "reject")
  eq(r.undo_by, "none")
  await gmUndo(alice.pb, gmCode, "request")
  r = await gmUndo(bob.pb, gmCode, "accept")
  eq(r.moves.length, 0); eq(r.turn, "black"); eq(r.undo_by, "none")
})
await test("五子连珠判胜 + 双方确认再来一局（自动换先手）", async () => {
  // 黑方沿第 7 行连 5 子，白方在第 8 行陪跑
  for (let i = 0; i < 4; i++) {
    await gmMove(alice.pb, gmCode, 7, 3 + i)
    await gmMove(bob.pb, gmCode, 8, 3 + i)
  }
  const win = await gmMove(alice.pb, gmCode, 7, 7)
  eq(win.status, "finished"); eq(win.winner, "black"); eq(win.win_reason, "five")
  eq(win.win_line.length, 5); eq(win.black_wins, 1); eq(win.white_wins, 0)

  // 结束后不能再落子
  await fails(gmMove(bob.pb, gmCode, 8, 7), 400)

  // 双方确认再来一局 -> 交换先手，alice 变为白方且保留 1 胜
  const rm1 = await gmRematch(alice.pb, gmCode)
  eq(rm1.status, "finished"); eq(rm1.rematch_black, true)
  const rm2 = await gmRematch(bob.pb, gmCode)
  eq(rm2.status, "playing"); eq(rm2.round, 2); eq(rm2.role, "black")
  eq(rm2.moves.length, 0); eq(rm2.black_wins, 0); eq(rm2.white_wins, 1)
})
await test("认输判负并计入对手胜场", async () => {
  // 第 2 局 bob 执黑、alice 执白，bob 认输 -> alice（白方）胜
  const res = await gmResign(bob.pb, gmCode)
  eq(res.status, "finished"); eq(res.winner, "white"); eq(res.win_reason, "resign")
  eq(res.white_wins, 2)
  const view = await gmGet(carol.pb, gmCode)
  eq(view.role, "spectator"); eq(view.winner, "white")
})
await test("五子棋双方可互发聊天，空消息/超长/观战发言被拒", async () => {
  await fails(gmChat(alice.pb, gmCode, "   "), 400)
  await fails(gmChat(alice.pb, gmCode, "聊".repeat(121)), 400)
  await fails(gmChat(carol.pb, gmCode, "我来观战"), 403)
  const c1 = await gmChat(alice.pb, gmCode, "这步妙啊")
  eq(c1.chat.length, 1); eq(c1.chat[0].text, "这步妙啊")
  const c2 = await gmChat(bob.pb, gmCode, "承让承让")
  eq(c2.chat.length, 2); eq(c2.chat[1].text, "承让承让")
})
await test("五子棋战绩统计：仅自己可见，先手/后手胜率与胜负方式准确", async () => {
  await fails(gmStats(newClient()), 400)
  await fails(alice.pb.collection("gomoku_matches").getList(1, 5), [403, 404])

  // carol 只是观战者，看不到别人的战绩，自己的统计为 0 局
  const cs = await gmStats(carol.pb)
  eq(cs.overview.total, 0); eq(cs.recent.length, 0)

  // alice：第 1 局执黑五子胜，第 2 局执白对手认输胜 -> 2 战 2 胜，先手 100%，后手 100%
  const as = await gmStats(alice.pb)
  eq(as.overview.total, 2); eq(as.overview.wins, 2); eq(as.overview.win_rate, 100)
  eq(as.black.total, 1); eq(as.black.win_rate, 100)
  eq(as.white.total, 1); eq(as.white.win_rate, 100)
  eq(as.reasons.win_five, 1); eq(as.reasons.win_resign, 1)
  eq(as.overview.best_win_streak, 2); eq(as.recent.length, 2)

  // bob：2 战 2 负（1 局后手被五子击败，1 局先手认输）
  const bs = await gmStats(bob.pb)
  eq(bs.overview.total, 2); eq(bs.overview.losses, 2); eq(bs.overview.win_rate, 0)
  eq(bs.black.total, 1); eq(bs.white.total, 1)
  eq(bs.reasons.loss_five, 1); eq(bs.reasons.loss_resign, 1)
  eq(bs.overview.worst_loss_streak, 2)
})

// ---------- 在线对战四子棋 ----------
section("在线对战四子棋（房间号 / 重力落子 / 悔棋 / 四子连珠 / 再来一局 / 观战）")
const c4Create = (pb) => pb.send("/api/openph/connect4/rooms", { method: "POST" })
const c4Join = (pb, code) => pb.send(`/api/openph/connect4/rooms/${code}/join`, { method: "POST" })
const c4Move = (pb, code, col) => pb.send(`/api/openph/connect4/rooms/${code}/move`, { method: "POST", body: { col } })
const c4Undo = (pb, code, action) => pb.send(`/api/openph/connect4/rooms/${code}/undo`, { method: "POST", body: { action } })
const c4Rematch = (pb, code) => pb.send(`/api/openph/connect4/rooms/${code}/rematch`, { method: "POST" })
const c4Chat = (pb, code, text) => pb.send(`/api/openph/connect4/rooms/${code}/chat`, { method: "POST", body: { text } })

let c4Code = ""
await test("四子棋无身份头被拒、房间表不公开列表", async () => {
  await fails(c4Create(newClient()), 400)
  await fails(alice.pb.collection("connect4_rooms").getList(1, 5), [403, 404])
})
await test("四子棋建房、加入、观战、重力下落与四子连珠换先手", async () => {
  const r1 = await c4Create(alice.pb)
  c4Code = r1.code
  eq(r1.status, "waiting"); eq(r1.role, "red")
  const r2 = await c4Join(bob.pb, c4Code)
  eq(r2.status, "playing"); eq(r2.role, "yellow")
  const r3 = await c4Join(carol.pb, c4Code)
  eq(r3.role, "spectator")
  await fails(c4Move(carol.pb, c4Code, 3), 403)

  // 红落第 0 列底部 (row=5, col=0)，申请悔棋并获同意
  let m = await c4Move(alice.pb, c4Code, 0)
  eq(m.moves[0][0], 5); eq(m.moves[0][1], 0)
  await c4Undo(alice.pb, c4Code, "request")
  m = await c4Undo(bob.pb, c4Code, "accept")
  eq(m.moves.length, 0); eq(m.turn, "red")

  // 红方在第 0 列连下 4 子，黄方在第 1 列陪跑
  for (let i = 0; i < 3; i++) {
    await c4Move(alice.pb, c4Code, 0)
    await c4Move(bob.pb, c4Code, 1)
  }
  const win = await c4Move(alice.pb, c4Code, 0)
  eq(win.status, "finished"); eq(win.winner, "red"); eq(win.win_reason, "four")
  eq(win.win_line.length, 4); eq(win.red_wins, 1)

  // 再来一局换先手，聊天记录保留
  await c4Chat(alice.pb, c4Code, "再来一局！")
  await fails(c4Chat(carol.pb, c4Code, "我也想说"), 403)
  await c4Rematch(alice.pb, c4Code)
  const rm = await c4Rematch(bob.pb, c4Code)
  eq(rm.status, "playing"); eq(rm.round, 2); eq(rm.role, "red"); eq(rm.yellow_wins, 1)
  eq(rm.chat.length, 1); eq(rm.chat[0].text, "再来一局！")
})

// ---------- 免登录游客对战 + 国际象棋 ----------
section("免登录游客对战 + 在线国际象棋（完整规则 / 将杀 / 悔棋 / 提和 / 聊天 / 观战）")
const guestSend = (guestId, path, method = "POST", body = undefined) =>
  newClient().send(path, { method, headers: { "X-OpenPH-Guest": guestId }, body })
const g1 = "g_test_guest_one_12345678"
const g2 = "g_test_guest_two_87654321"
const g3 = "g_test_guest_spec_11223344"

await test("免登录游客可直接玩五子棋并查看自己的私人战绩", async () => {
  const r1 = await guestSend(g1, "/api/openph/gomoku/rooms", "POST", { name: "游客甲" })
  eq(r1.status, "waiting"); eq(r1.role, "black"); eq(r1.black_name, "游客甲")
  const r2 = await guestSend(g2, `/api/openph/gomoku/rooms/${r1.code}/join`, "POST", { name: "游客乙" })
  eq(r2.status, "playing"); eq(r2.role, "white"); eq(r2.white_name, "游客乙")
  await guestSend(g1, `/api/openph/gomoku/rooms/${r1.code}/move`, "POST", { row: 7, col: 7 })
  await guestSend(g2, `/api/openph/gomoku/rooms/${r1.code}/resign`, "POST")
  const st1 = await guestSend(g1, "/api/openph/gomoku/stats", "GET")
  eq(st1.overview.total, 1); eq(st1.overview.wins, 1); eq(st1.is_guest, true)
  const st3 = await guestSend(g3, "/api/openph/gomoku/stats", "GET")
  eq(st3.overview.total, 0)
})
await test("国际象棋：游客免登录建房、学者将杀、悔棋、提和、换先手与聊天", async () => {
  await fails(newClient().collection("chess_rooms").getList(1, 5), [403, 404])
  const r1 = await guestSend(g1, "/api/openph/chess/rooms", "POST", { name: "白棋客" })
  eq(r1.status, "waiting"); eq(r1.role, "w")
  const r2 = await guestSend(g2, `/api/openph/chess/rooms/${r1.code}/join`, "POST", { name: "黑棋客" })
  eq(r2.status, "playing"); eq(r2.role, "b")
  const r3 = await guestSend(g3, `/api/openph/chess/rooms/${r1.code}/join`, "POST", { name: "旁观者" })
  eq(r3.role, "spectator")
  await fails(guestSend(g3, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "e2", to: "e4" }), 403)

  // 非法走法被拒
  await fails(guestSend(g1, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "e2", to: "e5" }), 400)

  // 走一步并悔棋恢复 FEN
  const m1 = await guestSend(g1, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "e2", to: "e4" })
  eq(m1.moves[0].san, "e4"); eq(m1.turn, "b")
  await guestSend(g1, `/api/openph/chess/rooms/${r1.code}/undo`, "POST", { action: "request" })
  const u1 = await guestSend(g2, `/api/openph/chess/rooms/${r1.code}/undo`, "POST", { action: "accept" })
  eq(u1.moves.length, 0); eq(u1.turn, "w")

  // 学者将杀：1. e4 e5  2. Qh5 Nc6  3. Bc4 Nf6  4. Qxf7#
  await guestSend(g1, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "e2", to: "e4" })
  await guestSend(g2, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "e7", to: "e5" })
  await guestSend(g1, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "d1", to: "h5" })
  await guestSend(g2, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "b8", to: "c6" })
  await guestSend(g1, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "f1", to: "c4" })
  await guestSend(g2, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "g8", to: "f6" })
  const mate = await guestSend(g1, `/api/openph/chess/rooms/${r1.code}/move`, "POST", { from: "h5", to: "f7" })
  eq(mate.status, "finished"); eq(mate.winner, "w"); eq(mate.win_reason, "checkmate")
  eq(mate.moves[mate.moves.length - 1].san, "Qxf7#"); eq(mate.white_wins, 1)

  // 聊天 + 换先手再来一局 + 协议和棋
  const ch = await guestSend(g1, `/api/openph/chess/rooms/${r1.code}/chat`, "POST", { text: "承让！" })
  eq(ch.chat.length, 1)
  await guestSend(g1, `/api/openph/chess/rooms/${r1.code}/rematch`, "POST")
  const rm = await guestSend(g2, `/api/openph/chess/rooms/${r1.code}/rematch`, "POST")
  eq(rm.status, "playing"); eq(rm.round, 2); eq(rm.role, "w"); eq(rm.black_wins, 1)
  await guestSend(g2, `/api/openph/chess/rooms/${r1.code}/draw`, "POST", { action: "offer" })
  const dr = await guestSend(g1, `/api/openph/chess/rooms/${r1.code}/draw`, "POST", { action: "accept" })
  eq(dr.status, "finished"); eq(dr.winner, "draw"); eq(dr.win_reason, "agreement")
})

// ---------- 监控指标（Prometheus / Grafana） ----------
section("监控指标（/api/openph/metrics 鉴权 / API 计数与延迟直方图 / 主机指标解析）")
const METRICS_TOKEN = process.env.METRICS_TOKEN || ""
const fetchMetrics = (token) => {
  const headers = token !== undefined ? { Authorization: `Bearer ${token}` } : {}
  return fetch(`${PB_URL}/api/openph/metrics`, { headers })
}
const metricVal = (text, name, labelsObj) => {
  const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  if (!labelsObj) {
    const m = text.match(new RegExp(`^${esc(name)}\\s+([0-9eE.+\\-]+)$`, "m"))
    return m ? Number(m[1]) : 0
  }
  const pairs = Object.entries(labelsObj).map(([k, v]) => `${k}="${v}"`).join(",")
  const m = text.match(new RegExp(`^${esc(name)}\\{${esc(pairs)}\\}\\s+([0-9eE.+\\-]+)$`, "m"))
  return m ? Number(m[1]) : 0
}

await test("未带令牌或错误令牌访问 /api/openph/metrics 返回 401，带正确令牌返回 200", async () => {
  assert(METRICS_TOKEN.length > 0, "测试环境未设置 METRICS_TOKEN")
  const noAuth = await fetchMetrics(undefined)
  eq(noAuth.status, 401, "无令牌应 401")
  assert(/Bearer/i.test(noAuth.headers.get("www-authenticate") || ""), "应返回 WWW-Authenticate: Bearer")

  const badAuth = await fetchMetrics("wrong-token")
  eq(badAuth.status, 401, "错误令牌应 401")

  const ok = await fetchMetrics(METRICS_TOKEN)
  eq(ok.status, 200, "正确令牌应 200")
  assert((ok.headers.get("content-type") || "").includes("text/plain"), "应为 Prometheus 文本格式")
  eq(ok.headers.get("cache-control"), "no-store")
})

await test("准确记录 API 调用次数、状态码、路由归一化与延迟直方图，且不把抓取自身计入业务请求", async () => {
  const before = await (await fetchMetrics(METRICS_TOKEN)).text()
  const cHealth0 = metricVal(before, "openph_api_requests_total", { method: "GET", route: "/api/health", status: "200" })
  const cStats403_0 = metricVal(before, "openph_api_requests_total", { method: "GET", route: "/api/openph/stats", status: "403" })
  const cEvent204_0 = metricVal(before, "openph_api_requests_total", { method: "POST", route: "/api/openph/e", status: "204" })
  const cEvent400_0 = metricVal(before, "openph_api_requests_total", { method: "POST", route: "/api/openph/e", status: "400" })
  const cUnmatched0 = metricVal(before, "openph_api_requests_total", { method: "GET", route: "/api/__unmatched__", status: "404" })

  // 发起各类已知状态的 API 请求
  eq((await fetch(`${PB_URL}/api/health`)).status, 200)
  eq((await fetch(`${PB_URL}/api/openph/stats`)).status, 403)
  eq(
    (await fetch(`${PB_URL}/api/openph/e`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
      body: JSON.stringify({ k: "page:metrics", v: "f".repeat(32) }),
    })).status,
    204
  )
  eq(
    (await fetch(`${PB_URL}/api/openph/e`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
      body: "{bad-json",
    })).status,
    400
  )
  eq((await fetch(`${PB_URL}/api/no-such-route-probe-99999`)).status, 404)

  const after = await (await fetchMetrics(METRICS_TOKEN)).text()
  eq(metricVal(after, "openph_api_requests_total", { method: "GET", route: "/api/health", status: "200" }), cHealth0 + 1, "GET /api/health 200 +1")
  eq(metricVal(after, "openph_api_requests_total", { method: "GET", route: "/api/openph/stats", status: "403" }), cStats403_0 + 1, "GET /api/openph/stats 403 +1")
  eq(metricVal(after, "openph_api_requests_total", { method: "POST", route: "/api/openph/e", status: "204" }), cEvent204_0 + 1, "POST /api/openph/e 204 +1")
  eq(metricVal(after, "openph_api_requests_total", { method: "POST", route: "/api/openph/e", status: "400" }), cEvent400_0 + 1, "POST /api/openph/e 400 +1")
  eq(metricVal(after, "openph_api_requests_total", { method: "GET", route: "/api/__unmatched__", status: "404" }), cUnmatched0 + 1, "未匹配路径归入 /api/__unmatched__")

  assert(!after.includes("no-such-route-probe-99999"), "原始未知路径不应直接进入指标标签（防基数爆炸）")
  assert(!after.includes('route="/api/openph/metrics"'), "/api/openph/metrics 抓取自身不应计入业务 API 调用次数")
  eq(metricVal(after, "openph_api_in_flight_requests"), 0, "空闲时处理中请求应归零")

  // 校验直方图累计桶单调递增且 +Inf == count
  const buckets = ["0.005", "0.01", "0.025", "0.05", "0.1", "0.25", "0.5", "1", "2.5", "5", "10", "+Inf"]
  let prev = 0
  for (const le of buckets) {
    const v = metricVal(after, "openph_api_request_duration_seconds_bucket", { method: "GET", route: "/api/health", le })
    assert(v >= prev, `直方图桶 le=${le} 应单调不减 (${v} < ${prev})`)
    prev = v
  }
  const hCount = metricVal(after, "openph_api_request_duration_seconds_count", { method: "GET", route: "/api/health" })
  const hSum = metricVal(after, "openph_api_request_duration_seconds_sum", { method: "GET", route: "/api/health" })
  eq(prev, hCount, "+Inf 桶应等于 _count")
  assert(hCount >= 1 && hSum >= 0, "直方图计数与总耗时合法")

  // Linux 环境下应自动带出真实的 /proc 主机 CPU 与内存指标
  if (process.platform === "linux") {
    eq(metricVal(after, "openph_host_metrics_available"), 1, "Linux 下应启用 /proc 主机指标")
    assert(metricVal(after, "openph_host_memory_total_bytes") > 0, "应报出总内存")
    assert(metricVal(after, "openph_process_resident_memory_bytes") > 0, "应报出 PocketBase VmRSS")
  }
})

await test("Linux /proc 解析、路由归一化与 Prometheus 输出格式校验", async () => {
  const fs = await import("node:fs")
  const vm = await import("node:vm")
  const path = await import("node:path")
  const { fileURLToPath } = await import("node:url")
  const metricsPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../pb_hooks/metrics.js")
  const mod = { exports: {} }
  vm.runInNewContext(fs.readFileSync(metricsPath, "utf8"), { module: mod, exports: mod.exports }, { filename: metricsPath })
  const M = mod.exports

  // 路由归一化：已知集合保留名称，未知集合与未匹配路径折叠防基数爆炸
  eq(M.normalizeRoute("GET /api/collections/{collection}/records/{id}", "/api/collections/materials/records/abc123"), "/api/collections/materials/records/{id}")
  eq(M.normalizeRoute("GET /api/collections/{collection}/records", "/api/collections/evil_probe_99/records"), "/api/collections/{collection}/records")
  eq(M.normalizeRoute("GET /api/health{$}", "/api/health"), "/api/health")
  eq(M.normalizeRoute("", "/api/wp-admin"), "/api/__unmatched__")
  eq(M.normalizeMethod("PROPFIND"), "OTHER")

  // 解析 Ubuntu ECS /proc 样本
  const cpu = M.parseProcStat("cpu  1000 50 500 8000 100 10 40 300 0 0\ncpu0 500 25 250 4000 50 5 20 150 0 0\ncpu1 500 25 250 4000 50 5 20 150 0 0\n")
  eq(cpu.cores, 2)
  eq(cpu.modes.user, 10)
  eq(cpu.modes.idle, 80)
  eq(cpu.modes.steal, 3)

  const mem = M.parseProcMeminfo("MemTotal:         911360 kB\nMemFree:          100000 kB\nMemAvailable:     364544 kB\nBuffers:           30000 kB\nCached:           200000 kB\nSwapTotal:        524288 kB\nSwapFree:         500000 kB\n")
  eq(mem.total, 911360 * 1024)
  eq(mem.available, 364544 * 1024)
  eq(mem.used, (911360 - 364544) * 1024)
  assert(Math.abs(mem.usedRatio - 0.6) < 1e-6, "内存使用率应为 60%")
  eq(mem.swapUsed, 24288 * 1024)

  const load = M.parseProcLoadavg("0.42 0.35 0.28 1/120 4321\n")
  eq(load.load1, 0.42); eq(load.load5, 0.35); eq(load.load15, 0.28)

  const proc = M.parseProcSelfStatus("Name:\tpocketbase\nVmSize:\t  812340 kB\nVmRSS:\t   46080 kB\nThreads:\t11\n")
  eq(proc.rss, 46080 * 1024); eq(proc.threads, 11)

  // 用模拟 store + Linux 主机样本渲染完整 Prometheus 文本，验证所有指标均可正常输出
  const memStoreData = {
    "openph_m:start": 1700000000,
    "openph_m:inflight": 2,
    "openph_m:rt_active": 3,
    "openph_m:rt_total": 10,
    "openph_m:req|GET|/api/health|200": 5,
    "openph_m:dur_sum|GET|/api/health": 0.05,
    "openph_m:dur_cnt|GET|/api/health": 5,
    "openph_m:dur_b|GET|/api/health|1": 5,
  }
  const fakeStore = {
    getOrSet: (k, fn) => (k in memStoreData ? memStoreData[k] : (memStoreData[k] = fn())),
    getAll: () => ({ ...memStoreData }),
  }
  const text = M.renderPrometheus(fakeStore, { available: true, cpu, mem, load, proc }, 1700000120)
  eq(metricVal(text, "openph_host_metrics_available"), 1)
  eq(metricVal(text, "openph_host_cpu_seconds_total", { mode: "steal" }), 3)
  eq(metricVal(text, "openph_host_memory_used_ratio"), 0.6)
  eq(metricVal(text, "openph_process_resident_memory_bytes"), 46080 * 1024)
  eq(metricVal(text, "openph_process_uptime_seconds"), 120)
  eq(metricVal(text, "openph_realtime_connections"), 3)
})

// ---------- 汇总 ----------
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed (共 ${results.length} 项)`)
process.exit(failed.length ? 1 : 0)
