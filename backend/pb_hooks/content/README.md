# 从仓库发布资料

把笔记（`.md`）或交互课堂讲解（`.html`）放进这个目录、合并到 `main`，部署后网站的资料库里就会自动出现（或更新）对应条目。不用登录网站，不占每日 10 条的上传名额，也不用审核。

## 怎么写

一个 `.md` 或 `.html` 文件 = 一条资料（单个文件不超过 2 MB）。**文件名（去掉后缀）是这条资料的编号**，只能用小写字母、数字和 `-`，例如 `ap-calc-bc-u6.md` 或 `ap-chem-ch16-class.html`。编号不变，网站上的条目和链接就不变（同一编号不能同时有 `.md` 和 `.html`）。

### 1. Markdown 笔记（`.md`）

文件开头用 `---` 包起来写元数据，后面是正文（Markdown，公式写 LaTeX：`$…$` 行内，`$$…$$` 独立成行）：

```markdown
---
title: AP Calculus BC Unit 6 积分与变化量累积 复习笔记
summary: 一两句话简介（可选，最多 500 字）
curriculum: AP
subject: Math
course: ap-calc-bc
unit: 6
tags: 笔记, 复习
---

# 正文从这里开始
```

### 2. 交互 HTML 讲义（`.html`）

文件开头用 HTML 注释包裹 `---` 元数据（本地用浏览器直接打开不受影响；同步进资料库时会自动剥离这段注释），后面是完整 HTML 正文。阅读器会在沙盒 iframe 中运行，并自动把常见 CDN 的 KaTeX / Marked 替换为本站内联副本：

```html
<!--
---
title: Ch16 酸碱平衡、pH与质子传递
summary: AP Chemistry Ch16 课堂讲解：pH 对数速算、强弱酸碱、ICE 表与质子传递。
curriculum: AP
subject: Chemistry
course: ap-chem
unit: 8
tags: 课堂讲解
---
-->
<!doctype html>
<html lang="zh-CN">
...
```

| 字段 | 必填 | 说明 |
| :--- | :--- | :--- |
| `title` | 是 | 标题，最多 80 字 |
| `curriculum` | 是 | `IB` / `AP` / `A-Level` / `通用` |
| `subject` | 是 | 学科，和网站上一致，例如 `Math`、`Physics` |
| `course` + `unit` | 否，要写就一起写 | 课程编号（`web/assets/study-data.js` 里的 `id`，如 `ap-calc-bc`）和 Unit 数字；资料会出现在该课程该 Unit 的页面里 |
| `summary` | 否 | 简介 |
| `tags` | 否 | 逗号分隔，最多 6 个（课程/Unit 那个也算一个），每个最多 20 字 |

## 更新与下架

- **更新**：直接改文件内容再合并。原条目换成新内容，链接和浏览数不变。
- **下架**：删除文件再合并，条目会被下架；以后同名文件再加回来会自动恢复。
- 改动在部署后几秒到十分钟内出现在网站上（后端每次重启和每 10 分钟各同步一次）。
- 文件有问题（缺字段、格式不对）会被跳过，日志里写原因（`~/openph-backend/logs/pocketbase.log`，搜 `content-sync`），不影响其他文件和网站。
- 网站上由审核员手动下架的条目，文件没改动就不会被恢复。

资料由「openPH 资料组」账号发布。仓库是公开的，不要在这里写邮箱、手机号等隐私信息。
