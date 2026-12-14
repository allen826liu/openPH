/// <reference path="../pb_data/types.d.ts" />
// 个人圣诞树可以不登录就种：树记在种树那台设备的浏览器里。
// - owner 改成可空：不登录种的树没有 owner，靠 owner_key 认主人。
// - owner_key：浏览器里那把随机钥匙的 sha256，钥匙本身只在浏览器里。登录后认领到账号时清空。
// - planter：种树人当天的匿名指纹（和留言限流同一种算法），只用来限制同一网络每天种树的数量。
// owner 的唯一索引改成只管非空值（不登录的树都没有 owner）。
migrate((app) => {
  const c = app.findCollectionByNameOrId("my_trees")
  c.fields.getByName("owner").required = false
  c.fields.add(new TextField({ name: "owner_key", max: 64, hidden: true }))
  c.fields.add(new TextField({ name: "planter", max: 32, hidden: true }))
  c.indexes = [
    "CREATE UNIQUE INDEX idx_my_trees_slug ON my_trees (slug)",
    "CREATE UNIQUE INDEX idx_my_trees_owner ON my_trees (owner) WHERE owner != ''",
    "CREATE UNIQUE INDEX idx_my_trees_owner_key ON my_trees (owner_key) WHERE owner_key != ''",
    "CREATE INDEX idx_my_trees_planter ON my_trees (planter, created)",
  ]
  app.save(c)
}, (app) => {
  // 回滚：没有主人的树（连同留言）删掉，再恢复成 owner 必填
  const anon = app.findRecordsByFilter("my_trees", "owner = ''", "", 0, 0)
  for (const r of anon) app.delete(r)
  const c = app.findCollectionByNameOrId("my_trees")
  c.fields.getByName("owner").required = true
  c.fields.removeByName("owner_key")
  c.fields.removeByName("planter")
  c.indexes = [
    "CREATE UNIQUE INDEX idx_my_trees_slug ON my_trees (slug)",
    "CREATE UNIQUE INDEX idx_my_trees_owner ON my_trees (owner)",
  ]
  app.save(c)
})
