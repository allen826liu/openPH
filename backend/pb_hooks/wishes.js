// 意见（许愿池）共用逻辑。模块，不是钩子文件：在 handler 里 require(`${__hooks}/wishes.js`)。

module.exports = {
  MAX_PER_DAY: 3,
  ANON_RE: /^[A-Za-z0-9_-]{16,40}$/,

  newId() {
    return $security.randomStringWithAlphabet(15, "abcdefghijklmnopqrstuvwxyz0123456789")
  },

  // 投票人编号只存哈希：登录用户按账号（换设备也算同一票），没登录按浏览器里的匿名编号。
  userVoter(userId) {
    return "u" + $security.sha256("openph:wish:u:" + userId).slice(0, 24)
  },
  anonVoter(anon) {
    return "a" + $security.sha256("openph:wish:a:" + anon).slice(0, 24)
  },
  validAnon(anon) {
    return this.ANON_RE.test(String(anon || ""))
  },

  isUser(auth) {
    return !!auth && auth.collection().name === "users"
  },

  now() {
    return new Date().toISOString().replace("T", " ")
  },

  findVote(wishId, voter) {
    const rows = arrayOf(new DynamicModel({ id: "", verified: false }))
    $app.db()
      .newQuery("SELECT id, verified FROM wish_votes WHERE wish = {:w} AND voter = {:v} LIMIT 1")
      .bind({ w: wishId, v: voter })
      .all(rows)
    return rows.length ? rows[0] : null
  },

  addVote(wishId, voter, verified) {
    $app.db()
      .newQuery(
        "INSERT OR IGNORE INTO wish_votes (id, wish, voter, verified, created) VALUES ({:id}, {:w}, {:v}, {:ver}, {:c})"
      )
      .bind({ id: this.newId(), w: wishId, v: voter, ver: verified ? 1 : 0, c: this.now() })
      .execute()
  },

  deleteVote(wishId, voter) {
    $app.db().newQuery("DELETE FROM wish_votes WHERE wish = {:w} AND voter = {:v}").bind({ w: wishId, v: voter }).execute()
  },

  // 重新数票，写回 wishes，返回 { verified_votes, anon_votes }
  recount(wishId) {
    const db = $app.db()
    const n = arrayOf(new DynamicModel({ ver: 0, anon: 0 }))
    db.newQuery(
      "SELECT COALESCE(SUM(CASE WHEN verified THEN 1 ELSE 0 END), 0) AS ver, " +
        "COALESCE(SUM(CASE WHEN verified THEN 0 ELSE 1 END), 0) AS anon FROM wish_votes WHERE wish = {:w}"
    )
      .bind({ w: wishId })
      .all(n)
    const ver = n.length ? n[0].ver : 0
    const anon = n.length ? n[0].anon : 0
    db.newQuery("UPDATE wishes SET verified_votes = {:ver}, anon_votes = {:anon} WHERE id = {:w}")
      .bind({ ver: ver, anon: anon, w: wishId })
      .execute()
    return { verified_votes: ver, anon_votes: anon }
  },

  // 把这个浏览器以前没登录时投的票并到账号上（登录后调用一次）。返回涉及的意见 id。
  claim(anon, userVoter, verified) {
    const av = this.anonVoter(anon)
    const rows = arrayOf(new DynamicModel({ wish: "" }))
    $app.db().newQuery("SELECT wish FROM wish_votes WHERE voter = {:v}").bind({ v: av }).all(rows)
    const ids = []
    for (let i = 0; i < rows.length; i++) {
      const w = rows[i].wish
      this.deleteVote(w, av)
      this.addVote(w, userVoter, verified)
      this.recount(w)
      ids.push(w)
    }
    return ids
  },
}
