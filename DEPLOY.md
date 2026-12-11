# 部署到 openph.cn

openph.cn 是一台阿里云香港服务器上的静态站点，由 Caddy v2 提供服务。这台服务器上还有别的网站，所以 OpenPH 只用一个专用账号 `openph-deploy`，它碰不到其他站点。

## 日常更新：合并到 main 就行

改了 `web/` 或 `deploy/` 并合并进 `main` 后，[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) 会自动：

1. 用 `rsync -az --delete` 把 `web/` 和 `deploy/` 同步到服务器的 `/opt/openph-site/`；
2. 让服务器套用 `deploy/openph.caddy`；
3. 用 `curl -I https://openph.cn/` 检查网站能打开。

在 Actions 页面能看到每次部署的结果。也可以手动部署：

```bash
gh workflow run deploy.yml -R allen826liu/openPH
```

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
