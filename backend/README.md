# openPH 后端（PocketBase 0.40.6）

阶段 1：只在本地跑。数据表、权限、钩子、本地发信、冒烟测试都在这里。设计见 `../docs/plans/2026-12-08-openph-platform-backend.md`。

```
backend/
├─ bin/pocketbase        二进制（不进 git，版本 0.40.6）
├─ pb_migrations/        JS 迁移：应用设置、users 扩展、materials 表、private_materials 表
├─ pb_hooks/             JS 钩子：校内认证 / 注册发码 / 上传校验 / 限额 / 审核记录 / 浏览数
├─ dev.sh                本地一键启动
├─ config.example.json   配置项说明（config.json 由 dev.sh 自动生成，不进 git）
└─ tests/                run.sh + smoke.mjs（npm test）
```

## 本地启动

```bash
cd backend
./dev.sh
```

- 站点（前端 `../web` 由 PocketBase 直接托管）：http://127.0.0.1:8090
- 管理后台 / 审核台：http://127.0.0.1:8090/_/ ，账号密码在 `backend/config.json`（第一次运行时自动生成）
- 收验证码邮件（Mailpit）：http://127.0.0.1:8025
- 本地校内域名默认 `campus.test`：用 `xxx@campus.test` 注册就是校内认证账号

dev.sh 会先 `superuser upsert` 再 `serve`（所以不会弹出 PocketBase 的安装页），然后起 Mailpit 和 PocketBase。Ctrl+C 一起退出。

**设 moderator**：已经是审核员的人在网站上打开「管理审核员」（`admins.html`，头像菜单里）输入对方邮箱或个人主页链接即可；接口 `GET/POST /api/openph/moderators`（只给审核员，不能改自己，操作记到 `role_log`）。第一个审核员仍需在后台 `users` 表里把 `role` 改成 `moderator`。审核资料：后台 `materials` 筛 `status = "pending"`，或用 moderator 账号通过 API 改 status。

## 跑测试

```bash
cd backend
npm install
npm test
```

`tests/run.sh` 用临时数据目录 + 另外的端口（PocketBase 18091、Mailpit SMTP 11025 / 网页 18025，可用 `TEST_PB_PORT` / `TEST_SMTP_PORT` / `TEST_MAIL_PORT` 改）起一套独立服务，先建好一次性 superuser，再跑 `tests/smoke.mjs`，结束后清理，不碰 `pb_data/`。测试里关闭了内置的按 IP 限流（同一 IP 要注册很多账号），其它规则全开。

## 前端调用约定

SDK：`pocketbase@0.28.1`。`pb = new PocketBase(location.origin)`（本地 8090 同源）。错误是 `ClientResponseError`，`err.status` 是 HTTP 状态码，**`err.response.message` 就是可直接显示的中文提示**（`err.message` 同样是它）。

### 注册 / 登录（同一个流程，不设密码）

0.40 原生支持：邮箱不存在时钩子会先建号再发码，所以**不需要自定义的 request-code 接口**，注册和登录完全一样：

```js
const { otpId } = await pb.collection("users").requestOTP(email)   // 1. 发码（新邮箱自动注册）
// 用户在邮箱里收到 6 位码，10 分钟内有效
const auth = await pb.collection("users").authWithOTP(otpId, code) // 2. 登录；SDK 自动保存登录状态
// auth.record 是用户；pb.authStore.isValid / pb.authStore.record 判断是否登录
```

- 对不存在的邮箱也会返回 `otpId`（PocketBase 防止探测邮箱是否注册），所以**不能靠这一步判断是新用户**；是否新用户看登录后 `record.name === ""`（没昵称就弹「设置昵称」）。
- 登录保持 30 天；`pb.collection("users").authRefresh()` 续期；退出 `pb.authStore.clear()`。
- 错误：邮箱格式不对 → 400；同一邮箱 10 分钟内第 4 次 → 429「这个邮箱请求验证码太频繁了…」；同一 IP 一分钟超过 3 次 → 429 `Too Many Requests.`（内置限流，英文，前端自己写中文提示）；验证码错/过期 → 400。
- 登录后 `record.campus` 是校内认证，`record.role` 是 `user`/`moderator`。

