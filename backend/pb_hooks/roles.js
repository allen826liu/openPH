// 设置审核员用的小工具（模块，不是钩子文件）

module.exports = {
  // 邮箱只显示开头和域名，名单页够认人就行
  maskEmail(email) {
    const s = String(email || "")
    const at = s.lastIndexOf("@")
    if (at < 1) return ""
    const name = s.slice(0, at)
    return (name.length <= 2 ? name[0] : name.slice(0, 2)) + "***" + s.slice(at)
  },

  userOut(u, meId) {
    return {
      id: u.id,
      name: u.getString("name"),
      email: this.maskEmail(u.getString("email")),
      avatar: u.getString("avatar"),
      campus: u.getBool("campus"),
      role: u.getString("role") || "user",
      me: u.id === meId,
    }
  },

  // 输入可以是邮箱、个人主页链接（me.html?u=xxx）或用户 id
  findTarget(raw) {
    const s = raw.trim()
    if (!s) throw new BadRequestError("请填写对方的邮箱或个人主页链接。")
    if (s.length > 300) throw new BadRequestError("输入太长了。")
    if (s.indexOf("@") >= 0 && !/[?&]u=/.test(s)) {
      try {
        return $app.findAuthRecordByEmail("users", s.toLowerCase())
      } catch (_) {
        throw new NotFoundError("这个邮箱还没有注册。请对方先用这个邮箱登录一次 openPH。")
      }
    }
    const m = /[?&]u=([A-Za-z0-9]+)/.exec(s)
    const id = m ? m[1] : s
    if (!/^[A-Za-z0-9]{1,30}$/.test(id)) throw new BadRequestError("请填写对方的邮箱或个人主页链接。")
    try {
      return $app.findRecordById("users", id)
    } catch (_) {
      throw new NotFoundError("没有找到这个用户。")
    }
  },
}
