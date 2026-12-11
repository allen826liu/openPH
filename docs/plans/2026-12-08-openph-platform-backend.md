# openPH 平台后端计划：账号注册 + 资料上传 + 个人主页

日期：2026-12-08 · 状态：计划（未开始实施）

## 1. 目标

把 OpenPH v2（工具图书馆）从「纯静态 + localStorage 假登录」升级成一个真正的平台：

- 任何人用邮箱注册/登录（邮箱验证码，不设密码）
- 登录后能浏览工具和资料，也能自己上传资料
- 每个人有个人主页：头像、昵称，能看到自己上传了多少、上传历史
- 这一阶段只把**框架**搭好、让别人能注册上传；评论、点赞、私信等「交流」功能留到以后

## 2. 已定的决策

（问答时由 AI 提出选项和推荐，用户逐条选择；第 9 题起用户说「剩下所有技术细节都用 recommended」，所以第 9 条及以后是 AI 的推荐方案，用户整体同意，没有逐条审。）

| # | 问题 | 决定 |
|---|------|------|
| 1 | 服务哪个前端 | 只接 `openph-v2/`。`study/`（classflow.asia）保持不动，以后再把资料迁进来 |
| 2 | 谁能注册 | 任何邮箱都能注册和浏览；学校邮箱账号自动标「校内认证」，有更高权限 |
| 3 | 登录方式 | 邮箱 6 位验证码，不设密码，登录保持 30 天（和 v2 现有弹窗一致） |
| — | 代码仓库 | 迁到几个人共用的私有仓库 `allen826liu/openPH`，不再用 Eason0914/PH-web |
| 4 | 服务器 | 新买一台，不用 Eason 那台 ECS |
| 5 | 服务器地区 | 香港，不做 ICP 备案（阿里云或腾讯云轻量服务器，2 核 2G） |
| 6 | 后端技术 | PocketBase（单文件后端，自带验证码登录、用户表、文件上传、权限规则、管理后台，底层 SQLite） |
| 7 | 发信服务 | 阿里云邮件推送 DirectMail，发件地址 `no-reply@<新域名>` |
| 8 | 校内认证 | 按邮箱后缀自动认证，后缀写在配置里（可多个） |
| 9 | 能上传什么 | 所有人：PDF、图片、外部链接。HTML：仅校内认证用户，必须管理员审过才公开，并且在单独子域名 + 沙盒 iframe 里打开 |

## 3. 整体架构

```
浏览器 ──HTTPS──▶ Caddy（自动证书）
                   ├─ openph.<域名>/           → 静态前端 web/（原 openph-v2）
                   ├─ openph.<域名>/api/*       → PocketBase :8090（登录、资料、用户）
                   ├─ openph.<域名>/_/          → PocketBase 管理后台（审核台）
                   └─ files.<域名>/api/files/* → PocketBase 文件（只给 HTML 资料用，强制沙盒）
PocketBase ──SMTP──▶ 阿里云 DirectMail ──▶ 用户邮箱（验证码）
PocketBase 数据：pb_data/（SQLite + 上传文件），每天自动备份
```

为什么 HTML 要单独子域名：用户上传的 HTML 里能带脚本。如果和主站同一个域名打开，脚本能读到登录令牌、冒充看的人操作。放在 `files.` 子域名，并加 `Content-Security-Policy: sandbox allow-scripts` 响应头，脚本照样能跑（计时、批改都正常），但拿不到主站的任何东西。主站这边对 `/api/files/` 下的 HTML 一律强制下载，不直接渲染。

## 4. 仓库结构（allen826liu/openPH）

```
openph/
├─ web/                  原 openph-v2 的全部文件
│  └─ assets/pocketbase.umd.js   PocketBase JS SDK，自托管（CSP 只允许 'self'）
├─ backend/
│  ├─ pb_migrations/     数据表结构，用迁移文件管，进 git
│  ├─ pb_hooks/          JS 钩子：校内认证、上传状态、限额
│  ├─ config.example.json  学校邮箱后缀等配置示例（真实配置不进 git）
│  └─ README.md          本地怎么跑
├─ deploy/
│  ├─ Caddyfile
│  ├─ pocketbase.service systemd 服务
│  └─ setup-server.sh    新服务器一键初始化
├─ .github/workflows/deploy.yml   推 main 自动部署
└─ docs/
```