### 用户

| 操作 | 调用 |
|---|---|
| 看某人（公开） | `pb.collection("users").getOne(id)`（不含邮箱；没有公开列表） |
| 改自己的昵称/简介/年级/头像 | `pb.collection("users").update(id, formData或对象)`。字段：`name ≤24`、`bio ≤200`、`grade`（G9/G10/G11/G12/teacher/alumni/other 或空）、`avatar`（jpeg/png/webp ≤1MB） |
| 头像地址 | `pb.files.getURL(user, user.avatar, { thumb: "100x100" })` |
| 删除自己的账号 | `pb.collection("users").delete(id)`（其资料会级联删除） |

改 `campus`/`role`/`email`/`emailVisibility` 一律失败。

### 资料（`materials`）

字段：`title(≤80)` `summary(≤500)` `kind(pdf|image|link|html|markdown)` `file` `url` `curriculum(IB|AP|A-Level|通用)` `subject` `tags(JSON 字符串数组，≤6 个、每个≤20 字)` `author` `status(pending|approved|rejected|removed)` `reject_reason` `reviewed_by` `reviewed_at` `views` `created` `updated`。

- **上传**：`pb.collection("materials").create(formData)`，formData 里放 `title/kind/curriculum/subject/summary/tags(JSON.stringify)` 以及 `file`（pdf/image/html/markdown）或 `url`（link）。返回的 `status` 告诉你「已公开」(`approved`) 还是「等待审核」(`pending`)。
  - 规则：普通账号 PDF/图片/链接 → `pending`，HTML → 403「只有校内认证账号可以上传 HTML 资料」；校内账号 PDF/图片/链接/Markdown → `approved`，HTML → `pending`。Markdown 和 PDF 一样，普通账号 → `pending`。
  - 客户端传的 `status/author/views/reviewed_*/reject_reason` 一律被覆盖。
  - 校验失败 400：文件内容必须和 `kind` 一致（按文件头判断，不看扩展名；图片 jpeg/png/gif/webp）；大小 PDF ≤20MB、图片 ≤5MB、HTML ≤2MB、Markdown ≤2MB；Markdown 只收 .md/.markdown/.txt，必须是 UTF-8 纯文本；link 的 url 必须 http(s)；文件类不能带 url，link 不能带文件。
  - 限额 429：每个账号每天（Asia/Shanghai 自然日）最多 10 条（含已删除的）；非校内账号同时 pending 最多 5 条。
- **列表/详情**：`getList(page, perPage, { filter, sort: "-created", expand: "author" })`。未登录只返回 `approved`；登录者额外能看到自己的所有状态；moderator 看到全部。「我的上传历史」：`filter: 'author = "<me>"'`。
- **文件地址**：`pb.files.getURL(record, record.file)`（HTML 资料阶段 2 会走独立子域名）。
- **作者修改**：`pending` 时可改 `title/summary/tags/curriculum/subject`；任何状态可 `update(id, { status: "removed" })`（这就是「删除」），不能改成别的状态，也不能复活；其它字段不可改。违规 403/400/404（规则拦截时是 404）。
- **没有 DELETE**：真删只有 superuser。
- **浏览数**：`fetch("/api/openph/materials/<id>/view", { method: "POST" })` → `{ views }`；只对 approved 生效，其它返回 404（不需要登录）。
- **moderator**：可改任何字段；改 `status` 时服务端自动写 `reviewed_by`（本人）和 `reviewed_at`，不能伪造；驳回时可同时写 `reject_reason`，作者能看到。

### 私密资料（`private_materials`）

只有上传者本人能看；同一个账号换设备登录也能看。不进资料库、不审核、不计浏览数，moderator 也看不到（superuser 和能登服务器的人除外）。

