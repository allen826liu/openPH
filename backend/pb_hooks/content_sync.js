// 「从仓库发布资料」：把 pb_hooks/content/*.md 同步成资料库里的条目。
// 模块，不是钩子文件；在 handler 内用 require(`${__hooks}/content_sync.js`) 引入。
//
// 每个 .md 文件 = 一条资料：文件名（去掉 .md）就是编号 slug，编号不变，条目就一直是同一条（链接不变）。
//   - 文件开头是 --- 包起来的元数据（见 content/README.md），后面是笔记正文（Markdown，公式用 $…$）
//   - 仓库里没有 → 新建（直接上架）；内容变了 → 原条目换文件、改元数据；文件被删 → 下架（removed）
//   - 服务端直接写库，不走上传接口，所以不占每日上传名额，也不受审核流程限制
// 出错只记日志，不会影响后端启动；一个文件有问题不影响别的文件。

const BOT_EMAIL = "content-bot@openph.invalid" // 不是真实邮箱：发布账号没人能登录
const BOT_NAME = "openPH 资料组"
const CURRICULA = ["IB", "AP", "A-Level", "通用"]
const MAX_BYTES = 2 * 1024 * 1024

function log(msg) {
  console.log("[content-sync] " + msg)
}

// 解析开头的 --- 元数据（一行一个 key: value）；没有元数据返回 null
function parse(raw) {
  const text = raw.replace(/^﻿/, "").replace(/\r\n?/g, "\n")
  const m = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(text)
  if (!m) return null
  const meta = {}
  for (const line of m[1].split("\n")) {
    if (!line.trim() || /^\s*#/.test(line)) continue
    const kv = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line)
    if (!kv) continue
    let v = kv[2].trim()
    if (/^(".*"|'.*')$/.test(v)) v = v.slice(1, -1)
    meta[kv[1].toLowerCase()] = v
  }
  return { meta: meta, body: text.slice(m[0].length).replace(/^\n+/, "") }
}

function buildTags(meta) {
  const tags = []
  if (meta.course && meta.unit) tags.push("@" + meta.course + "/" + parseInt(meta.unit, 10))
  for (const t of String(meta.tags || "").split(/[,，]/)) {
    const s = t.trim()
    if (s && tags.indexOf(s) < 0) tags.push(s)
  }
  return tags
}

function validate(slug, meta) {
  if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug)) return "文件名只能用小写字母、数字和 -（2–61 个字符）"
  if (!meta.title) return "缺少 title"
  if ([...meta.title].length > 80) return "title 超过 80 字"
  if (meta.summary && [...meta.summary].length > 500) return "summary 超过 500 字"
  if (!meta.subject) return "缺少 subject"
  if ([...meta.subject].length > 60) return "subject 超过 60 字"
  if (CURRICULA.indexOf(meta.curriculum) < 0) return "curriculum 必须是 " + CURRICULA.join(" / ")
  if (meta.course && !/^[a-z0-9-]+$/.test(meta.course)) return "course 格式不对"
  if ((meta.course && !meta.unit) || (!meta.course && meta.unit)) return "course 和 unit 要一起写"
  if (meta.unit && !/^\d{1,2}$/.test(meta.unit)) return "unit 必须是数字"
  const tags = buildTags(meta)
  if (tags.length > 6) return "标签最多 6 个（含 course/unit 那个）"
  for (const t of tags) if ([...t].length > 20) return "标签「" + t + "」超过 20 字"
  return ""
}

// 同一个编号永远对应同一个记录 id（15 位小写字母数字），库重建后链接也不变
function recordId(slug) {
  return $security.sha256("openph-content:" + slug).slice(0, 15)
}

function botUser() {
  try {
    return $app.findAuthRecordByEmail("users", BOT_EMAIL)
  } catch (_) {}
  const u = new Record($app.findCollectionByNameOrId("users"))
  u.setEmail(BOT_EMAIL)
  u.setPassword($security.randomString(40)) // 密码登录本来就关着
  u.setVerified(true)
  u.set("name", BOT_NAME)
  u.set("role", "user")
  $app.save(u)
  return u
}

function pbNow() {
  return new Date().toISOString().replace("T", " ")
}

function sync() {
  const dir = `${__hooks}/content`
  let entries
  try {
    entries = $os.readDir(dir)
  } catch (_) {
    return // 没有 content 目录：什么都不做（也不下架已有的）
  }
  try {
    $app.findCollectionByNameOrId("materials").fields.getByName("source_hash").getName()
  } catch (_) {
    return // 迁移还没跑（全新数据库的第一次启动），下一轮再来
  }

  const seen = {}
  let bot = null
  for (const ent of entries) {
    const fname = ent.name()
    if (ent.isDir() || !/\.md$/i.test(fname) || /^readme\.md$/i.test(fname) || fname.charAt(0) === "_") continue
    const slug = fname.replace(/\.md$/i, "")
    seen[slug] = true
    try {
      const bytes = $os.readFile(`${dir}/${fname}`)
      if (bytes.length > MAX_BYTES) throw new Error("文件超过 2 MB")
      const raw = toString(bytes)
      const parsed = parse(raw)
      if (!parsed) throw new Error("文件开头缺少 --- 包起来的元数据")
      const bad = validate(slug, parsed.meta)
      if (bad) throw new Error(bad)
      if (!parsed.body.trim()) throw new Error("正文是空的")

      const hash = $security.sha256(raw)
      let rec = null
      try {
        rec = $app.findFirstRecordByData("materials", "source", slug)
      } catch (_) {}
      if (rec && rec.getString("source_hash") === hash) continue // 没变

      const m = parsed.meta
      const isNew = !rec
      if (isNew) {
        if (!bot) bot = botUser()
        rec = new Record($app.findCollectionByNameOrId("materials"))
        rec.set("id", recordId(slug))
        rec.set("author", bot.id)
        rec.set("kind", "markdown")
        rec.set("status", "approved")
        rec.set("views", 0)
        rec.set("source", slug)
      } else if (!rec.getString("source_hash")) {
        rec.set("status", "approved") // 之前因为文件被删而下架，现在文件回来了
      }
      rec.set("title", m.title)
      rec.set("summary", m.summary || "")
      rec.set("curriculum", m.curriculum)
      rec.set("subject", m.subject)
      rec.set("tags", JSON.stringify(buildTags(m)))
      rec.set("file", $filesystem.fileFromBytes(toBytes(parsed.body), slug + ".md"))
      rec.set("source_hash", hash)
      $app.save(rec)
      log((isNew ? "新建 " : "更新 ") + slug)
    } catch (err) {
      log("跳过 " + fname + "：" + (err && err.message ? err.message : err))
    }
  }

  // 仓库里删掉的文件 → 下架（清掉 hash，文件回来时会自动恢复）
  try {
    const live = $app.findRecordsByFilter("materials", "source != '' && status != 'removed' && source_hash != ''", "", 500, 0)
    for (const rec of live) {
      const slug = rec.getString("source")
      if (seen[slug]) continue
      rec.set("status", "removed")
      rec.set("source_hash", "")
      $app.save(rec)
      log("下架 " + slug + "（仓库里已删除）")
    }
  } catch (err) {
    log("检查下架出错：" + (err && err.message ? err.message : err))
  }
}

module.exports = { sync, parse, validate }
