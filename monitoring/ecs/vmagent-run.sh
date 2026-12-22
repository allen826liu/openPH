#!/usr/bin/env bash
# OpenPH 轻量指标采集看门狗（可选，不需要 root）：
# 使用 VictoriaMetrics vmagent（约 15~20 MB 内存，硬上限 48 MB）从本机 PocketBase 采集
# http://127.0.0.1:8090/api/openph/metrics 并 remote_write 到 Grafana Cloud（或其他兼容端）。
# 这样 890 MB 共享 ECS 上无需运行 Grafana 和 Prometheus，彻底避免 OOM。
#
# 配置：~/openph-metrics/.env（权限 600，不进仓库），必填项：
#   GRAFANA_REMOTE_WRITE_URL=https://prometheus-prod-xx.grafana.net/api/prom/push
#   GRAFANA_REMOTE_WRITE_USER=<Grafana Cloud Prometheus 用户名 / 数字 ID>
#   GRAFANA_REMOTE_WRITE_PASS=<Grafana Cloud Access Policy Token (metrics:write)>
# 可选项：
#   OPENPH_METRICS_TOKEN=...        # 留空时自动从 ~/openph-backend/.env 读取
#   OPENPH_METRICS_INSTANCE=openph.cn
#   OPENPH_SCRAPE_INTERVAL=30s
#
# 用法：
#   bash vmagent-run.sh             检查并按需启动（适合放入 openph-deploy 的 crontab）
#   bash vmagent-run.sh restart     重启（重读 .env 后刷新配置）
#   bash vmagent-run.sh stop        停止
#   bash vmagent-run.sh status      查看状态与内存占用
#   bash vmagent-run.sh binary      只下载并校验 vmagent 二进制
set -euo pipefail

VM_VERSION="v1.159.0"
declare -A VM_TAR_SHA256=(
  [amd64]="e1a46285b8336b9f626a4e4291c8dc51d690f69e2dc7405bc6c14ec052c8715b"
  [arm64]="314c108d5858f5c8e1d5c3fa21cfb2fb77594374926ad0a9c646b921cdf26b16"
)
declare -A VM_BIN_SHA256=(
  [amd64]="3e2d1ee5c0d603062bbf42ce9f044af31dc2fc1ea28cdd44965d1523d9cd5891"
  [arm64]="3626251f5fdd17f2d7038cfc587553f1b2ef4f554c25c662ef911342571d26e1"
)

HOME_DIR="${OPENPH_METRICS_HOME:-$HOME/openph-metrics}"
BACKEND_ENV="${OPENPH_BACKEND_HOME:-$HOME/openph-backend}/.env"
ENV_FILE="$HOME_DIR/.env"
BIN="$HOME_DIR/bin/vmagent"
LOG_DIR="$HOME_DIR/logs"
DATA_DIR="$HOME_DIR/tmpdata"
PID_FILE="$HOME_DIR/vmagent.pid"
SCRAPE_FILE="$HOME_DIR/scrape.yml"
TOKEN_FILE="$HOME_DIR/metrics.token"
PASS_FILE="$HOME_DIR/remote_write.pass"
LISTEN="${OPENPH_VMAGENT_LISTEN:-127.0.0.1:8429}"

mkdir -p "$HOME_DIR/bin" "$LOG_DIR" "$DATA_DIR"
chmod 700 "$HOME_DIR"

log() { printf '%s %s\n' "$(date '+%F %T')" "$*" >>"$LOG_DIR/run.log"; [ -t 1 ] && echo "$*" || true; }

exec 9>"$HOME_DIR/.run.lock"
if [ "${1:-check}" = "check" ]; then
  flock -n 9 || exit 0
else
  flock -w 30 9 || { echo "vmagent 看门狗正忙，稍后再试" >&2; exit 1; }
fi

detect_arch() {
  case "$(uname -m)" in
    x86_64|amd64) echo amd64 ;;
    aarch64|arm64) echo arm64 ;;
    *) log "不支持的 CPU 架构：$(uname -m)"; exit 1 ;;
  esac
}

ensure_binary() {
  local arch
  arch="$(detect_arch)"
  if [ -x "$BIN" ] && echo "${VM_BIN_SHA256[$arch]}  $BIN" | sha256sum -c --quiet - 2>/dev/null; then
    return 0
  fi
  local tar="vmutils-linux-${arch}-${VM_VERSION}.tar.gz"
  local tmp
  tmp="$(mktemp -d)"
  log "下载 VictoriaMetrics vmagent $VM_VERSION ($arch)"
  curl -fsSL --retry 3 -o "$tmp/$tar" \
    "https://github.com/VictoriaMetrics/VictoriaMetrics/releases/download/${VM_VERSION}/${tar}"
  echo "${VM_TAR_SHA256[$arch]}  $tmp/$tar" | sha256sum -c --quiet - || {
    log "压缩包 SHA-256 校验失败，拒绝使用"
    rm -rf "$tmp"
    exit 1
  }
  tar -xzf "$tmp/$tar" -C "$tmp" vmagent-prod
  echo "${VM_BIN_SHA256[$arch]}  $tmp/vmagent-prod" | sha256sum -c --quiet - || {
    log "vmagent 二进制 SHA-256 校验失败，拒绝使用"
    rm -rf "$tmp"
    exit 1
  }
  install -m 755 "$tmp/vmagent-prod" "$BIN"
  rm -rf "$tmp"
  log "vmagent 已就绪：$("$BIN" --version 2>&1 | head -n 1)"
}

