#!/usr/bin/env bash
# OpenPH 后端一次性安装（不需要 root，也不需要服务器管理员）。
# 用维护者账号登录服务器后运行一次：
#
#   ssh -t -i ~/.ssh/openph_cn openph-deploy@47.76.156.205 'bash /opt/openph-site/deploy/backend-setup.sh'
#
# 它会：
#   1. 问你发信邮箱（QQ / 163 邮箱的 SMTP）和授权码，写进 ~/openph-backend/.env（只有自己能读）；
#   2. 下载并校验 PocketBase 程序；
#   3. 建一个管理后台账号（随机密码，只显示这一次）；
#   4. 在 openph-deploy 自己的 crontab 里加两行：开机启动 + 每分钟检查一次；
#   5. 启动后端，检查 https://openph.cn/api/health。
# 重复运行是安全的：已有的 .env 可以选择保留。
set -euo pipefail

RUN="/opt/openph-site/deploy/backend-run.sh"
HOME_DIR="$HOME/openph-backend"
ENV_FILE="$HOME_DIR/.env"

[ -f "$RUN" ] || { echo "找不到 $RUN：先把含后端的版本合并到 main，等自动部署跑完再来。" >&2; exit 1; }
mkdir -p "$HOME_DIR"
chmod 700 "$HOME_DIR"

say() { printf '\n== %s\n' "$*"; }

# ---- 0. 8090 端口要空着（别的站点占用就停下）----
if ! [ -f "$HOME_DIR/pocketbase.pid" ] && (exec 3<>/dev/tcp/127.0.0.1/8090) 2>/dev/null; then
  echo "127.0.0.1:8090 已经被别的程序占用了。停下，先找出是谁在用（ss -ltnp | grep 8090）。" >&2
  exit 1
fi

# ---- 1. .env ----
write_env=1
if [ -f "$ENV_FILE" ]; then
  read -r -p "已经有 $ENV_FILE，要重新填写吗？[y/N] " ans
  [ "${ans:-N}" = "y" ] || [ "${ans:-N}" = "Y" ] || write_env=0
fi

if [ "$write_env" = 1 ]; then
  say "发信邮箱（用来发验证码）"
  echo "QQ 邮箱：设置 → 账号 → 开启 POP3/SMTP 服务，拿到 16 位「授权码」（不是 QQ 密码）。"
  echo "163 邮箱：设置 → POP3/SMTP/IMAP → 开启 SMTP 服务，拿到「授权码」。"
  read -r -p "发信邮箱地址（例：openph@qq.com）：" smtp_user
  case "$smtp_user" in
    *@qq.com|*@foxmail.com) def_host="smtp.qq.com" ;;
    *@163.com) def_host="smtp.163.com" ;;
    *@126.com) def_host="smtp.126.com" ;;
    *) def_host="smtpdm.aliyun.com" ;;
  esac
  read -r -p "SMTP 服务器 [$def_host]：" smtp_host
  smtp_host="${smtp_host:-$def_host}"
  read -r -s -p "授权码（输入时不显示）：" smtp_pass; echo
  [ -n "$smtp_user" ] && [ -n "$smtp_pass" ] || { echo "邮箱和授权码都不能为空" >&2; exit 1; }
  read -r -p "校内邮箱后缀 [shphschool.com]：" campus
  campus="${campus:-shphschool.com}"

  umask 077
  {
    echo "# 由 backend-setup.sh 生成 $(date '+%F %T')。含密码，不要复制到别处。"
    printf 'OPENPH_APP_URL=%q\n' "https://openph.cn"
    printf 'OPENPH_CAMPUS_DOMAINS=%q\n' "$campus"
    printf 'OPENPH_SMTP_HOST=%q\n' "$smtp_host"
    printf 'OPENPH_SMTP_PORT=%q\n' "465"
    printf 'OPENPH_SMTP_USER=%q\n' "$smtp_user"
    printf 'OPENPH_SMTP_PASS=%q\n' "$smtp_pass"
    printf 'OPENPH_SMTP_SENDER=%q\n' "$smtp_user"
    printf 'OPENPH_RATE_LIMIT=%q\n' "on"
    printf 'OPENPH_TRUSTED_PROXY_HEADER=%q\n' "X-Forwarded-For"
    printf 'OPENPH_BACKUP_CRON=%q\n' "0 3 * * *"
    printf 'OPENPH_BACKUP_KEEP=%q\n' "7"
  } >"$ENV_FILE"
  chmod 600 "$ENV_FILE"
  umask 022
  echo "已写入 $ENV_FILE（权限 600）"
fi

# ---- 2. 程序 ----
say "下载并校验 PocketBase"
bash "$RUN" binary
BIN="$HOME_DIR/bin/pocketbase"

# ---- 3. 管理后台账号 ----
if [ ! -f "$HOME_DIR/pb_data/data.db" ]; then
  say "建管理后台账号"
  su_email="admin@openph.cn"
  su_pass="$(head -c 24 /dev/urandom | base64 | tr -d '/+=\n')"
  "$BIN" superuser upsert "$su_email" "$su_pass" \
    --dir "$HOME_DIR/pb_data" --migrationsDir /opt/openph-site/deploy/backend/pb_migrations >/dev/null
  echo "管理后台账号：$su_email"
  echo "管理后台密码：$su_pass"
  echo "↑ 只显示这一次，请马上存进密码管理器。管理后台不对外开放，用法见 DEPLOY.md。"
fi

# ---- 4. crontab ----
say "安装定时任务（只改 openph-deploy 自己的 crontab）"
current="$(crontab -l 2>/dev/null || true)"
{
  printf '%s\n' "$current" | grep -v 'openph-site/deploy/backend-run.sh' | sed '/^$/d' || true
  echo "@reboot bash $RUN >/dev/null 2>&1"
  echo "* * * * * bash $RUN >/dev/null 2>&1"
} | crontab -
crontab -l | grep backend-run.sh

# ---- 5. 启动 + 检查 ----
say "启动后端"
bash "$RUN" restart
sleep 1
if curl -fsS --max-time 10 https://openph.cn/api/health; then
  echo
  say "完成：https://openph.cn/api/health 正常。"
else
  echo
  say "本机后端已启动，但 https://openph.cn/api/health 还不通。"
  echo "多半是 Caddy 的 /api 转发还没生效：确认含后端的版本已经合并到 main、自动部署成功。"
fi