字段：`title(≤80)` `summary(≤500)` `kind(pdf|image|link|html|markdown)` `file(protected)` `url` `subject` `tags` `owner` `size` `created` `updated`。

- **保存**：`pb.collection("private_materials").create(formData)`。文件校验和公开资料一样（共用 `lib.checkUpload`）；任何账号都能存，包括 HTML（只有本人在沙盒里打开）。`owner` 和 `size` 由服务端写，客户端传的会被覆盖。
- **限额**：每人总空间 `OPENPH_PRIVATE_QUOTA_MB`（默认 200 MB），超出 400；最多 500 条；每天 30 条（429）。不占公开上传的每日 10 条额度。
- **列表/详情/修改/删除**：规则都是 `owner = 本人`，别人请求一律 404。可改 `title/summary/subject/tags`，其它字段 403。DELETE 是真删，文件一起删掉。
- **文件**：`file` 是 protected，下载要带本人的 token：`pb.files.getURL(rec, rec.file, { token: await pb.files.getToken() })`。没有 token 或用别人的 token 都打不开。
- **用量**：`GET /api/openph/private/usage`（要登录）→ `{ used, count, quota, maxItems }`，单位字节。
- 删除账号时私密资料级联删除。

### 圣诞树留言板（`tree_notes`）

字段：`text(≤80)` `color(red|gold|blue|coral|cream)` `anonymous` `display_name` `status(visible|removed)` `created` `updated`；`author`、`removed_by` 是 hidden 字段，API 不返回，也不能被普通用户拿来过滤，匿名留言反查不到人。

- **开放时间**：每年 12 月 1 日到 1 月 1 日（上海时间），其余时间创建返回 403，只能看。`OPENPH_TREE_OPEN=on|off` 可强制。
- **留言**：登录后 `create({ text, color, anonymous })`，直接上树。`author`、`display_name`（只用昵称，不用邮箱前缀；匿名为空）、`status` 由服务端写。每人每天 3 条（429）。
- **列表**：`getFullList({ sort: "-created" })`，所有人只看到 `visible`，moderator 也能看到 `removed`。
- **删除**：作者本人 DELETE（真删）。moderator 只能把 `status` 改成 `removed` / `visible`，不能改内容。
- **我挂的**：`GET /api/openph/tree/mine`（要登录）→ `{ ids, open }`；`GET /api/openph/tree/status` → `{ open }`。

### 个人圣诞树（`my_trees` / `tree_letters`）

- **种树**：登录用户一人一棵（`my_trees`）。链接码 `slug` 由钩子随机生成（10 位小写字母和数字），不含账号信息；只能改 `title` 和 `accepting`。
- **不登录也能种**：`POST /api/openph/mytree` 不带登录时生成一把随机钥匙返回给浏览器（存在 localStorage），库里只存 `owner_key = sha256(钥匙)`，`owner` 为空。之后的主人接口（看树、开关收留言 `PATCH /api/openph/mytree`、删 / 举报留言）都可以用请求头 `X-Tree-Key` 代替登录。同一网络（当天指纹 `planter`）每天最多种 30 棵。
- **认领**：登录后前端调 `POST /api/openph/mytree/claim`（带钥匙），账号还没有树就把本机的树绑到账号并作废钥匙；账号已经有树就不动（返回 `reason: "has_tree"`）。
- **留言不用登录**：`POST /api/openph/trees/{slug}/letters`，`{ text ≤100, from_name ≤20, color }`。集合本身不能直接创建。
- **限流**：按「随机盐 + IP + 上海日期」的 sha256 前 16 位（`sender_key`，隐藏字段）计数：同一人一天给同一棵树最多 3 句、给所有树最多 20 句；一棵树最多 500 句。盐存在 `openph_kv`（`key = tree_salt`），第二天指纹就对不上，不能反查 IP。
- **谁能看**：`GET /api/openph/trees/{slug}` 公开，只给树名和彩球颜色。`GET /api/openph/mytree` 只给主人；**12 月 25 日（上海时间）之前不返回内容**。留言的人只在自己设备的 localStorage 里记得自己写了什么。
- **删除、举报**：主人 `DELETE /api/openph/mytree/letters/{id}`、`POST …/{id}/report`（拆开后才能举报）。审核员通过集合规则只看得到 `reported = true` 的留言，只能改 `status`。
- **拆开时间**：`OPENPH_TREE_REVEAL=on|off` 可强制；也可以在后台 `openph_kv` 加一行 `key = tree_reveal`、`value = on/off` 临时改，优先于环境变量。

