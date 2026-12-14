#!/usr/bin/env bash
# OpenPH 后端看门狗：由 openph-deploy 自己的 crontab 每分钟运行一次（不需要 root）。
#
# 每次运行（之后的 55 秒里每 5 秒看一次）做这些事：
#   1. 服务器上没有 PocketBase 程序（或版本不对）→ 下载固定版本，核对 SHA-256 后再用；
#   2. 后端没在跑 → 启动；
#   3. 后端代码（GitHub Actions 同步过来的 pb_hooks / pb_migrations）变了 → 等它传完、不再变化，
#      复制成一个固定的版本目录 releases/<哈希>，再重启到这个版本，让新代码和数据库迁移生效；
#   4. 新版本起不来 → 自动回到上一个能用的版本，并记下这个坏版本，不会每分钟反复重试。
#
# 为什么要复制成版本目录：部署会直接覆盖同步目录，如果后端直接从那里读代码，正在运行的旧后端
# 会在重启前读到一半新、一半旧的文件（require 是用到时才读盘的）。现在后端只读自己的版本目录。
#
# 同步目录：/opt/openph-site/deploy/backend/（每次部署被覆盖，不放数据）
# 版本目录：~/openph-backend/releases/<哈希>/（保留最近 3 个）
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
HASH_FILE="$HOME_DIR/code.sha256"          # 正在运行的版本
FAILED_FILE="$HOME_DIR/code.failed.sha256"  # 起不来的版本，不再自动重试
RELEASES="$HOME_DIR/releases"
LISTEN="127.0.0.1:8090"
KEEP_RELEASES=3

mkdir -p "$HOME_DIR/bin" "$LOG_DIR" "$RELEASES"
chmod 700 "$HOME_DIR"

log() { printf '%s %s\n' "$(date '+%F %T')" "$*" >>"$LOG_DIR/run.log"; [ -t 1 ] && echo "$*" || true; }

# 同一时间只允许一个实例。cron 那次拿不到锁就直接退出；手动命令最多等 70 秒（cron 那次最多跑 60 秒）。
exec 9>"$HOME_DIR/.run.lock"
if [ "${1:-check}" = "check" ]; then
  flock -n 9 || exit 0
else
  flock -w 70 9 || { echo "看门狗正忙，稍后再试" >&2; exit 1; }
fi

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

