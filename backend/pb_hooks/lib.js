// 钩子共用的小工具（模块，不是钩子文件；在 handler 内用 require(`${__hooks}/lib.js`) 引入）

const MB = 1024 * 1024

module.exports = {
  MAX_PER_DAY: 10,
  MAX_PENDING_NON_CAMPUS: 5,

  // tags 在记录里是 JSON，解析成字符串数组；格式不对返回 null
  readTags(rec) {
    const raw = rec.get("tags")
    if (raw === null || raw === undefined) return []
    let v
    try {
      v = JSON.parse(typeof raw === "string" ? raw : toString(raw))
    } catch (_) {
      return null
    }
    if (v === null) return []
    return Array.isArray(v) ? v : null
  },

  checkTags(rec) {
    const tags = this.readTags(rec)
    if (tags === null || tags.some((t) => typeof t !== "string")) {
      throw new BadRequestError("标签格式不正确，应为文字列表。")
    }
    if (tags.length > 6) throw new BadRequestError("标签最多 6 个。")
    for (const t of tags) {
      if (t.trim().length === 0) throw new BadRequestError("标签不能为空。")
      if ([...t].length > 20) throw new BadRequestError("每个标签最多 20 个字。")
    }
  },
  // 类型 / 文件 / 链接的校验（公开资料和私密资料共用）。返回文件大小（链接为 0）。
  checkUpload(r) {
    const kind = r.getString("kind")
    const files = r.getUnsavedFiles("file")
    const url = r.getString("url").trim()
    if (kind === "link") {
      if (files.length > 0) throw new BadRequestError("链接类资料不能带文件。")
      if (!url) throw new BadRequestError("请填写链接地址。")
      if (!/^https?:\/\/[^\s]+$/i.test(url)) throw new BadRequestError("链接必须以 http:// 或 https:// 开头。")
      return 0
    }
    if (kind === "pdf" || kind === "image" || kind === "html" || kind === "markdown") {
      if (url) throw new BadRequestError("文件类资料不需要填写链接地址。")
      if (files.length !== 1) throw new BadRequestError("请选择 1 个文件。")
      const f = files[0]
      if (f.size > this.MAX_SIZE[kind]) {
        throw new BadRequestError(`文件太大了：${this.KIND_NAME[kind]} 最大 ${this.MAX_SIZE[kind] / MB} MB。`)
      }
      const head = this.head(f, 1024)
      if (kind === "markdown") {
        if (!this.MARKDOWN_EXT.test(f.originalName || f.name || "")) {
          throw new BadRequestError("Markdown 资料请上传 .md、.markdown 或 .txt 文件。")
        }
        if (!this.isUtf8Text(head)) {
          throw new BadRequestError("Markdown 文件需要是 UTF-8 编码的纯文本，请检查后重新上传。")
        }
      } else if (this.sniff(head) !== kind) {
        throw new BadRequestError(`文件内容和所选类型不一致（所选：${this.KIND_NAME[kind]}），请检查后重新上传。`)
      }
      return f.size
    }
    throw new BadRequestError("请选择资料类型。")
  },

  // 私密资料：每人总空间（OPENPH_PRIVATE_QUOTA_MB，默认 200）、总条数、每天条数
  privateQuotaBytes() {
    const mb = parseInt($os.getenv("OPENPH_PRIVATE_QUOTA_MB") || "", 10)
    return (mb > 0 ? mb : 200) * MB
  },
  PRIVATE_MAX_ITEMS: 500,
  PRIVATE_MAX_PER_DAY: 30,

  privateUsage(ownerId) {
    const row = new DynamicModel({ used: 0, count: 0 })
    $app.db()
      .newQuery("SELECT COALESCE(SUM(size), 0) AS used, COUNT(*) AS count FROM private_materials WHERE owner = {:o}")
      .bind({ o: ownerId })
      .one(row)
    return { used: row.used, count: row.count }
  },

  // 圣诞树留言板
  TREE_MAX_LEN: 80,
  TREE_MAX_PER_DAY: 3,
  // 开放：12 月 1 日 – 1 月 1 日（上海时间）。OPENPH_TREE_OPEN=on|off 可强制（测试 / 临时关）
  treeOpen() {
    const force = String($os.getenv("OPENPH_TREE_OPEN") || "").toLowerCase()
    if (force === "on") return true
    if (force === "off") return false
    const d = new Date(Date.now() + 8 * 3600 * 1000)
    const m = d.getUTCMonth() + 1
    return m === 12 || (m === 1 && d.getUTCDate() === 1)
  },

  // 个人圣诞树：12 月 25 日（上海时间）拆开。12 月 1–24 日只能看到有几个彩球。
  // OPENPH_TREE_REVEAL=on|off 可强制
  treeRevealed() {
    // 管理员也可以在后台 openph_kv 里加一行 key = tree_reveal、value = on/off 临时改
    let force = String($os.getenv("OPENPH_TREE_REVEAL") || "").toLowerCase()
    try {
      force = $app.findFirstRecordByData("openph_kv", "key", "tree_reveal").getString("value").toLowerCase() || force
    } catch (_) {}
    if (force === "on") return true
    if (force === "off") return false
    const d = new Date(Date.now() + 8 * 3600 * 1000)
    return !(d.getUTCMonth() === 11 && d.getUTCDate() < 25)
  },
  LETTER_MAX_LEN: 100,
  LETTER_PER_TREE_PER_DAY: 3,   // 同一个人（按当天指纹）给同一棵树
  LETTER_PER_SENDER_PER_DAY: 20,
  LETTER_MAX_PER_TREE: 500,

  shanghaiDay() {
    return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10)
  },

  senderKey(ip) {
    const salt = $app.findFirstRecordByData("openph_kv", "key", "tree_salt").getString("value")
    return $security.sha256(salt + "|" + ip + "|" + this.shanghaiDay()).slice(0, 16)
  },

  TREE_KEY_RE: /^[A-Za-z0-9]{32,64}$/,
  TREES_PER_PLANTER_PER_DAY: 30, // 不登录种树：同一网络（当天指纹）每天最多种几棵。学校共用网络，放宽些

  // 请求里带的本机钥匙（X-Tree-Key），格式不对当作没带
  treeKey(e) {
    const k = String(e.request.header.get("X-Tree-Key") || "")
    return this.TREE_KEY_RE.test(k) ? k : ""
  },
  treeKeyHash(k) {
    return $security.sha256("openph-tree:" + k)
  },

  // 当前请求的主人的树：登录了就按账号找；没登录就按本机钥匙找。没有返回 null
  ownTree(e) {
    const auth = e.auth
    try {
      if (auth && auth.collection().name === "users") return $app.findFirstRecordByData("my_trees", "owner", auth.id)
      const k = this.treeKey(e)
      if (k) return $app.findFirstRecordByData("my_trees", "owner_key", this.treeKeyHash(k))
    } catch (_) {}
    return null
  },

  // 自己树上的某条留言（不是自己的一律 404）
  ownLetter(e) {
    const tree = this.ownTree(e)
    const signedIn = !!e.auth && e.auth.collection().name === "users"
    if (!tree && !signedIn) throw new UnauthorizedError("找不到你的树：请登录，或者用种树的那台设备打开。")
    if (!tree) throw new NotFoundError("没有找到这条留言。")
    let rec
    try {
      rec = $app.findRecordById("tree_letters", e.request.pathValue("id"))
    } catch (_) {
      throw new NotFoundError("没有找到这条留言。")
    }
    if (rec.getString("tree") !== tree.id) throw new NotFoundError("没有找到这条留言。")
    return rec
  },

  MAX_SIZE: { pdf: 20 * MB, image: 5 * MB, html: 2 * MB, markdown: 2 * MB },
  KIND_NAME: { pdf: "PDF", image: "图片", html: "HTML", markdown: "Markdown" },
  MARKDOWN_EXT: /\.(md|markdown|txt)$/i,

  // 校内域名：OPENPH_CAMPUS_DOMAINS，逗号分隔。完整域名匹配（子域名不算），大小写不敏感。
  campusDomains() {
    return String($os.getenv("OPENPH_CAMPUS_DOMAINS") || "")
      .split(",")
      .map((s) => s.trim().toLowerCase().replace(/^@/, ""))
      .filter((s) => s)
  },

  isCampusEmail(email) {
    const e = String(email || "").trim().toLowerCase()
    const at = e.lastIndexOf("@")
    if (at < 1) return false
    return this.campusDomains().indexOf(e.slice(at + 1)) >= 0
  },

  isModerator(auth) {
    return !!auth && auth.collection().name === "users" && auth.getString("role") === "moderator"
  },

  // Asia/Shanghai（UTC+8，无夏令时）当天 0 点对应的 UTC 时间，PocketBase 日期格式
  shanghaiDayStartUTC() {
    const H8 = 8 * 3600 * 1000
    const DAY = 24 * 3600 * 1000
    const start = Math.floor((Date.now() + H8) / DAY) * DAY - H8
    return new Date(start).toISOString().replace("T", " ")
  },

  // 同一邮箱的验证码请求计数，存在 otp_log 表里（服务重启不清零）。
  // 返回 true 表示放行，并记一次；false 表示窗口内已满。
  OTP_WINDOW_MS: 10 * 60 * 1000,
  OTP_MAX_PER_WINDOW: 3,

  pbDate(ms) {
    return new Date(ms).toISOString().replace("T", " ")
  },

  hitOtp(email) {
    const since = this.pbDate(Date.now() - this.OTP_WINDOW_MS)
    const used = $app.countRecords(
      "otp_log",
      $dbx.hashExp({ email: email }),
      $dbx.exp("created > {:since}", { since: since })
    )
    if (used >= this.OTP_MAX_PER_WINDOW) return false
    const rec = new Record($app.findCollectionByNameOrId("otp_log"))
    rec.set("email", email)
    $app.save(rec)
    return true
  },

  // 读文件头部字节
  head(file, n) {
    const r = file.reader.open()
    try {
      return toBytes(r, n)
    } finally {
      r.close()
    }
  },

  // 按文件头判断真实类型：pdf / image / html / null
  sniff(bytes) {
    const b = bytes
    const eq = (off, arr) => arr.every((v, i) => b[off + i] === v)
    if (b.length >= 5 && eq(0, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf" // %PDF-
    if (eq(0, [0xff, 0xd8, 0xff])) return "image" // jpeg
    if (eq(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image" // png
    if (eq(0, [0x47, 0x49, 0x46, 0x38]) && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return "image" // gif
    if (eq(0, [0x52, 0x49, 0x46, 0x46]) && eq(8, [0x57, 0x45, 0x42, 0x50])) return "image" // webp
    // html：不含 NUL，且头部像 HTML
    if (b.length > 0 && b.indexOf(0) < 0) {
      let s = ""
      for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i])
      s = s.replace(/^﻿|^\xEF\xBB\xBF/, "").toLowerCase()
      if (/<\s*(!doctype\s+html|html|head|body|meta|title|script|style|div|p|h[1-6]|a|span|svg)\b/.test(s)) return "html"
    }
    return null
  },

  // Markdown / 纯文本：不能是 PDF 或图片，不含 NUL，并且是合法 UTF-8（只看文件头，末尾被截断的多字节字符不算错）
  isUtf8Text(bytes) {
    const b = bytes
    if (b.length === 0) return false
    const real = this.sniff(b)
    if (real === "pdf" || real === "image") return false
    let i = 0
    while (i < b.length) {
      const c = b[i]
      if (c === 0) return false
      let n = 0
      if (c < 0x80) n = 0
      else if (c >= 0xc2 && c <= 0xdf) n = 1
      else if (c >= 0xe0 && c <= 0xef) n = 2
      else if (c >= 0xf0 && c <= 0xf4) n = 3
      else return false
      if (i + n >= b.length) return true // 头部恰好截在一个字符中间
      for (let k = 1; k <= n; k++) if ((b[i + k] & 0xc0) !== 0x80) return false
      i += n + 1
    }
    return true
  },
}
