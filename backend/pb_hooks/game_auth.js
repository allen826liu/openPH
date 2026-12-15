// 课间小憩联机游戏统一身份解析：已登录用 OpenPH 账号，未登录用浏览器游客标识（X-OpenPH-Guest）。
// 仅存哈希后的游客 key，不存明文 token，不要求登录。

const GUEST_RE = /^[A-Za-z0-9_-]{16,48}$/

module.exports = {
  sanitizeName(raw, fallback) {
    const s = String(raw || "").replace(/\s+/g, " ").trim()
    if (!s) return fallback || "棋友"
    return [...s].slice(0, 20).join("")
  },

  resolvePlayer(e, rawName) {
    const auth = e.auth
    if (auth && auth.collection().name === "users") {
      const name = this.sanitizeName(auth.getString("name"), "同学")
      return {
        key: "u:" + auth.id,
        userId: auth.id,
        isGuest: false,
        name: name,
      }
    }
    let tok = ""
    try {
      tok = String(e.request.header.get("X-OpenPH-Guest") || "").trim()
    } catch (_) {}
    if (!GUEST_RE.test(tok)) {
      throw new BadRequestError("无法识别浏览器身份，请允许本地存储或先登录账号。")
    }
    const hash = $security.sha256("openph-guest|" + tok).slice(0, 24)
    return {
      key: "g:" + hash,
      userId: "",
      isGuest: true,
      name: this.sanitizeName(rawName, "棋友"),
    }
  },
}
