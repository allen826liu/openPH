/// <reference path="../pb_data/types.d.ts" />
// 个人圣诞树（my_trees / tree_letters）。集合说明见 pb_migrations/1765200009_openph_my_trees.js。

// ---------------- 种树：一人一棵，链接码由服务端生成 ----------------
onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const lib = require(`${__hooks}/lib.js`)
  const auth = e.auth
  if (!auth || auth.collection().name !== "users") throw new UnauthorizedError("请先登录再种树。")
  if (!lib.treeOpen()) throw new ForbiddenError("圣诞树功能已下架。")
  if ($app.countRecords("my_trees", $dbx.hashExp({ owner: auth.id })) > 0) {
    throw new BadRequestError("你已经有一棵树了。")
  }
  const r = e.record
  const title = r.getString("title").replace(/\s+/g, " ").trim()
  if ([...title].length > 20) throw new BadRequestError("树的名字最多 20 个字。")
  r.set("title", title)
  r.set("owner", auth.id)
  r.set("slug", $security.randomStringWithAlphabet(10, "abcdefghijkmnpqrstuvwxyz23456789"))
  r.set("accepting", true)
  e.next()
}, "my_trees")

onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.treeOpen()) throw new ForbiddenError("圣诞树功能已下架。")
  const r = e.record
  const o = r.original()
  for (const f of ["owner", "slug"]) {
    if (String(r.get(f)) !== String(o.get(f))) throw new ForbiddenError("链接不能修改。")
  }
  const title = r.getString("title").replace(/\s+/g, " ").trim()
  if ([...title].length > 20) throw new BadRequestError("树的名字最多 20 个字。")
  r.set("title", title)
  e.next()
}, "my_trees")

// ---------------- 审核员：只能改被举报留言的 status ----------------
onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const r = e.record
  const o = r.original()
  for (const f of ["tree", "text", "from_name", "color", "reported"]) {
    if (String(r.get(f)) !== String(o.get(f))) throw new ForbiddenError("留言内容不能修改，只能撤下。")
  }
  e.next()
}, "tree_letters")

// ---------------- 公开：凭链接看一棵树（只有名字和彩球数） ----------------
routerAdd("GET", "/api/openph/trees/{slug}", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  let tree
  try {
    tree = $app.findFirstRecordByData("my_trees", "slug", e.request.pathValue("slug"))
  } catch (_) {
    throw new NotFoundError("没有找到这棵树，链接可能不完整。")
  }
  const rows = $app.findRecordsByFilter("tree_letters", "tree = {:t} && status = 'visible'", "created", 0, 0, { t: tree.id })
  const own = lib.ownTree(e)
  const mine = !!own && own.id === tree.id
  return e.json(200, {
    title: tree.getString("title"),
    accepting: tree.getBool("accepting"),
    open: lib.treeOpen(),
    revealed: lib.treeRevealed(),
    mine: mine,
    // 只给颜色和 id（排序、画彩球用），不给内容
    balls: rows.map((x) => ({ id: x.id, color: x.getString("color") })),
  })
})

// ---------------- 公开：给某棵树留言（不用登录） ----------------
routerAdd("POST", "/api/openph/trees/{slug}/letters", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.treeOpen()) throw new ForbiddenError("圣诞树功能已下架。")
  let tree
  try {
    tree = $app.findFirstRecordByData("my_trees", "slug", e.request.pathValue("slug"))
  } catch (_) {
    throw new NotFoundError("没有找到这棵树，链接可能不完整。")
  }
  if (!tree.getBool("accepting")) throw new ForbiddenError("这棵树的主人暂时不收留言了。")

  const body = e.requestInfo().body || {}
  const text = String(body.text || "").replace(/\s+/g, " ").trim()
  const fromName = String(body.from_name || "").replace(/\s+/g, " ").trim()
  const color = String(body.color || "")
  if (!text) throw new BadRequestError("写点什么再挂上去吧。")
  if ([...text].length > lib.LETTER_MAX_LEN) throw new BadRequestError(`一句话最多 ${lib.LETTER_MAX_LEN} 个字。`)
  if ([...fromName].length > 20) throw new BadRequestError("署名最多 20 个字。")
  if (["red", "gold", "blue", "coral", "cream"].indexOf(color) < 0) throw new BadRequestError("请选一个彩球颜色。")

  const key = lib.senderKey(e.realIP())
  const dayStart = lib.shanghaiDayStartUTC()
  const toThis = $app.countRecords("tree_letters", $dbx.exp("tree = {:t} AND sender_key = {:k} AND created >= {:d}", { t: tree.id, k: key, d: dayStart }))
  if (toThis >= lib.LETTER_PER_TREE_PER_DAY) {
    throw new TooManyRequestsError(`今天已经给这棵树挂了 ${lib.LETTER_PER_TREE_PER_DAY} 句，明天再来吧。`)
  }
  const total = $app.countRecords("tree_letters", $dbx.exp("sender_key = {:k} AND created >= {:d}", { k: key, d: dayStart }))
  if (total >= lib.LETTER_PER_SENDER_PER_DAY) {
    throw new TooManyRequestsError("今天挂得太多了，明天再来吧。")
  }
  if ($app.countRecords("tree_letters", $dbx.hashExp({ tree: tree.id })) >= lib.LETTER_MAX_PER_TREE) {
    throw new BadRequestError("这棵树已经挂满了。")
  }

  const rec = new Record($app.findCollectionByNameOrId("tree_letters"))
  rec.set("tree", tree.id)
  rec.set("text", text)
  rec.set("from_name", fromName)
  rec.set("color", color)
  rec.set("sender_key", key)
  rec.set("reported", false)
  rec.set("status", "visible")
  $app.save(rec)
  return e.json(200, { id: rec.id, color: color })
})

