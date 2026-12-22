# 部署到 openph.cn

openph.cn 是一台阿里云香港服务器上的静态站点，由 Caddy v2 提供服务。这台服务器上还有别的网站，所以 OpenPH 只用一个专用账号 `openph-deploy`，它碰不到其他站点。

## 日常更新：合并到 main 就行

改了 `web/`、`deploy/` 或 `backend/` 的后端代码并合并进 `main` 后，[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) 会自动：

1. 用 `rsync -az --delete` 把 `web/` 和 `deploy/` 同步到服务器的 `/opt/openph-site/`；
2. 让服务器套用 `deploy/openph.caddy`；
3. 用 `curl -I https://openph.cn/` 检查网站能打开。

在 Actions 页面能看到每次部署的结果。也可以手动部署：

```bash
gh workflow run deploy.yml -R allen826liu/openPH
```

## 后端（账号登录 / 上传）

后端是 PocketBase（单个程序 + SQLite），只监听服务器本机 `127.0.0.1:8090`，Caddy 把 `https://openph.cn/api/*` 转给它。**不需要 root，也不需要服务器管理员**：它以 `openph-deploy` 身份运行，由这个账号自己的 crontab 看着。

| 东西 | 在哪 | 谁管 |
| :--- | :--- | :--- |
| 后端代码 `pb_hooks/`、`pb_migrations/` | 仓库 `backend/` → 部署时复制进 `deploy/backend/` → 服务器 `/opt/openph-site/deploy/backend/` | 合并到 main 自动同步 |
| 看门狗 `deploy/backend-run.sh` | 服务器 `/opt/openph-site/deploy/` | crontab 每分钟运行一次，每次在 55 秒里每 5 秒看一次：没在跑就启动；代码变了就复制成版本目录再重启（新迁移在重启时执行），新代码起不来自动回到上一个版本；崩溃后几秒内拉起 |
| 运行中的后端代码（版本目录） | `~/openph-backend/releases/<哈希>/`，留最近 3 个 | 看门狗管，不要手改 |
| PocketBase 程序（固定 0.40.6，核对 SHA-256） | `~/openph-backend/bin/` | 看门狗自动下载 |
| 配置和发信密码 `.env`（权限 600） | `~/openph-backend/.env` | 只在服务器上，不进仓库 |
| 数据库和上传文件 | `~/openph-backend/pb_data/`；每天 3 点自动备份到 `pb_data/backups/`，留 7 份 | 部署不会碰 |
| 日志 | `~/openph-backend/logs/`（`run.log` 看门狗，`pocketbase.log` 后端） | |

### 第一次安装（只做一次，约 3 分钟）

前提：含后端的版本已经合并到 main，Actions 部署成功。然后在有维护者私钥的电脑上：

```bash
ssh -t -i ~/.ssh/openph_cn openph-deploy@47.76.156.205 'bash /opt/openph-site/deploy/backend-setup.sh'
```

它会问发信邮箱和 SMTP 授权码（QQ 邮箱：设置 → 账号 → 开启 POP3/SMTP 服务；163 邮箱：设置 → POP3/SMTP/IMAP），然后下载程序、建管理后台账号（密码只显示一次）、装 crontab、启动并检查 `https://openph.cn/api/health`。重复运行是安全的。

服务器只放行出站 465 端口，所以 SMTP 固定走 465（SSL）。以后要换阿里云邮件推送，重新运行这个脚本、选择重新填写 `.env` 即可。

### 上线前在线上试登录

登录按钮默认关着（`web/assets/data.js` 的 `authEnabled: false`）。在任何设备上打开 `https://openph.cn/?auth_preview=1`，**只有这个浏览器**会显示登录；`?auth_preview=0` 关掉。测通后把 `authEnabled` 改成 `true` 合并，所有人可见。

### 日常

