/// <reference path="../pb_data/types.d.ts" />
// role_log：网站上「设置审核员」的操作记录（谁、把谁、设为 / 取消、什么时候）。
// 只给服务端钩子读写：API 规则全部为 null。审核员通过 /api/openph/moderators 看最近的记录。
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  const log = new Collection({
    type: "base",
    name: "role_log",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
  })
  // 账号删除后关联会变空，所以另存一份当时的昵称
  log.fields.add(new RelationField({ name: "actor", collectionId: users.id, maxSelect: 1, cascadeDelete: false }))
  log.fields.add(new TextField({ name: "actor_name", max: 24 }))
  log.fields.add(new RelationField({ name: "target", collectionId: users.id, maxSelect: 1, cascadeDelete: false }))
  log.fields.add(new TextField({ name: "target_name", max: 24 }))
  log.fields.add(new SelectField({ name: "action", required: true, maxSelect: 1, values: ["add", "remove"] }))
  log.fields.add(new AutodateField({ name: "created", onCreate: true }))
  log.indexes = ["CREATE INDEX idx_role_log_created ON role_log (created)"]
  app.save(log)
}, (app) => {
  try {
    app.delete(app.findCollectionByNameOrId("role_log"))
  } catch (_) {}
})
