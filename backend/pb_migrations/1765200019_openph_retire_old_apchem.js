/// <reference path="../pb_data/types.d.ts" />
// 一次性：下架已被仓库同步接管的 8 条旧版 AP Chemistry 网页手动上传资料（保留记录不删除，仅改为 removed）。
//   - 旧 Markdown 笔记（2 条）：Unit 7 (Ch15)、Unit 8 (Ch16 定性部分)
//   - 旧课堂讲解 HTML（6 条）：Ch03 / Ch04 / Ch05 / Ch15 / Ch19 / Ch20
// 记录不存在（如全新测试库）或已带 source（仓库条目）时什么也不做。
migrate((app) => {
  const ids = [
    "dtgwr7hjlws417r", // AP Chemistry · Unit 7 化学平衡 复习笔记（旧）
    "d4usq2cxmt3mbbv", // AP Chemistry · Unit 8 酸和碱 复习笔记（旧）
    "ovp1vdxiguij24l", // Ch03 课堂讲解（旧）
    "429e87ursngu64o", // Ch04 课堂讲解（旧）
    "sa09k6r71zf29bt", // Ch05 课堂讲解（旧）
    "ap8yz2pvuzllvro", // Ch15 课堂讲解（旧）
    "o1xlhzyiyat297v", // Ch19 课堂讲解（旧）
    "kus9dg0hx5wbol1", // Ch20 课堂讲解（旧）
  ]
  for (const id of ids) {
    let rec = null
    try {
      rec = app.findRecordById("materials", id)
    } catch (_) {
      continue
    }
    if (!rec || rec.getString("source") || rec.getString("status") === "removed") continue
    rec.set("status", "removed")
    app.save(rec)
  }
}, (app) => {
})
