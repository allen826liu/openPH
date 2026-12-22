# PROGRESS

## 2026-12-08 · 阶段 1：本地跑通账号 + 上传 + 个人主页（分支 platform-phase1，未提交）
- 做了：OpenPH v2 前端搬进 `web/`（来自 PH-web 55deef9）；`backend/` 用 PocketBase 0.40.6 建好 users 扩展字段、materials 表、权限规则和钩子（验证码注册登录、校内后缀认证、上传状态由服务端决定、文件头校验、每日 10 条限额、浏览数）；新页面 `me.html`（借阅证个人主页）、`upload.html`（上传台），登录弹窗换成真实验证码流程，资料页读后端数据，HTML 资料在无同源权限的沙盒 iframe 里运行。
- 验证：`cd backend && npm test` 57/57；浏览器里走通注册→设昵称→上传 PDF→个人主页→改头像→资料页打开 PDF / 沙盒 HTML（脚本能跑，读不到登录令牌和 cookie）→别人视角主页→非校内账号 HTML 被禁用；手机 375px 无横向滚动。
- 旧的 10/18 Next.js 架构草案已标注「已被取代」。
- 还剩：学校邮箱真实后缀、域名、服务器、DirectMail（阶段 0）；同邮箱发码计数在内存里，重启清零，上线前要改成存数据库；前端「通用」体系值和后端取值不一致（upload.js 里做了转换，以后统一）；根目录 APWH 地图 `index.html` 的去留未定。

## 2026-12-08 · 项目从 phub 改名为 openPH
- 做了：文件夹 `phub` → `openPH`；Claude Code 的会话记录目录、`~/.claude.json` 里的项目信任记录、`.claude/launch.json` 里的启动项（`openph-dev`）、git remote（GitHub 已是 `allen826liu/openPH`）都已迁到新名字。代码里：`phub-api.js` → `openph-api.js`，接口封装全局 `window.PHub` → `window.OpenPHApi`（不能用 `window.OpenPH`，那是前端应用本身的命名空间），`PHUB_*` → `OPENPH_*`，`/api/phub/` → `/api/openph/`，迁移文件名改成 `*_openph_*`，计划文档改名。
- 本地库：`_migrations` 表三行文件名同步改掉（备份在 scratchpad 的 pb_data.bak），新增迁移 `1765200003_openph_rename.js` 把已落库的 appName/senderName/OTP 邮件文案改成 openPH。
- 验证：`npm test` 57/57；8090 起后端，资料页无报错、资料接口 200。
- 还剩：预览面板起 `openph-dev` 会被 macOS 拦（bash 读桌面目录 Operation not permitted），目前要在终端里跑 `bash backend/dev.sh`；外部写死旧环境变量名 `PHUB_*` 或旧接口 `/api/phub/` 的地方需要一起换（目前仓库内已无）。

## 2026-12-09 · 局域网试用 + 推送
- 同学在自己设备上传不了：原因是服务器只监听 127.0.0.1。config.json 改成 0.0.0.0:8090，dev.sh 启动时打印局域网地址；同学连同一 Wi-Fi 用，验证码要从本机 Mailpit 转告。
- 阶段 1 全部提交为 6bb8053，已推到 origin/platform-phase1（未开 PR、未合并 main）。
- 还剩：阶段 0 人工事项（学校邮箱后缀、域名、香港服务器、DirectMail、管理员人选）；OTP 频率限制改存数据库；curriculum "general"/"通用" 统一。

## 2026-12-09 · 审核台 + 居中阅读窗口
- 新页面 `web/review.html`（`review.js`）：审核员（users.role = moderator）登录后，头像上有待审核红点，菜单里有「审核台」。每条待审资料右边一个大的「✓ 通过」按钮和「驳回」，驳回要写理由（有 4 个常用理由可点）；通过/驳回后可撤销；「最近处理」能退回待审核。预览窗口顶栏也有「通过 / 驳回」。
- 资料打开方式：右侧抽屉换成居中、接近全屏的阅读窗口（`web/assets/viewer.js`，所有页面加载），PDF / 图片 / 链接 / 交互 HTML / 站内讲义都在里面打开，顶栏有新标签页打开、铺满、关闭（Esc）；HTML 仍在 sandbox iframe 里，不给新标签页打开。
- 验证：浏览器里走通 PDF、HTML 沙盒（仍读不到令牌）、站内讲义、收藏切换、审核台通过/撤销/驳回/退回、手机 375px、未登录提示；`npm test` 57/57。本地库把测试号 tester1@campus.test 设成了 moderator，测试用的那条资料已恢复原状。
- 还剩：真正的审核员人选；目前设审核员只能改数据库或用 PocketBase 后台改 role。

## 2026-12-11 · PR #1 合并 main 解决冲突
- main 上新合了 #3（`OPENPH_CONFIG` 开关：`authEnabled` / `clubsEnabled`、AP 权重修复）和 #4（Impact 文案、图标、分享卡片、404）。合并后只有 `web/study.html`、`web/assets/study.js` 冲突。
- 处理：保留本分支的 upload.html 链接和居中阅读窗口，丢掉 main 上只在本地生效的投稿弹窗和抽屉；「+ 投稿」跟随 `authEnabled`（关着就跳 `submitResourceUrl`，没配就隐藏）。`authEnabled: false` 时登录按钮也被 #3 的 CSS 隐藏，所以 #1 合进 main 后线上不会露出连不上的登录。
- 验证：`bash backend/tests/run.sh` 57/57；静态预览学习页正常，登录按钮和投稿按钮都隐藏，唯一报错是没起后端时请求 8090 失败（预期内）。
- 还剩：后端上线后把 `data.js` 里 `authEnabled` 改成 true；Impact 页「目前没有账号系统」那句到时要改；关着登录时 upload/me/review 页仍可直接输网址打开。