`openph` 里现有的 APWH 地图 `index.html` 怎么处理还没定（见第 10 节）。

## 5. 数据表

### users（PocketBase 自带的登录表，加字段）

| 字段 | 类型 | 说明 |
|------|------|------|
| email | 自带 | 不公开（`emailVisibility = false`） |
| name | 文本 ≤ 24 | 昵称，公开 |
| avatar | 文件 | 头像，jpg/png/webp，≤ 1 MB，自动生成 100×100 缩略图 |
| bio | 文本 ≤ 200 | 一句话介绍，可空 |
| grade | 选项 | G9–G12 / 老师 / 校友 / 其他，可空 |
| campus | 布尔 | 校内认证。**只能由钩子设置**，用户不能自己改 |
| role | 选项 | `user` / `moderator`，默认 `user`，只有管理员能改 |

### materials（资料）

| 字段 | 类型 | 说明 |
|------|------|------|
| title | 文本 ≤ 80 | 必填 |
| summary | 文本 ≤ 500 | 可空 |
| kind | 选项 | `pdf` / `image` / `link` / `html` |
| file | 文件 | kind 为 pdf/image/html 时必填；PDF ≤ 20 MB，图片 ≤ 5 MB，HTML ≤ 2 MB |
| url | URL | kind 为 link 时必填 |
| curriculum | 选项 | IB / AP / A-Level / 通用（对应 v2 资料页的体系筛选） |
| subject | 文本 | 学科（对应 v2 的学科胶囊） |
| tags | JSON | 字符串数组，最多 6 个 |
| author | 关联 users | 由钩子强制写成当前登录用户 |
| status | 选项 | `pending` / `approved` / `rejected` / `removed` |
| reject_reason | 文本 | 审核不通过的原因，作者能看到 |
| reviewed_by / reviewed_at | 关联 / 时间 | 谁审的、什么时候 |
| views | 数字 | 浏览次数（钩子 +1，不精确也没关系） |
| created / updated | 自带 | 上传历史按 created 排序 |

工具（v2 首页那几本「书」）这一阶段**不进数据库**，继续是前端写死的内容；以后要让用户提交工具时再加 `tools` 表。许愿池投票也先保持 localStorage，第三阶段再迁。

## 6. 权限和审核规则

### 上传后状态（pb_hooks 里决定，用户不能自己填）

| 上传者 | PDF / 图片 / 链接 | HTML |
|--------|------------------|------|
| 未登录 | 不能上传 | 不能上传 |
| 普通账号 | `pending`，审过才公开 | 不能上传 |
| 校内认证 | 直接 `approved` | `pending`，审过才公开 |

### 谁能看什么（PocketBase API 规则）

- `materials` 列表/详情：`status = "approved"`，或者是自己上传的，或者 `role = "moderator"`
- 修改：作者在 `pending` 时可以改标题/简介/标签；`status`、`reviewed_*` 只有 moderator 能改
- 删除：作者「删除」实际是把 status 改成 `removed`（留记录，防止删了重传刷数）；真删只有管理员
- `users`：昵称、头像、简介、年级、校内标记公开；邮箱只有自己能看

### 防滥用（全部用 PocketBase 自带功能或钩子）

- 验证码请求：同一 IP 每分钟 3 次，同一邮箱每 10 分钟 3 次；验证码 10 分钟有效
- 上传：每个账号每天 10 个；非校内账号 `pending` 状态最多同时 5 个
- 文件类型按 MIME 检查，不只看扩展名
- 审核台：第一阶段直接用 PocketBase 管理后台（`/_/`），筛 `status = pending` 就是待审列表；管理员 = 几个 superuser 账号

## 7. 前端要改的地方（web/，原 openph-v2）

1. **登录弹窗**：现在的假流程换成真的 —— 输入邮箱 → `requestOTP` → 输入 6 位码 → `authWithOTP`。登录状态交给 SDK 存，删掉 `STORAGE.user` 那套假数据。首次登录如果没昵称，弹一次「设置昵称」
2. **资料页**：数据从后端拉 `status = approved` 的资料，筛选（体系 → 学科）逻辑不变；HTML 资料点开时用 `<iframe sandbox="allow-scripts" src="https://files.<域名>/...">`
3. **上传页（新）**：选类型 → 填标题、体系、学科、标签 → 选文件或填链接 → 提交后显示「已公开」或「等待审核」
4. **个人主页（新）**：`/me` 看自己的（头像、昵称、简介可编辑；上传总数、按状态分组的上传历史、被拒原因）；`/u/<id>` 看别人的（只显示已公开的资料）
5. 顶栏登录按钮：登录后显示头像，点开是「我的主页 / 上传 / 退出」