### 错误格式

`{ "status": 429, "message": "今天已经上传了 10 条资料…", "data": {} }`。字段级校验（标题过长等）是 `data.<字段>.message`（PocketBase 英文），自定义校验是顶层 `message`（中文）。

## 环境变量

| 变量 | 默认 | 说明 |
|---|---|---|
| `OPENPH_TREE_OPEN` | 空（按日期） | `on` / `off` 强制打开或关闭圣诞树留言 |
| `OPENPH_TREE_REVEAL` | 空（按日期） | `on` / `off` 强制拆开或封住个人树留言 |
| `OPENPH_PRIVATE_QUOTA_MB` | 200 | 每个账号私密资料的总空间（MB） |
| `OPENPH_CAMPUS_DOMAINS` | 空（dev.sh 默认 `campus.test`） | 校内邮箱域名，逗号分隔。**完整域名匹配**：`a@campus.test` 算，`a@x.campus.test` 不算（子域名不算，要算就把子域名也列上）；大小写不敏感；每次用户保存都重算 `campus` |
| `OPENPH_SMTP_HOST` / `OPENPH_SMTP_PORT` | `127.0.0.1` / `1025` | SMTP（本地 Mailpit）；端口 465 自动用隐式 TLS |
| `OPENPH_SMTP_USER` / `OPENPH_SMTP_PASS` | 空 | SMTP 账号密码（上线用，别提交） |
| `OPENPH_SMTP_SENDER` | `no-reply@openph.local` | 发件地址 |
| `OPENPH_APP_URL` | `http://127.0.0.1:8090` | 对外网址 |
| `OPENPH_RATE_LIMIT` | `on` | `off` 关闭内置限流（仅测试用） |
| `OPENPH_METRICS_TOKEN` | 空（关闭） | 设置后启用 `GET /api/openph/metrics`（Prometheus 指标，需 `Authorization: Bearer <token>`），供 Grafana 监控面板采集；详见 `../monitoring/README.md` |

dev.sh 还会读 `config.json`（见 `config.example.json`），同名环境变量优先。SMTP/appURL/限流开关每次启动同步进数据库。

## 实现说明 / 和计划不同的地方

- **应用限流**：`POST /api/collections/users/request-otp` 同 IP 每分钟 3 次；`*:auth` 3 秒 5 次；`*:create` 10 秒 20 次；`/api/` 10 秒 300 次。
- **同邮箱 10 分钟 3 次**记在进程内存里（`$app.store()`），重启清零；对标准 `requestOTP` 接口生效。
- **users 不开放直接创建**（`createRule = null`）：注册只能走 OTP 钩子在服务端建号，否则任何人可以不验证邮箱就批量建号占用别人的邮箱。
- **作者字段级限制写在钩子里**（`pb_hooks/materials.pb.js`），API 规则只做「作者或 moderator」的粗粒度限制，这样能给出中文错误信息。
- 文件类型按文件头判断，字段上不设 `mimeTypes`（PocketBase 对 HTML 的探测不稳定）。
- 全新数据库首次启动时 `pb_hooks/settings.pb.js` 先于迁移执行（0.40 JSVM 没有 `onServe`），所以迁移里也读了 `OPENPH_RATE_LIMIT`。
- JSVM 钩子文件里顶层函数在 handler 里不可见，共用代码放 `pb_hooks/lib.js`，在 handler 内 `require(`${__hooks}/lib.js`)`。