## 2026-12-11 · 后端上线准备（openph.cn）
- 合并 main（Eason 的 #3–#6，含推 main 自动部署到 openph.cn）进 platform-phase1，无冲突；保留 `authEnabled: false`，加了 `localStorage.openph_auth_preview = "1"` 的预览开关，上线前可在 openph.cn 上先测登录。
- 后端：`settings.pb.js` 读 `OPENPH_TRUSTED_PROXY_HEADER`（Caddy 后按真实 IP 限流，已实测：开了按 IP 分开计数，不开全站共用）和 `OPENPH_BACKUP_CRON/KEEP`（每天自动备份 pb_data，留 7 份）；`npm test` 57/57。
- 新增 `deploy/openph-pb.service`（草稿，等 Eason 审后用 root 安装）、`deploy/backend.env.example`（校内域名 shphschool.com，SMTP 走 465）；`deploy/openph.caddy` 加 `/api/*` 反代 127.0.0.1:8090、请求体 25MB、CSP img-src 加 blob:，服务器 `caddy adapt` 通过。管理后台 `/_/` 不公开，用 SSH 隧道。
- 还剩：Eason 装服务和 sudo 权限 → 上传后端到 ~/openph-backend、写 .env → 邮件推送 DNS 记录 → 线上实测 → authEnabled 改 true。

## 2026-12-11 · 不经过服务器管理员上线后端（分支 claude/openph-mobile-login-qtuq3g）
- 做了：在 platform-phase1 上合并最新 main（#7–#15），解决 8 个文件冲突（页面头部 CSS/脚本两边都保留；`study.html` 投稿区保留上传页链接 + main 的「入口未开放」提示；`study.js` 保留老师推荐标签 + 转义）。同邮箱发码限制从进程内存改存 `otp_log` 表（新迁移 `1765200004`），重启不清零，每 30 分钟清理旧记录。
- 部署方式改成不需要 root：后端代码随现有 rsync 一起同步（先复制进 `deploy/backend/`，rsync 命令不变）；`deploy/backend-run.sh` 由 openph-deploy 自己的 crontab 每分钟运行，负责下载校验 PocketBase、启动、代码变了重启、崩溃拉起；`deploy/backend-setup.sh` 一次性安装（写 .env、建后台账号、装 crontab）。删掉了 systemd 草稿 `openph-pb.service` 和 `backend.env.example`。发信先用 QQ/163 邮箱 SMTP（465），不用改 DNS。
- 前端：`?auth_preview=1` 只对当前浏览器打开登录，手机上也能在线上先测。
- 验证：`npm test` 58/58（新增 otp_log 不可读）；重启后第 4 次发码仍是 429；浏览器（390px）走通注册→收码→设昵称→各页切换，无报错、无横向滚动；关着登录时学习页与线上一致；本机模拟服务器跑通 setup，看门狗四种情况（首次启动 / 无变化不动 / 新代码重启 / 崩溃拉起）都对。
- 还剩：合并到 main → 有私钥的电脑上运行一次 backend-setup.sh → `?auth_preview=1` 实测 QQ / 163 / 学校邮箱收码 → `authEnabled` 改 true，Impact 页「目前没有账号系统」那句同时改掉。

## 2026-12-14 · 网站上设置审核员
- 做了：新页面 `web/admins.html`（`admins.js`，头像菜单「管理审核员」）：审核员输入对方邮箱或个人主页链接设为审核员，名单里可以取消别人；邮箱打码显示；有「最近的变动」记录。后端 `pb_hooks/roles.pb.js` 提供 `GET/POST /api/openph/moderators`，只给审核员，不能改自己的角色；新表 `role_log`（迁移 `1765200016`，API 规则全 null）。users 表的 `role:changed = false` 规则不变。
- 验证：`bash backend/tests/run.sh` 130/130（新增 9 项）；浏览器 1200px / 390px 截图检查，无脚本报错。

## 2026-12-22 · 全站换新界面（分支 claude/project-thread-ljsfxs，未合并）
- 做了：18 个页面统一换成新样子：暖白底、黄色入口、彩色大圆角卡片、小熊标志。颜色、圆角、阴影都在 `web/assets/styles.css` 开头的变量里，规则写在 `web/README.md`。首页重写：搜索 → 四个黄色入口 → 圣诞卡片（12/1–1/1）→ 最近 3 个 DDL → 工具 → 意见箱，去掉翻书动画。
- 文案：「借阅证 / 上架 / 书架」这类图书馆说法改成「个人主页 / 发布 / 收藏」。
- 字体：删掉 Inter、Source Serif、Noto Serif SC 和裁剪脚本，换成 Arimo + 系统中文字体，另有 Comic Neue 只用在首页留言板。
- 没动：后端、接口、数据、网址、浏览器里已存的内容。
- 验证：本地真实后端 + 审核员账号，电脑 / 手机 / 深色 / 英文截图检查，320–1280px 无横向滚动，无脚本报错。