# 某个目录里 pb_hooks + pb_migrations 的哈希（默认是同步目录）
code_hash() {
  (cd "${1:-$CODE}" && find . -type f \( -path './pb_hooks/*' -o -path './pb_migrations/*' \) -print0 | sort -z | xargs -0 sha256sum) | sha256sum | cut -d' ' -f1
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

# 把同步目录复制成版本目录，输出版本目录路径。复制到临时目录再改名，保证版本目录要么完整要么不存在。
stage_release() {
  local hash="$1" dir="$RELEASES/$1"
  if [ ! -d "$dir" ]; then
    rm -rf "$dir.tmp"
    mkdir -p "$dir.tmp"
    cp -a "$CODE/pb_hooks" "$CODE/pb_migrations" "$dir.tmp/"
    # 复制过程中又被部署改了：放弃，下一轮再来
    if [ "$(code_hash "$dir.tmp")" != "$hash" ]; then rm -rf "$dir.tmp"; return 1; fi
    mv "$dir.tmp" "$dir"
  fi
  echo "$dir"
}

# 只留最近 KEEP_RELEASES 个版本，正在用的那个一定留着
prune_releases() {
  local cur
  cur="$(cat "$HASH_FILE" 2>/dev/null || true)"
  ls -1t "$RELEASES" 2>/dev/null | grep -v '\.tmp$' | tail -n +$((KEEP_RELEASES + 1)) | while read -r old; do
    [ "$old" = "$cur" ] || rm -rf "${RELEASES:?}/$old"
  done
}

# 用某个版本目录启动后端，等 /api/health 通了才算成功
start_release() {
  local dir="$1" hash
  hash="$(basename "$dir")"
  [ -d "$dir/pb_hooks" ] && [ -d "$dir/pb_migrations" ] || { log "版本目录不完整：$dir"; return 1; }
  [ -f "$ENV_FILE" ] || { log "找不到 $ENV_FILE（先运行 backend-setup.sh）"; exit 1; }
  ensure_binary

  # 日志超过 20 MB 就换一个文件，只留上一份
  if [ -f "$LOG_DIR/pocketbase.log" ] && [ "$(stat -c %s "$LOG_DIR/pocketbase.log")" -gt 20971520 ]; then
    mv -f "$LOG_DIR/pocketbase.log" "$LOG_DIR/pocketbase.log.1"
  fi

  (
    exec 9>&-   # 不把看门狗的锁传给后端进程，否则锁永远不释放，之后每分钟的检查都会直接退出
    set -a
    # shellcheck disable=SC1090
    . "$ENV_FILE"
    set +a
    exec setsid "$BIN" serve \
      --http="$LISTEN" \
      --dir="$DATA" \
      --hooksDir="$dir/pb_hooks" \
      --migrationsDir="$dir/pb_migrations" \
      --hooksWatch=false
  ) </dev/null >>"$LOG_DIR/pocketbase.log" 2>&1 &
  echo $! >"$PID_FILE"

  # 等它起来（最多 15 秒）
  for _ in $(seq 1 60); do
    if curl -fs "http://$LISTEN/api/health" >/dev/null 2>&1; then
      echo "$hash" >"$HASH_FILE"
      log "后端已启动（pid $(cat "$PID_FILE")，代码 ${hash:0:12}）"
      return 0
    fi
    kill -0 "$(cat "$PID_FILE")" 2>/dev/null || break
    sleep 0.25
  done
  log "后端没能启动（代码 ${hash:0:12}），pocketbase.log 最后几行："
  tail -n 20 "$LOG_DIR/pocketbase.log" >>"$LOG_DIR/run.log" || true
  [ -t 1 ] && tail -n 20 "$LOG_DIR/pocketbase.log" || true
  stop
  return 1
}

# 换到同步目录里的新代码；新代码起不来就回到原来的版本
deploy_new() {
  local new="$1" dir prev
  dir="$(stage_release "$new")" || return 0
  prev="$(cat "$HASH_FILE" 2>/dev/null || true)"
  stop
  if start_release "$dir"; then
    rm -f "$FAILED_FILE"
    prune_releases
    return 0
  fi
  echo "$new" >"$FAILED_FILE"
  log "新代码 ${new:0:12} 起不来，已记下，不会自动重试（修好再部署一次即可）"
  if [ -n "$prev" ] && [ -d "$RELEASES/$prev" ]; then
    log "回到上一个版本 ${prev:0:12}"
    start_release "$RELEASES/$prev" || log "上一个版本也起不来，需要人工处理"
  fi
}

# 看一轮：该启动就启动，代码变了就换
check_once() {
  [ -d "$CODE/pb_hooks" ] && [ -d "$CODE/pb_migrations" ] || { log "找不到后端代码 $CODE（还没部署？）"; exit 1; }
  local new
  new="$(code_hash)"
  if running_pid >/dev/null; then
    if [ "$new" = "$(cat "$HASH_FILE" 2>/dev/null)" ]; then
      # 从旧版看门狗升级过来时还没有版本目录：补一份，之后出问题才有地方回退
      [ -d "$RELEASES/$new" ] || stage_release "$new" >/dev/null || true
      return 0
    fi
    [ "$new" = "$(cat "$FAILED_FILE" 2>/dev/null)" ] && return 0
    # 部署可能还在传文件：3 秒内不再变化才动手
    sleep 3
    [ "$(code_hash)" = "$new" ] || return 0
    log "检测到新部署的后端代码 ${new:0:12}，切换"
    deploy_new "$new"
  else
    # 没在跑（刚开机或崩溃了）：有没试过的新代码就用新代码，否则用最近一次能跑的版本
    if [ "$new" != "$(cat "$FAILED_FILE" 2>/dev/null)" ]; then
      deploy_new "$new"
    else
      local cur
      cur="$(cat "$HASH_FILE" 2>/dev/null || true)"
      if [ -n "$cur" ] && [ -d "$RELEASES/$cur" ]; then start_release "$RELEASES/$cur" || true
      else log "没有能用的版本可以启动，需要人工处理"; fi
    fi
  fi
}

case "${1:-check}" in
  check)
    # cron 每分钟调用一次；这一分钟里每 5 秒看一次，部署后 5~10 秒内就能换上新代码
    end=$((SECONDS + ${OPENPH_CHECK_SECONDS:-55}))
    while :; do
      check_once
      [ "$SECONDS" -lt "$end" ] || break
      sleep 5
    done
    ;;
  restart)
    # 手动重启：按同步目录里的代码重新来（也会清掉「坏版本」记录，再试一次）
    rm -f "$FAILED_FILE"
    new="$(code_hash)"
    deploy_new "$new"
    running_pid >/dev/null || exit 1
    ;;
  stop) stop ;;
  binary) ensure_binary ;;
  status)
    if pid="$(running_pid)"; then
      echo "运行中：pid $pid，代码 $(cut -c1-12 "$HASH_FILE")，同步目录 $(code_hash | cut -c1-12)"
      [ -f "$FAILED_FILE" ] && echo "起不来、没有自动重试的版本：$(cut -c1-12 "$FAILED_FILE")"
      curl -fs "http://$LISTEN/api/health" && echo
    else
      echo "没在运行"
    fi
    tail -n 5 "$LOG_DIR/run.log" 2>/dev/null || true
    ;;
  *) echo "用法：$0 [check|restart|stop|status|binary]" >&2; exit 2 ;;
esac
