# OpenPH Grafana 监控面板

一套开箱即用的 Prometheus + Grafana 监控方案，覆盖四个核心维度：

1. **API 调用次数**：总调用数、每分钟调用速率（按 `2xx / 4xx / 5xx` 分组）、Top 10 热门接口、全接口明细表。
2. **API 延迟（Latency）**：全局 `P50 / P95 / P99 / Avg`、Top 10 最慢接口（P95）、各接口平均与 P95 延迟明细。
3. **服务器 CPU 使用率**：总 CPU %、按 `user / system / iowait / steal` 模式堆叠图（共享 ECS 上可直接看出宿主机 CPU 争抢）、1/5/15 分钟系统负载与核数对比。
4. **服务器内存使用率**：总内存使用率（按 890 MB 共享 ECS 设定 `75%` 预警 / `88%` 告警）、总内存 / 已用 / 可用 / 缓存 / Swap 曲线、PocketBase 自身进程 `VmRSS` 与实时 SSE 连接数。

---

## 架构说明（适配 890 MB 共享 ECS）

- **指标暴露（零额外守护进程、零 root 权限）**：PocketBase 后端通过 `backend/pb_hooks/metrics.pb.js`（及 `metrics.js`）拦截所有 `/api/*` 请求记录计数与直方图，并在抓取时按需读取 Linux `/proc/stat`、`/proc/meminfo`、`/proc/loadavg`、`/proc/self/status`，通过 `GET /api/openph/metrics` 以标准 Prometheus 文本格式输出。
- **默认关闭 + Bearer 鉴权**：只有在环境变量中配置 `OPENPH_METRICS_TOKEN` 后才会启用 `/api/openph/metrics`（需要 `Authorization: Bearer <token>`）；未设置时返回 `404`。
- **为什么不在 ECS 上直接跑 Grafana + Prometheus**：`openph.cn` 所在阿里云香港 ECS 总内存约 890 MB 且多站共享，直接部署 Grafana + Prometheus（合计 250–450 MB）存在 OOM 风险。下面提供两种轻量方案。

---

## 方案 A（推荐线上 24/7 监控）：Grafana Cloud Free + ECS 轻量 `vmagent`

Grafana Cloud 免费版永久提供 1 万条活跃 Prometheus 指标与 14 天留存，ECS 上只需运行一个无 root 的 VictoriaMetrics `vmagent`（实测约 15–20 MB 内存，硬上限 `48 MB`），定期抓取本机 `127.0.0.1:8090/api/openph/metrics` 并推送到 Grafana Cloud。

### 1. 在 ECS 上启用 PocketBase 指标接口

在服务器 `~/openph-backend/.env` 中追加一行随机令牌（权限保持 `600`）：

```bash
echo "OPENPH_METRICS_TOKEN=$(openssl rand -hex 24)" >> ~/openph-backend/.env
bash /opt/openph-site/deploy/backend-run.sh restart
```

本机验证：

```bash
TOKEN=$(grep '^OPENPH_METRICS_TOKEN=' ~/openph-backend/.env | cut -d= -f2-)
curl -fsS -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8090/api/openph/metrics | head -n 30
```

### 2. 在 Grafana Cloud 创建推送凭据并导入面板

