#!/usr/bin/env bash
# 本地一键启动：Mailpit（收验证码邮件）+ PocketBase（含前端 ../web）
#   前端 + API： http://127.0.0.1:8090
#   管理后台：   http://127.0.0.1:8090/_/      （账号密码见 backend/config.json）
#   收信箱：     http://127.0.0.1:8025
set -eu
cd "$(dirname "$0")"
ROOT="$(pwd)"

[ -x bin/pocketbase ] || { echo "找不到 backend/bin/pocketbase" >&2; exit 1; }
command -v node >/dev/null || { echo "需要 node（用来读 config.json）" >&2; exit 1; }

# 第一次运行：生成 config.json（随机 superuser 密码）
if [ ! -f config.json ]; then
  node -e '
    const fs = require("fs"), crypto = require("crypto")
    const c = JSON.parse(fs.readFileSync("config.example.json", "utf8"))
    for (const k of Object.keys(c)) if (k.startsWith("_")) delete c[k]
    for (const k of ["superuser", "smtp", "mailpit"]) for (const kk of Object.keys(c[k])) if (kk.startsWith("_")) delete c[k][kk]
    c.superuser.password = crypto.randomBytes(18).toString("base64url")
    fs.writeFileSync("config.json", JSON.stringify(c, null, 2) + "\n", { mode: 0o600 })
  '
  echo "已生成 backend/config.json（本地 superuser 账号密码在里面，不会进 git）"
fi

# 读 config.json -> 当前 shell 变量（已设置的环境变量优先）
eval "$(node -e '
  const c = JSON.parse(require("fs").readFileSync("config.json", "utf8"))
  const q = (v) => "\x27" + String(v).replace(/\x27/g, "\x27\\\x27\x27") + "\x27"
  const out = {
    CFG_SU_EMAIL: c.superuser.email, CFG_SU_PASS: c.superuser.password,
    CFG_HTTP: c.http || "127.0.0.1:8090",
    CFG_MP_START: (c.mailpit && c.mailpit.start === false) ? "0" : "1",
    CFG_MP_SMTP: (c.mailpit && c.mailpit.smtp) || "127.0.0.1:1025",
    CFG_MP_WEB: (c.mailpit && c.mailpit.web) || "127.0.0.1:8025",
    DEF_OPENPH_APP_URL: c.appUrl || "http://127.0.0.1:8090",
    DEF_OPENPH_CAMPUS_DOMAINS: (c.campusDomains || ["campus.test"]).join(","),
    DEF_OPENPH_SMTP_HOST: (c.smtp || {}).host || "127.0.0.1",
    DEF_OPENPH_SMTP_PORT: (c.smtp || {}).port || 1025,
    DEF_OPENPH_SMTP_USER: (c.smtp || {}).user || "",
    DEF_OPENPH_SMTP_PASS: (c.smtp || {}).pass || "",
    DEF_OPENPH_SMTP_SENDER: (c.smtp || {}).sender || "no-reply@openph.local",
    DEF_OPENPH_RATE_LIMIT: c.rateLimit || "on",
    DEF_OPENPH_METRICS_TOKEN: c.metricsToken || "",
  }
  for (const [k, v] of Object.entries(out)) console.log(k + "=" + q(v))
')"
for v in OPENPH_APP_URL OPENPH_CAMPUS_DOMAINS OPENPH_SMTP_HOST OPENPH_SMTP_PORT OPENPH_SMTP_USER OPENPH_SMTP_PASS OPENPH_SMTP_SENDER OPENPH_RATE_LIMIT OPENPH_METRICS_TOKEN; do
  d="DEF_$v"
  if [ -z "${!v+x}" ]; then export "$v=${!d}"; fi
done

PIDS=()
cleanup() { for p in "${PIDS[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT INT TERM

# 1) 先建好 superuser，再 serve（空数据目录直接 serve 会在浏览器里弹出安装页）
./bin/pocketbase superuser upsert "$CFG_SU_EMAIL" "$CFG_SU_PASS" \
  --dir "$ROOT/pb_data" --migrationsDir "$ROOT/pb_migrations" >/dev/null

# 2) Mailpit
if [ "$CFG_MP_START" = 1 ]; then
  if command -v mailpit >/dev/null; then
    if lsof -iTCP:"${CFG_MP_SMTP##*:}" -sTCP:LISTEN >/dev/null 2>&1; then
      echo "SMTP 端口 ${CFG_MP_SMTP##*:} 已有程序在监听，跳过启动 Mailpit"
    else
      mailpit --smtp "$CFG_MP_SMTP" --listen "$CFG_MP_WEB" >/dev/null 2>&1 &
      PIDS+=($!)
      echo "Mailpit 收信箱：http://$CFG_MP_WEB"
    fi
  else
    echo "没找到 mailpit（brew install mailpit），验证码邮件将发不出去" >&2
  fi
fi

echo "站点：http://${CFG_HTTP}   管理后台：http://${CFG_HTTP}/_/"
if [ "${CFG_HTTP%%:*}" = "0.0.0.0" ]; then
  LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}')"
  [ -n "$LAN_IP" ] && echo "局域网（同学用）：http://${LAN_IP}:${CFG_HTTP##*:}   验证码在本机 Mailpit 里，需要你转告"
fi
echo "校内域名：$OPENPH_CAMPUS_DOMAINS    （Ctrl+C 退出）"

# 3) PocketBase（同时托管前端 ../web）
./bin/pocketbase serve --http "$CFG_HTTP" \
  --dir "$ROOT/pb_data" --hooksDir "$ROOT/pb_hooks" --migrationsDir "$ROOT/pb_migrations" \
  --publicDir "$ROOT/../web"
