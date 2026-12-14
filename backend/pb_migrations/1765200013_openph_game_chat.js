/// <reference path="../pb_data/types.d.ts" />
// 为五子棋和四子棋房间增加 chat 字段（JSON 数组，保存最近 60 条双方对局聊天消息）。
migrate((app) => {
  for (const name of ["gomoku_rooms", "connect4_rooms"]) {
    const col = app.findCollectionByNameOrId(name)
    if (!col.fields.getByName("chat")) {
      col.fields.add(new JSONField({ name: "chat", maxSize: 32768 }))
      app.save(col)
    }
  }
}, (app) => {
  for (const name of ["gomoku_rooms", "connect4_rooms"]) {
    try {
      const col = app.findCollectionByNameOrId(name)
      const f = col.fields.getByName("chat")
      if (f) {
        col.fields.removeById(f.id)
        app.save(col)
      }
    } catch (_) {}
  }
})
