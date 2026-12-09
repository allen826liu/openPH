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
