#!/usr/bin/env bash
# OpenPH 后端看门狗：由 openph-deploy 自己的 crontab 每分钟运行一次（不需要 root）。
#
# 每次运行做三件事：
#   1. 服务器上没有 PocketBase 程序（或版本不对）→ 下载固定版本，核对 SHA-256 后再用；
#   2. 后端没在跑 → 启动；
#   3. 后端代码（GitHub Actions 同步过来的 pb_hooks / pb_migrations）变了 → 重启，让新代码和数据库迁移生效。
#
# 代码：/opt/openph-site/deploy/backend/（每次部署被覆盖，不放数据）
# 数据：~/openph-backend/（.env、pb_data、日志；部署不会碰）
#
# 手动用法：
#   bash backend-run.sh             检查并按需启动 / 重启（cron 就是这样调用的）
#   bash backend-run.sh restart     强制重启
#   bash backend-run.sh stop        停止（注意：cron 下一分钟会再启动；要彻底停先 crontab -e 删掉那两行）
#   bash backend-run.sh status      看状态
#   bash backend-run.sh binary      只下载 / 校验程序
set -euo pipefail

PB_VERSION="0.40.6"
declare -A PB_SHA256=(
  [amd64]="0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f"
  [arm64]="d22c66ceb67ca92b7d767f36d826e848a276bcfa3c197ead20bf87c42208984f"
)

CODE="${OPENPH_BACKEND_CODE:-/opt/openph-site/deploy/backend}"
HOME_DIR="${OPENPH_BACKEND_HOME:-$HOME/openph-backend}"
BIN="$HOME_DIR/bin/pocketbase"
ENV_FILE="$HOME_DIR/.env"
DATA="$HOME_DIR/pb_data"
LOG_DIR="$HOME_DIR/logs"
PID_FILE="$HOME_DIR/pocketbase.pid"
HASH_FILE="$HOME_DIR/code.sha256"
LISTEN="127.0.0.1:8090"

mkdir -p "$HOME_DIR/bin" "$LOG_DIR"
chmod 700 "$HOME_DIR"

log() { printf '%s %s\n' "$(date '+%F %T')" "$*" >>"$LOG_DIR/run.log"; [ -t 1 ] && echo "$*" || true; }

# 同一时间只允许一个实例（cron 每分钟一次，避免上一次还没跑完）
exec 9>"$HOME_DIR/.run.lock"
flock -n 9 || exit 0

ensure_binary() {
  if [ -x "$BIN" ] && "$BIN" --version 2>/dev/null | grep -q "version $PB_VERSION\$"; then
    return 0
  fi
  local arch
  case "$(uname -m)" in
    x86_64|amd64) arch=amd64 ;;
    aarch64|arm64) arch=arm64 ;;
    *) log "不支持的 CPU 架构：$(uname -m)"; exit 1 ;;
  esac
  local zip="pocketbase_${PB_VERSION}_linux_${arch}.zip"
  local tmp
  tmp="$(mktemp -d)"
  log "下载 PocketBase $PB_VERSION ($arch)"
  curl -fsSL --retry 3 -o "$tmp/$zip" \
    "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/${zip}"
  echo "${PB_SHA256[$arch]}  $tmp/$zip" | sha256sum -c --quiet - || { log "SHA-256 不对，拒绝使用"; rm -rf "$tmp"; exit 1; }
  python3 -c 'import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extract("pocketbase", sys.argv[2])' "$tmp/$zip" "$tmp" 2>/dev/null \
    || (cd "$tmp" && unzip -q "$zip" pocketbase)
  install -m 755 "$tmp/pocketbase" "$BIN"
  rm -rf "$tmp"
  log "PocketBase 已就绪：$("$BIN" --version)"
}

code_hash() {
  (cd "$CODE" && find . -type f \( -path './pb_hooks/*' -o -path './pb_migrations/*' \) -print0 | sort -z | xargs -0 sha256sum) | sha256sum | cut -d' ' -f1
}

running_pid() {
  [ -f "$PID_FILE" ] || return 1
  local pid
  pid="$(cat "$PID_FILE")"
  [ -n "$pid" ] && [ -r "/proc/$pid/cmdline" ] && tr '\0' ' ' <"/proc/$pid/cmdline" | grep -q "$BIN serve" || return 1
  echo "$pid"
}

stop() {
  local pid
  pid="$(running_pid)" || return 0
  log "停止后端（pid $pid）"
  kill "$pid" 2>/dev/null || true
  for _ in $(seq 1 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.2; done
  kill -9 "$pid" 2>/dev/null || true
  rm -f "$PID_FILE"
}

start() {
  [ -d "$CODE/pb_hooks" ] && [ -d "$CODE/pb_migrations" ] || { log "找不到后端代码 $CODE（还没部署？）"; exit 1; }
  [ -f "$ENV_FILE" ] || { log "找不到 $ENV_FILE（先运行 backend-setup.sh）"; exit 1; }
  ensure_binary

  # 日志超过 20 MB 就换一个文件，只留上一份
  if [ -f "$LOG_DIR/pocketbase.log" ] && [ "$(stat -c %s "$LOG_DIR/pocketbase.log")" -gt 20971520 ]; then
    mv -f "$LOG_DIR/pocketbase.log" "$LOG_DIR/pocketbase.log.1"
  fi

  local hash
  hash="$(code_hash)"
  (
    exec 9>&-   # 不把看门狗的锁传给后端进程，否则锁永远不释放，之后每分钟的检查都会直接退出
    set -a
    # shellcheck disable=SC1090
    . "$ENV_FILE"
    set +a
    exec setsid "$BIN" serve \
      --http="$LISTEN" \
      --dir="$DATA" \
      --hooksDir="$CODE/pb_hooks" \
      --migrationsDir="$CODE/pb_migrations" \
      --hooksWatch=false
  ) </dev/null >>"$LOG_DIR/pocketbase.log" 2>&1 &
  echo $! >"$PID_FILE"
  echo "$hash" >"$HASH_FILE"

  # 等它起来
  for _ in $(seq 1 30); do
    if curl -fs "http://$LISTEN/api/health" >/dev/null 2>&1; then
      log "后端已启动（pid $(cat "$PID_FILE")，代码 ${hash:0:12}）"
      return 0
    fi
    kill -0 "$(cat "$PID_FILE")" 2>/dev/null || break
    sleep 0.5
  done
  log "后端没能启动，看 $LOG_DIR/pocketbase.log 最后几行："
  tail -n 20 "$LOG_DIR/pocketbase.log" >>"$LOG_DIR/run.log" || true
  [ -t 1 ] && tail -n 20 "$LOG_DIR/pocketbase.log" || true
  rm -f "$PID_FILE"
  exit 1
}

case "${1:-check}" in
  check)
    if pid="$(running_pid)"; then
      if [ "$(code_hash)" != "$(cat "$HASH_FILE" 2>/dev/null)" ]; then
        log "检测到新部署的后端代码，重启"
        stop
        start
      fi
    else
      start
    fi
    ;;
  restart) stop; start ;;
  stop) stop ;;
  binary) ensure_binary ;;
  status)
    if pid="$(running_pid)"; then
      echo "运行中：pid $pid，代码 $(cut -c1-12 "$HASH_FILE")"
      curl -fs "http://$LISTEN/api/health" && echo
    else
      echo "没在运行"
    fi
    tail -n 5 "$LOG_DIR/run.log" 2>/dev/null || true
    ;;
  *) echo "用法：$0 [check|restart|stop|status|binary]" >&2; exit 2 ;;
esac
