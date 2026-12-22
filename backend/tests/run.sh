#!/usr/bin/env bash
# 起一套完全独立的 PocketBase + Mailpit（临时数据目录、另外的端口），跑冒烟测试，结束后清理。
# 不碰 backend/pb_data。
set -u
cd "$(dirname "$0")/.."
ROOT="$(pwd)"

PB_PORT="${TEST_PB_PORT:-18091}"
SMTP_PORT="${TEST_SMTP_PORT:-11025}"
MAIL_PORT="${TEST_MAIL_PORT:-18025}"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/openph-test.XXXXXX")"
PIDS=()

cleanup() {
  for p in "${PIDS[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null; done
  sleep 0.3
  for p in "${PIDS[@]:-}"; do [ -n "$p" ] && kill -9 "$p" 2>/dev/null; done
  rm -rf "$TMP"
}
trap cleanup EXIT INT TERM

for port in "$PB_PORT" "$SMTP_PORT" "$MAIL_PORT"; do
  if lsof -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "端口 $port 已被占用，换一个：TEST_PB_PORT / TEST_SMTP_PORT / TEST_MAIL_PORT" >&2
    exit 2
  fi
done
[ -x bin/pocketbase ] || { echo "找不到 backend/bin/pocketbase" >&2; exit 2; }
command -v mailpit >/dev/null || { echo "找不到 mailpit（brew install mailpit）" >&2; exit 2; }

mailpit --listen "127.0.0.1:$MAIL_PORT" --smtp "127.0.0.1:$SMTP_PORT" >"$TMP/mailpit.log" 2>&1 &
PIDS+=($!)

export OPENPH_CAMPUS_DOMAINS="campus.test, Other.EDU"
export OPENPH_SMTP_HOST=127.0.0.1 OPENPH_SMTP_PORT="$SMTP_PORT" OPENPH_SMTP_USER= OPENPH_SMTP_PASS=
export OPENPH_SMTP_SENDER="no-reply@openph.test"
export OPENPH_APP_URL="http://127.0.0.1:$PB_PORT"
export OPENPH_RATE_LIMIT=off   # 测试里同一个 IP 会注册很多账号，关掉按 IP 的限流
export OPENPH_TREE_OPEN=on   # 圣诞树留言板测试时强制开放
export OPENPH_PRIVATE_QUOTA_MB=1   # 私密空间限额测试用小一点
export OPENPH_METRICS_TOKEN="openph-smoke-metrics-token"   # 测试 /api/openph/metrics 鉴权与输出

# 必须先建 superuser 再 serve：空数据目录直接 serve 会在浏览器里弹出安装页
SU_EMAIL="test-admin@openph.test"
SU_PASS="$(LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24)"
./bin/pocketbase superuser upsert "$SU_EMAIL" "$SU_PASS" --dir "$TMP/pb_data" --migrationsDir "$ROOT/pb_migrations" >/dev/null 2>&1 \
  || { echo "创建测试 superuser 失败" >&2; exit 2; }

./bin/pocketbase serve --dir "$TMP/pb_data" --hooksDir "$ROOT/pb_hooks" --hooksWatch=false --dev \
  --migrationsDir "$ROOT/pb_migrations" --http "127.0.0.1:$PB_PORT" >"$TMP/pb.log" 2>&1 &
PIDS+=($!)

ok=0
for _ in $(seq 1 60); do
  curl -sf "http://127.0.0.1:$PB_PORT/api/health" >/dev/null 2>&1 && curl -sf "http://127.0.0.1:$MAIL_PORT/api/v1/info" >/dev/null 2>&1 && { ok=1; break; }
  sleep 0.5
done
if [ "$ok" != 1 ]; then
  echo "服务没起来，PocketBase 日志：" >&2; tail -20 "$TMP/pb.log" >&2
  exit 2
fi

PB_URL="http://127.0.0.1:$PB_PORT" MAILPIT_URL="http://127.0.0.1:$MAIL_PORT" \
METRICS_TOKEN="$OPENPH_METRICS_TOKEN" \
SU_EMAIL="$SU_EMAIL" SU_PASS="$SU_PASS" node tests/smoke.mjs
code=$?
if [ "$code" != 0 ]; then
  echo "---- PocketBase 日志（最后 15 行）----"; tail -40 "$TMP/pb.log"
fi
exit "$code"