// ---------------- 主人：我的树和留言（25 日前不给内容） ----------------
routerAdd("GET", "/api/openph/mytree", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const auth = e.auth
  const signedIn = !!auth && auth.collection().name === "users"
  if (!signedIn && !lib.treeKey(e)) throw new UnauthorizedError("请先登录。")
  const tree = lib.ownTree(e)
  if (!tree) return e.json(200, { tree: null, open: lib.treeOpen(), revealed: lib.treeRevealed() })
  const revealed = lib.treeRevealed()
  const rows = $app.findRecordsByFilter("tree_letters", "tree = {:t} && status = 'visible'", "created", 0, 0, { t: tree.id })
  return e.json(200, {
    open: lib.treeOpen(),
    revealed: revealed,
    // local: 这棵树只记在这台设备上（没绑账号）
    tree: { id: tree.id, slug: tree.getString("slug"), title: tree.getString("title"), accepting: tree.getBool("accepting"), local: !tree.getString("owner") },
    letters: rows.map((x) => revealed
      ? { id: x.id, color: x.getString("color"), text: x.getString("text"), from_name: x.getString("from_name"), reported: x.getBool("reported"), created: x.getString("created") }
      : { id: x.id, color: x.getString("color") }),
  })
})

// ---------------- 种树：登录了就绑账号；没登录就生成一把本机钥匙 ----------------
routerAdd("POST", "/api/openph/mytree", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.treeOpen()) throw new ForbiddenError("圣诞树功能已下架。")
  const auth = e.auth
  const signedIn = !!auth && auth.collection().name === "users"
  if (lib.ownTree(e)) throw new BadRequestError("你已经有一棵树了。")
  const body = e.requestInfo().body || {}
  const title = String(body.title || "").replace(/\s+/g, " ").trim()
  if ([...title].length > 20) throw new BadRequestError("树的名字最多 20 个字。")

  const planter = lib.senderKey(e.realIP())
  let key = ""
  const rec = new Record($app.findCollectionByNameOrId("my_trees"))
  if (signedIn) {
    rec.set("owner", auth.id)
  } else {
    const today = $app.countRecords("my_trees", $dbx.exp("planter = {:p} AND created >= {:d}", { p: planter, d: lib.shanghaiDayStartUTC() }))
    if (today >= lib.TREES_PER_PLANTER_PER_DAY) throw new TooManyRequestsError("今天这个网络种的树太多了，登录后再种，或者明天再来。")
    key = $security.randomString(40)
    rec.set("owner_key", lib.treeKeyHash(key))
  }
  rec.set("planter", planter)
  rec.set("title", title)
  rec.set("slug", $security.randomStringWithAlphabet(10, "abcdefghijkmnpqrstuvwxyz23456789"))
  rec.set("accepting", true)
  $app.save(rec)
  return e.json(200, { key: key, tree: { id: rec.id, slug: rec.getString("slug"), title: title, accepting: true, local: !signedIn } })
})

// ---------------- 改树：收不收留言（登录或本机钥匙都行） ----------------
routerAdd("PATCH", "/api/openph/mytree", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.treeOpen()) throw new ForbiddenError("圣诞树功能已下架。")
  const tree = lib.ownTree(e)
  if (!tree) throw new UnauthorizedError("找不到你的树：请登录，或者用种树的那台设备打开。")
  const body = e.requestInfo().body || {}
  if (typeof body.accepting === "boolean") tree.set("accepting", body.accepting)
  $app.save(tree)
  return e.json(200, { accepting: tree.getBool("accepting") })
})

// ---------------- 登录后把本机的树认领到账号（账号已经有树就不动） ----------------
routerAdd("POST", "/api/openph/mytree/claim", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.treeOpen()) throw new ForbiddenError("圣诞树功能已下架。")
  const auth = e.auth
  if (!auth || auth.collection().name !== "users") throw new UnauthorizedError("请先登录。")
  const k = lib.treeKey(e)
  if (!k) throw new BadRequestError("没有本机的树。")
  let tree
  try {
    tree = $app.findFirstRecordByData("my_trees", "owner_key", lib.treeKeyHash(k))
  } catch (_) {
    return e.json(200, { claimed: false, reason: "gone" })
  }
  if ($app.countRecords("my_trees", $dbx.hashExp({ owner: auth.id })) > 0) {
    return e.json(200, { claimed: false, reason: "has_tree" })
  }
  tree.set("owner", auth.id)
  tree.set("owner_key", "")
  $app.save(tree)
  return e.json(200, { claimed: true })
})

routerAdd("DELETE", "/api/openph/mytree/letters/{id}", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const rec = lib.ownLetter(e)
  $app.delete(rec)
  return e.noContent(204)
})

routerAdd("POST", "/api/openph/mytree/letters/{id}/report", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.treeOpen()) throw new ForbiddenError("圣诞树功能已下架。")
  if (!lib.treeRevealed()) throw new BadRequestError("拆开之后才能举报。")
  const rec = lib.ownLetter(e)
  rec.set("reported", true)
  $app.save(rec)
  return e.json(200, { reported: true })
})