running_pid() {
  [ -f "$PID_FILE" ] || return 1
  local pid
  pid="$(cat "$PID_FILE")"
  [ -n "$pid" ] && [ -r "/proc/$pid/cmdline" ] && tr '\0' ' ' <"/proc/$pid/cmdline" | grep -q "$BIN" || return 1
  echo "$pid"
}

stop() {
  local pid
  pid="$(running_pid)" || return 0
  log "停止 vmagent（pid $pid）"
  kill "$pid" 2>/dev/null || true
  for _ in $(seq 1 30); do kill -0 "$pid" 2>/dev/null || break; sleep 0.2; done
  kill -9 "$pid" 2>/dev/null || true
  rm -f "$PID_FILE"
}

load_env() {
  [ -f "$ENV_FILE" ] || { log "找不到 $ENV_FILE（请先按 monitoring/README.md 创建配置）"; exit 1; }
  set -a
  if [ -f "$BACKEND_ENV" ]; then
    # shellcheck disable=SC1090
    . "$BACKEND_ENV"
  fi
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  set +a

  : "${OPENPH_METRICS_TOKEN:?请在 $ENV_FILE 或 $BACKEND_ENV 中设置 OPENPH_METRICS_TOKEN}"
  : "${GRAFANA_REMOTE_WRITE_URL:?请在 $ENV_FILE 中设置 GRAFANA_REMOTE_WRITE_URL}"
  : "${GRAFANA_REMOTE_WRITE_USER:?请在 $ENV_FILE 中设置 GRAFANA_REMOTE_WRITE_USER}"
  : "${GRAFANA_REMOTE_WRITE_PASS:?请在 $ENV_FILE 中设置 GRAFANA_REMOTE_WRITE_PASS}"
}

write_config() {
  local interval="${OPENPH_SCRAPE_INTERVAL:-30s}"
  local instance="${OPENPH_METRICS_INSTANCE:-openph.cn}"
  local target="${OPENPH_PB_LISTEN:-127.0.0.1:8090}"

  umask 077
  printf '%s' "$OPENPH_METRICS_TOKEN" >"$TOKEN_FILE"
  printf '%s' "$GRAFANA_REMOTE_WRITE_PASS" >"$PASS_FILE"
  cat >"$SCRAPE_FILE" <<EOF
global:
  scrape_interval: ${interval}

scrape_configs:
  - job_name: openph
    scheme: http
    metrics_path: /api/openph/metrics
    authorization:
      type: Bearer
      credentials_file: ${TOKEN_FILE}
    static_configs:
      - targets:
          - "${target}"
        labels:
          instance: "${instance}"
          service: "openph"
EOF
  umask 022
}

start() {
  load_env
  ensure_binary
  write_config

  if [ -f "$LOG_DIR/vmagent.log" ] && [ "$(stat -c %s "$LOG_DIR/vmagent.log")" -gt 10485760 ]; then
    mv -f "$LOG_DIR/vmagent.log" "$LOG_DIR/vmagent.log.1"
  fi

  (
    exec 9>&-
    exec setsid "$BIN" \
      -httpListenAddr="$LISTEN" \
      -promscrape.config="$SCRAPE_FILE" \
      -remoteWrite.url="$GRAFANA_REMOTE_WRITE_URL" \
      -remoteWrite.basicAuth.username="$GRAFANA_REMOTE_WRITE_USER" \
      -remoteWrite.basicAuth.passwordFile="$PASS_FILE" \
      -remoteWrite.tmpDataPath="$DATA_DIR" \
      -remoteWrite.maxDiskUsagePerURL=32MB \
      -memory.allowedBytes=48MB
  ) </dev/null >>"$LOG_DIR/vmagent.log" 2>&1 &
  echo $! >"$PID_FILE"

  for _ in $(seq 1 20); do
    if curl -fs "http://$LISTEN/health" >/dev/null 2>&1; then
      log "vmagent 已启动（pid $(cat "$PID_FILE")）"
      return 0
    fi
    kill -0 "$(cat "$PID_FILE")" 2>/dev/null || break
    sleep 0.25
  done
  log "vmagent 启动失败，最近日志："
  tail -n 20 "$LOG_DIR/vmagent.log" >>"$LOG_DIR/run.log" || true
  [ -t 1 ] && tail -n 20 "$LOG_DIR/vmagent.log" || true
  stop
  return 1
}

case "${1:-check}" in
  check)
    running_pid >/dev/null || start
    ;;
  restart)
    stop
    start
    ;;
  stop)
    stop
    ;;
  binary)
    ensure_binary
    ;;
  status)
    if pid="$(running_pid)"; then
      rss="$(awk '/^VmRSS:/{print $2 " " $3}' "/proc/$pid/status" 2>/dev/null || echo "unknown")"
      echo "运行中：pid $pid，内存 $rss"
      curl -fs "http://$LISTEN/health" && echo
    else
      echo "没在运行"
    fi
    tail -n 5 "$LOG_DIR/run.log" 2>/dev/null || true
    ;;
  *)
    echo "用法：$0 [check|restart|stop|status|binary]" >&2
    exit 2
    ;;
esac