风格沿用 v2 现在的「工具图书馆」视觉（米白纸张、墨线、衬线），不另起一套。

## 8. 分阶段

### 阶段 0：人要先办的事（不是写代码）

- [ ] 买香港轻量服务器（2 核 2G，Ubuntu 24.04）
- [ ] 买域名，确定主站子域名（建议 `openph.<域名>`）和文件子域名（`files.<域名>`）
- [ ] 开通阿里云邮件推送，用新域名配置发信地址，按控制台提示加 SPF / DKIM / DMARC 记录
- [ ] 确认 PH 学校邮箱后缀
- [ ] 确认 openph 仓库里现有 APWH 地图怎么处理

### 阶段 1：本地跑通框架（不依赖阶段 0）

- PocketBase 放进 `backend/`，写好 `users` 扩展字段和 `materials` 表的迁移
- 钩子：校内认证（按后缀设 `campus`）、上传状态、每日限额、`views` 计数
- 本地发信用 Mailpit 接住验证码邮件，不需要真的发信
- 前端：真实登录、上传页、个人主页、资料页读后端
- 一个冒烟测试脚本 `backend/tests/smoke.mjs`，用 SDK 走一遍：请求验证码 → 登录 → 设昵称 → 上传 PDF / 链接 → 看到上传历史 → 非校内账号上传是 pending → 校内账号上传 HTML 是 pending、PDF 是 approved → 未登录拿不到 pending 资料

完成标准：`node backend/tests/smoke.mjs` 全部通过；手动在浏览器里走一遍注册 → 上传 → 个人主页。

### 阶段 2：上线（需要阶段 0 完成）

- `deploy/setup-server.sh`：装 Caddy、PocketBase、systemd 服务、防火墙只开 22/80/443
- Caddyfile：主站、`/api`、`/_/`、`files.` 子域名的沙盒头、HTML 强制下载规则
- 配置 DirectMail SMTP，真机测试 QQ / 163 / 学校邮箱各收一次验证码
- 备份：PocketBase 自带的每日备份（保留 7 份）+ 每周复制一份到阿里云 OSS
- GitHub Actions：推 `main` → SSH 到服务器 → 拉代码 → 跑迁移 → 重启 PocketBase
- 上线前加「用户协议 / 隐私说明」页：收集了什么（邮箱、昵称、头像、上传内容）、怎么删号、侵权怎么联系下架

完成标准：别人用自己的邮箱能在线注册、上传，资料审核能在后台完成。

### 阶段 3：以后（这次不做）

- 自己的审核页面，替代 PocketBase 管理后台
- 把 `study/` 现有资料迁进 materials 表
- 许愿池投票上后端（「认证票」真正生效）
- 交流功能：评论、点赞/收藏、关注、通知
- 用户提交工具

## 9. 风险

| 风险 | 应对 |
|------|------|
| 验证码邮件进垃圾箱或很慢 | DirectMail + 正确的 SPF/DKIM；登录弹窗提示「查看垃圾箱」；上线前真机测三种邮箱 |
| 用户上传的 HTML 偷登录状态 | 只有校内用户能传、必须人工审、独立子域名 + CSP sandbox、主站强制下载 |
| 有人上传侵权或不当内容 | 非校内用户全部先审；作者删除只是隐藏；隐私页写清下架联系方式 |
| 服务器坏了数据丢失 | 每日本地备份 + 每周异地（OSS）备份；迁移文件在 git 里，结构可重建 |
| 用户是未成年学生 | 只收必要信息（邮箱、昵称），邮箱不公开，支持注销删号 |
| PocketBase 大版本升级不兼容 | 锁定版本号，升级前先在本地用备份数据试 |

## 10. 还没定的事

- PH 学校邮箱后缀是什么（第 8 条的前提）
- 域名叫什么
- openph 仓库里现有的 APWH 地图 `index.html`：挪到 `atlas/` 子目录、还是另开仓库
- 审核管理员是谁、几个人
- 服务器和域名的费用谁出、账号挂在谁名下（多人共用，最好用一个共用邮箱注册云账号）