```bash
bash /opt/openph-site/deploy/backend-run.sh status    # 状态 + 最近日志（也会显示起不来、没再重试的版本）
bash /opt/openph-site/deploy/backend-run.sh restart   # 手动重启（会把同步目录里的代码重新试一次）
tail -n 50 ~/openph-backend/logs/pocketbase.log
```

### 从仓库发布资料（不用登录网站）

笔记 Markdown（`.md`）和交互讲义（`.html`）放进 `backend/pb_hooks/content/`（写法见该目录的 `README.md`），合并到 `main` 后，后端重启时和之后每 10 分钟自动同步进资料库：新文件上架、改了的文件原条目换内容（链接不变）、删掉的文件下架。不占每日上传名额。日志里搜 `content-sync`。

### 部署后端时网站不中断

合并含后端改动的代码后会发生什么：

1. Actions 把 `web/` 和后端代码一起传到服务器。**前端马上生效**，后端代码先放在同步目录里。
2. 5～10 秒内看门狗发现代码变了，等它 3 秒不再变化，复制成 `releases/<哈希>/`，重启后端。重启大约 1 秒。
3. 这 1 秒里 Caddy 不会给用户报 502，而是等着、每 0.25 秒重试（最多 15 秒），用户只会觉得那一下慢了点。实时连接（五子棋、四子棋房间的 `/api/realtime`）会断一下，PocketBase SDK 会自动重连。
4. 新代码起不来（钩子写错、迁移报错）：自动回到上一个版本，`run.log` 里写「起不来」，这个版本不再自动重试。修好再合并一次就行；`backend-run.sh status` 能看到。

所以写后端代码时要注意：

- **前端比后端早几秒上线**，那几秒里是「新前端 + 旧后端」。新前端调用新接口时要能处理接口还不存在（404）的情况，或者先单独合并后端、再合并前端。
- **迁移只做加法**：加表、加字段、加索引可以；删字段、改名、改类型要分两次上线（先让代码不再用它，下次再删），否则回退到旧版本时旧代码会出错。
- **合并前在本机跑 `backend/tests/run.sh`**，全部通过再合并。起不来的代码虽然会自动回退，但这次改动就没上线。
- 不要直接推 main，走 PR；大改动避开晚上用的人多的时候。

管理后台 `/_/` 不对外。要用时开 SSH 隧道，再在本机浏览器打开 `http://127.0.0.1:8090/_/`：

```bash
ssh -N -L 8090:127.0.0.1:8090 -i ~/.ssh/openph_cn openph-deploy@47.76.156.205
```

把某人设成审核员：后台 → users → 找到他 → `role` 改成 `moderator`。

### 意见（许愿池）

- 表：`wishes`（意见）、`wish_votes`（投票，只由钩子读写）。钩子：`pb_hooks/wishes.pb.js`。
- 提交：登录后直接公开，每人每天 3 条，提的人自动投一票。作者字段不公开。
- 投票：不登录也能投，按浏览器里的匿名编号算一票（只存哈希）；登录后按账号算，换设备也认得。登录时会把这个浏览器之前的匿名票并到账号上。校内认证账号的票是「认证票」。投票接口同一 IP 每分钟最多 40 次。
- 审核员：在意见页每条下面改进展（待认领 / 已立项 / 开发中 / 已解决）、写进展说明、撤下（可撤销）。真删除只有 superuser。
- 关掉：`web/assets/data.js` 里 `wishesBackend: false`。

### 使用统计