1. 登录 [Grafana Cloud](https://grafana.com/)（Free 账号），进入 **Connections → Add new connection → Hosted Prometheus metrics**，获取：
   - Remote Write URL（形如 `https://prometheus-prod-xx.grafana.net/api/prom/push`）
   - Username（数字实例 ID）
   - Access Policy Token（只需勾选 `metrics:write` 权限）
2. 在 Grafana 左侧 **Dashboards → New → Import**，上传本仓库的 [`monitoring/grafana/dashboards/openph-overview.json`](grafana/dashboards/openph-overview.json)，顶部「数据源」下拉选择你的 Grafana Cloud Prometheus 数据源即可。

### 3. 在 ECS 上启动 `vmagent`（无 root，走 `openph-deploy` crontab）

创建 `~/openph-metrics/.env`（权限 `600`）：

```bash
mkdir -p ~/openph-metrics && chmod 700 ~/openph-metrics
cat > ~/openph-metrics/.env <<'EOF'
GRAFANA_REMOTE_WRITE_URL=https://prometheus-prod-xx.grafana.net/api/prom/push
GRAFANA_REMOTE_WRITE_USER=123456
GRAFANA_REMOTE_WRITE_PASS=glc_xxx
OPENPH_METRICS_INSTANCE=openph.cn
OPENPH_SCRAPE_INTERVAL=30s
EOF
chmod 600 ~/openph-metrics/.env
```

说明：`OPENPH_METRICS_TOKEN` 会自动从 `~/openph-backend/.env` 读取，无需重复填写。

将 `monitoring/ecs/vmagent-run.sh` 下载到服务器并测试：

```bash
curl -fsSL https://raw.githubusercontent.com/allen826liu/openPH/main/monitoring/ecs/vmagent-run.sh -o ~/openph-metrics/vmagent-run.sh
chmod +x ~/openph-metrics/vmagent-run.sh
bash ~/openph-metrics/vmagent-run.sh restart
bash ~/openph-metrics/vmagent-run.sh status
```

`crontab -e` 追加两行（自动拉起）：

```cron
@reboot bash ~/openph-metrics/vmagent-run.sh >/dev/null 2>&1
*/5 * * * * bash ~/openph-metrics/vmagent-run.sh >/dev/null 2>&1
```

---

## 方案 B（本机 / 独立主机一键启动）：Docker Compose

适合在开发机或另一台独立主机上运行完整的 Prometheus + Grafana（自动预配置数据源和面板，打开即看，**ECS 上零额外进程**）：

```bash
cd monitoring
cp .env.example .env
# 编辑 .env：填入 OPENPH_METRICS_TOKEN、目标地址（本机 host.docker.internal:8090 或线上 openph.cn）
docker compose up -d
```

打开浏览器访问 `http://localhost:3000`（账号密码见 `.env`），首页默认直接进入「OpenPH 服务与主机监控」面板。

- 监控本地 `backend/dev.sh` 时：先以 `OPENPH_METRICS_TOKEN=你的token bash backend/dev.sh` 启动后端（或在 `backend/config.json` 中填写 `metricsToken`）。
- 监控线上 `openph.cn` 时：在 `monitoring/.env` 中设置 `OPENPH_METRICS_SCHEME=https`、`OPENPH_METRICS_TARGET=openph.cn`、`OPENPH_METRICS_INSTANCE=openph.cn`，与服务器 `~/openph-backend/.env` 中的 `OPENPH_METRICS_TOKEN` 保持一致。

---

## 指标清单

| 指标名 | 类型 | 说明 |
| :--- | :--- | :--- |
| `openph_api_requests_total{method,route,status}` | Counter | API 调用次数（路由已归一化为低基数模板，排除 `/api/openph/metrics` 自身） |
| `openph_api_request_duration_seconds_{bucket,sum,count}{method,route}` | Histogram | API 响应延迟（秒），桶边界 `5ms`–`10s`，供 `histogram_quantile` 计算 P50/P95/P99 |
| `openph_api_in_flight_requests` | Gauge | 当前正在处理的非 SSE API 请求数 |
| `openph_realtime_connections` / `_total` | Gauge / Counter | `/api/realtime` SSE 长连接当前数与累计数（单独统计，不污染 HTTP 延迟分布） |
| `openph_host_cpu_seconds_total{mode}` | Counter | Linux `/proc/stat` 各模式累计 CPU 时间（`user/nice/system/idle/iowait/irq/softirq/steal`） |
| `openph_host_cpu_cores` / `openph_host_load{1,5,15}` | Gauge | 逻辑 CPU 核数与 1/5/15 分钟系统负载 |
| `openph_host_memory_{total,available,used,free,buffers,cached}_bytes` | Gauge | Linux `/proc/meminfo` 主机内存各项字节数 |
| `openph_host_memory_used_ratio` | Gauge | 主机内存使用率（`0`–`1`） |
| `openph_host_swap_{total,used}_bytes` | Gauge | Swap 总量与已用量 |
| `openph_process_resident_memory_bytes` / `openph_process_threads` | Gauge | PocketBase 进程常驻内存（`VmRSS`）与线程数 |
| `openph_process_start_time_seconds` / `openph_process_uptime_seconds` | Gauge | PocketBase 启动时间戳与运行时长 |

说明：在 macOS / Windows 本机开发环境中没有 Linux `/proc`，`openph_host_metrics_available` 为 `0`，API 调用次数与延迟面板仍可正常使用；部署到 Linux 服务器后主机 CPU 与内存指标自动生效。