- 前端用 `OpenPH.track("前缀:名字")` 记匿名事件（`web/assets/app.js`），后端 `backend/pb_hooks/stats.pb.js` 收进 `stats_daily`（每天每个事件的次数，长期保留）和 `stats_visitors`（访客编号哈希，35 天后自动删）。不存 IP、不记输入内容、不关联账号。
- 审核员登录后在账号菜单里点「使用统计」（`/stats.html`）。没有审核员账号就先在 PocketBase 后台把自己的 `role` 改成 `moderator`。
- 不计入统计的情况：爬虫 / 无头浏览器 / 自动化浏览器（前端看 `navigator.webdriver` 和 User-Agent，后端再按 User-Agent 挡一次，两边的正则要一致）；页面浏览要停留 3 秒或者有操作才记。**团队成员测试前先把自己的浏览器标记掉**：审核员在统计页点「这个浏览器不计入统计」，其他人在任意页面地址后加 `?nostats=1` 打开一次（`?nostats=0` 恢复）。每个浏览器、每台设备都要各标一次。
- 加新功能的统计：给区域加 `data-track-use="tool:xxx"`（第一次操作记一次），或给按钮加 `data-track="tool:xxx.copy"`（每点一次记一次）；事件名前缀只能是 page / tool / study / res / search / auth / upload / board / material，名字只用小写字母、数字和 `. _ -`。再在 `web/assets/stats.js` 的 `LABELS` 里加中文名。

### 服务与主机监控（Grafana）

- 后端钩子 `backend/pb_hooks/metrics.pb.js` 提供 Prometheus 指标接口 `GET /api/openph/metrics`（API 调用次数、响应延迟直方图、Linux 主机 CPU / 内存与 PocketBase 进程内存），需在 `~/openph-backend/.env` 中配置 `OPENPH_METRICS_TOKEN` 后生效（未配置时返回 404，不影响线上行为）。
- 完整 Grafana 面板 JSON、Docker Compose 配置与 890 MB 共享 ECS 用的轻量 `vmagent` 推送方案见 [`monitoring/README.md`](monitoring/README.md)。

## 改 Caddy 配置

直接改 [`deploy/openph.caddy`](deploy/openph.caddy)，然后走 PR 合并。服务器上的 `openph-caddy-apply` 会：

- 只接受 `openph.cn {` 和 `www.openph.cn {` 两个顶层站点块（块内的指令要缩进）；不允许全局选项、片段和顶层 `import`；
- 先把旧配置备份成 `.bak`，再以 `caddy` 用户运行 `caddy validate`，然后 `systemctl reload caddy`；
- 校验或 reload 失败时自动还原旧配置，并把 `journalctl -u caddy -n 30` 打印到 Actions 日志里。

缓存规则：字体缓存 30 天，其余文件（HTML / JS / CSS / 数据）都是 `Cache-Control: no-cache`，更新后马上生效。访问日志在服务器的 `/var/log/caddy/openph-access.log`。

## 密钥

| 用途 | 放在哪 | 能做什么 |
| :--- | :--- | :--- |
| GitHub Actions 部署 | 本仓库 Secrets：`OPENPH_DEPLOY_KEY`（私钥）、`ECS_HOST` | 只能 rsync 到 `/opt/openph-site`，或执行 `apply-caddy`；不能开 shell |
| 维护者登录 | 各人自己电脑上的私钥，公钥由服务器管理员加进 `openph-deploy` | `openph-deploy` 的普通 shell；唯一的 sudo 权限是 `sudo openph-caddy-apply` |

私钥不要提交到仓库，也不要发给别人。要加新的维护者，把他的**公钥**发给服务器管理员（Eason）。

维护者登录方式：

```bash
ssh -i ~/.ssh/openph_cn openph-deploy@47.76.156.205
```

服务器上的目录：

```
/opt/openph-site/web/                  网站文件（Caddy 的 root）
/opt/openph-site/deploy/openph.caddy   待套用的 Caddy 配置
/etc/caddy/conf.d/openph-web.caddy     当前生效的配置（只读，用 sudo openph-caddy-apply 更新）
```

注意：直接在服务器上改 `/opt/openph-site` 的文件，下次部署会被仓库里的版本覆盖。要长期保留的修改请提交到仓库。

## 服务器端的基础配置

账号、密钥授权和 `openph-caddy-apply` 脚本由服务器管理员的仓库（Eason0914/PH-web 的 `deploy-openph.yml`）用 root 配置，本仓库不持有 root 密钥。
