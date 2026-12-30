// Prometheus metrics collector & exporter for OpenPH PocketBase backend.
// Shared helper module loaded via require(`${__hooks}/metrics.js`).
//
// Design constraints:
// - PocketBase runs a pool of Goja JS runtimes, so per-VM globals are NOT shared across requests.
//   All cross-request counters/histograms live in $app.store() as primitive numbers updated atomically
//   via store.setFunc() (Go sync.RWMutex), avoiding any cross-VM JS object sharing.
// - Strictly bounded cardinality: paths are normalized via Go ServeMux pattern + known collection
//   allowlist + MAX_ROUTES cap so bots/scanners cannot explode memory or Prometheus series.
// - Host CPU & memory are read on-demand from Linux /proc/* (no root, no extra daemon on the
//   shared 890 MB ECS). On non-Linux dev machines (macOS/Windows), host /proc metrics degrade gracefully.

const PREFIX = "openph_m:"
const KEY_START = PREFIX + "start"
const KEY_INFLIGHT = PREFIX + "inflight"
const KEY_RT_ACTIVE = PREFIX + "rt_active"
const KEY_RT_TOTAL = PREFIX + "rt_total"
const KEY_ROUTE_COUNT = PREFIX + "route_count"

const MAX_ROUTES = 200
const USER_HZ = 100

const LATENCY_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]
const CPU_MODES = ["user", "nice", "system", "idle", "iowait", "irq", "softirq", "steal"]
const ALLOWED_METHODS = {
  GET: true,
  POST: true,
  PUT: true,
  PATCH: true,
  DELETE: true,
  HEAD: true,
  OPTIONS: true,
}
const KNOWN_COLLECTIONS = {
  users: true,
  materials: true,
  private_materials: true,
  wishes: true,
  wish_votes: true,
  tree_notes: true,
  my_trees: true,
  tree_letters: true,
  gomoku_rooms: true,
  gomoku_matches: true,
  connect4_rooms: true,
  chess_rooms: true,
  junqi_rooms: true,
  stats_daily: true,
  stats_visitors: true,
  role_log: true,
  otp_log: true,
  openph_kv: true,
  _superusers: true,
}

function escapeLabel(v) {
  return String(v)
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/"/g, '\\"')
}

function fmtNum(v) {
  if (typeof v !== "number" || !isFinite(v)) return "0"
  return String(v)
}

function normalizeMethod(raw) {
  const m = String(raw || "GET").toUpperCase()
  return ALLOWED_METHODS[m] ? m : "OTHER"
}

function normalizeRoute(pattern, path) {
  const cleanPath = String(path || "")
  let p = String(pattern || "").trim()
  // Go 1.22 ServeMux patterns may start with an HTTP verb and/or end with exact-match "{$}"
  p = p.replace(/^[A-Z]+\s+/, "").replace(/\{\$\}$/, "")

  if (!p || p === "/" || p === "/{path...}" || !p.startsWith("/api/")) {
    return "/api/__unmatched__"
  }

  // Enrich generic PocketBase collection/file routes with known OpenPH collection names only.
  if (p.indexOf("/api/collections/{collection}") === 0) {
    const m = cleanPath.match(/^\/api\/collections\/([^/]+)/)
    if (m && KNOWN_COLLECTIONS[m[1]]) {
      p = "/api/collections/" + m[1] + p.slice("/api/collections/{collection}".length)
    }
  } else if (p.indexOf("/api/files/{collection}") === 0) {
    const m = cleanPath.match(/^\/api\/files\/([^/]+)/)
    if (m && KNOWN_COLLECTIONS[m[1]]) {
      p = "/api/files/" + m[1] + p.slice("/api/files/{collection}".length)
    }
  }

  // Strip trailing wildcard marker if any, keep clean path
  return p.length > 120 ? p.slice(0, 120) : p
}

function bucketIndex(durSec) {
  for (let i = 0; i < LATENCY_BUCKETS.length; i++) {
    if (durSec <= LATENCY_BUCKETS[i]) return i
  }
  return LATENCY_BUCKETS.length // +Inf bucket
}

function extractStatus(e, res, err) {
  try {
    if (e && typeof e.status === "function") {
      const s = e.status()
      if (typeof s === "number" && s >= 100 && s <= 599) return s
    }
  } catch (_) {}

  const candidates = [err, res]
  for (let i = 0; i < candidates.length; i++) {
    const obj = candidates[i]
    if (!obj) continue
    if (typeof obj.status === "number" && obj.status >= 100 && obj.status <= 599) return obj.status
    if (obj.value && typeof obj.value.status === "number" && obj.value.status >= 100 && obj.value.status <= 599) {
      return obj.value.status
    }
  }

  // PocketBase router.ToApiError() maps any non-ApiError returned/thrown by a handler to HTTP 400.
  return err ? 400 : 200
}

function resolveRouteKey(store, method, route) {
  const cntKey = PREFIX + "dur_cnt|" + method + "|" + route
  if (store.has(cntKey)) return route

  let allowed = false
  store.setFunc(KEY_ROUTE_COUNT, (old) => {
    const n = typeof old === "number" ? old : 0
    if (n >= MAX_ROUTES) {
      allowed = false
      return n
    }
    allowed = true
    return n + 1
  })
  return allowed ? route : "/api/__other__"
}

function recordRequest(store, method, rawRoute, status, durSec) {
  const route = resolveRouteKey(store, method, rawRoute)
  const reqKey = PREFIX + "req|" + method + "|" + route + "|" + status
  const sumKey = PREFIX + "dur_sum|" + method + "|" + route
  const cntKey = PREFIX + "dur_cnt|" + method + "|" + route
  const bi = bucketIndex(durSec)
  const bKey = PREFIX + "dur_b|" + method + "|" + route + "|" + bi

  store.setFunc(reqKey, (old) => (typeof old === "number" ? old : 0) + 1)
  store.setFunc(sumKey, (old) => (typeof old === "number" ? old : 0) + durSec)
  store.setFunc(cntKey, (old) => (typeof old === "number" ? old : 0) + 1)
  store.setFunc(bKey, (old) => (typeof old === "number" ? old : 0) + 1)
}

function ensureStartTime(store) {
  store.getOrSet(KEY_START, () => Math.floor(Date.now() / 1000))
}

function middleware(e) {
  const req = e && e.request
  const path = (req && req.url && req.url.path) ? String(req.url.path) : ""

  // Only measure /api/* requests; exclude the metrics endpoint itself so scrapes don't skew traffic.
  if (!path.startsWith("/api/") || path === "/api/openph/metrics") {
    return e.next()
  }

  const store = $app.store()
  ensureStartTime(store)

  // SSE realtime streams are long-lived; track active/total connections separately instead of latency.
  if (path === "/api/realtime") {
    store.setFunc(KEY_RT_TOTAL, (old) => (typeof old === "number" ? old : 0) + 1)
    store.setFunc(KEY_RT_ACTIVE, (old) => (typeof old === "number" ? old : 0) + 1)
    try {
      return e.next()
    } finally {
      store.setFunc(KEY_RT_ACTIVE, (old) => Math.max(0, (typeof old === "number" ? old : 0) - 1))
    }
  }

  const startMs = Date.now()
  const method = normalizeMethod(req.method)
  store.setFunc(KEY_INFLIGHT, (old) => (typeof old === "number" ? old : 0) + 1)

  let status = 0
  let caught = null
  try {
    const res = e.next()
    status = extractStatus(e, res, null)
    return res
  } catch (err) {
    caught = err
    status = extractStatus(e, null, err)
    throw err
  } finally {
    const durSec = Math.max(0, (Date.now() - startMs) / 1000)
    store.setFunc(KEY_INFLIGHT, (old) => Math.max(0, (typeof old === "number" ? old : 0) - 1))
    // Read pattern after e.next() as well in case routing/matching populated it during dispatch.
    const route = normalizeRoute(req.pattern, path)
    if (!(status >= 100 && status <= 599)) status = caught ? 400 : 200
    recordRequest(store, method, route, status, durSec)
  }
}

// ---- Linux /proc parsers (pure functions, unit-tested across platforms) ----

function parseProcStat(text) {
  const lines = String(text || "").split(/\r?\n/)
  let modes = null
  let cores = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    if (/^cpu\s+/.test(line)) {
      const parts = line.split(/\s+/).slice(1)
      modes = {}
      for (let j = 0; j < CPU_MODES.length; j++) {
        const ticks = parseFloat(parts[j])
        if (isFinite(ticks) && ticks >= 0) {
          modes[CPU_MODES[j]] = ticks / USER_HZ
        }
      }
    } else if (/^cpu\d+\s+/.test(line)) {
      cores++
    }
  }
  if (!modes) return null
  return { modes: modes, cores: cores > 0 ? cores : 1 }
}

function parseProcMeminfo(text) {
  const lines = String(text || "").split(/\r?\n/)
  const kv = {}
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^([A-Za-z0-9_()]+):\s+(\d+)/)
    if (m) kv[m[1]] = parseInt(m[2], 10) * 1024 // /proc/meminfo reports KiB ("kB")
  }
  if (!(kv.MemTotal > 0)) return null
  const total = kv.MemTotal
  const free = kv.MemFree || 0
  const buffers = kv.Buffers || 0
  const cached = kv.Cached || 0
  const available = typeof kv.MemAvailable === "number" ? kv.MemAvailable : (free + buffers + cached)
  const used = Math.max(0, total - available)
  const swapTotal = kv.SwapTotal || 0
  const swapFree = kv.SwapFree || 0
  const swapUsed = Math.max(0, swapTotal - swapFree)
  return {
    total: total,
    available: available,
    used: used,
    free: free,
    buffers: buffers,
    cached: cached,
    usedRatio: total > 0 ? used / total : 0,
    swapTotal: swapTotal,
    swapUsed: swapUsed,
  }
}

function parseProcLoadavg(text) {
  const parts = String(text || "").trim().split(/\s+/)
  if (parts.length < 3) return null
  const l1 = parseFloat(parts[0])
  const l5 = parseFloat(parts[1])
  const l15 = parseFloat(parts[2])
  if (!isFinite(l1) || !isFinite(l5) || !isFinite(l15)) return null
  return { load1: l1, load5: l5, load15: l15 }
}

function parseProcSelfStatus(text) {
  const lines = String(text || "").split(/\r?\n/)
  let rss = null
  let vsize = null
  let threads = null
  for (let i = 0; i < lines.length; i++) {
    let m = lines[i].match(/^VmRSS:\s+(\d+)\s+kB/i)
    if (m) rss = parseInt(m[1], 10) * 1024
    m = lines[i].match(/^VmSize:\s+(\d+)\s+kB/i)
    if (m) vsize = parseInt(m[1], 10) * 1024
    m = lines[i].match(/^Threads:\s+(\d+)/i)
    if (m) threads = parseInt(m[1], 10)
  }
  if (rss === null && vsize === null && threads === null) return null
  return { rss: rss, vsize: vsize, threads: threads }
}

function safeReadText(filePath) {
  try {
    return toString($os.readFile(filePath))
  } catch (_) {
    return null
  }
}

function collectHostMetrics() {
  const statText = safeReadText("/proc/stat")
  const memText = safeReadText("/proc/meminfo")
  const loadText = safeReadText("/proc/loadavg")
  const procText = safeReadText("/proc/self/status")

  const cpu = statText ? parseProcStat(statText) : null
  const mem = memText ? parseProcMeminfo(memText) : null
  const load = loadText ? parseProcLoadavg(loadText) : null
  const proc = procText ? parseProcSelfStatus(procText) : null

  return {
    available: !!(cpu && mem),
    cpu: cpu,
    mem: mem,
    load: load,
    proc: proc,
  }
}

function renderPrometheus(storeOverride, hostOverride, nowSecOverride) {
  const store = storeOverride || $app.store()
  ensureStartTime(store)
  const snapshot = store.getAll() || {}
  const nowSec = typeof nowSecOverride === "number" ? nowSecOverride : Math.floor(Date.now() / 1000)
  const startSec = typeof snapshot[KEY_START] === "number" ? snapshot[KEY_START] : nowSec
  const inflight = Math.max(0, typeof snapshot[KEY_INFLIGHT] === "number" ? snapshot[KEY_INFLIGHT] : 0)
  const rtActive = Math.max(0, typeof snapshot[KEY_RT_ACTIVE] === "number" ? snapshot[KEY_RT_ACTIVE] : 0)
  const rtTotal = Math.max(0, typeof snapshot[KEY_RT_TOTAL] === "number" ? snapshot[KEY_RT_TOTAL] : 0)

  const reqEntries = []
  const routeHist = {}

  const keys = Object.keys(snapshot)
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]
    if (!k.startsWith(PREFIX)) continue
    const val = snapshot[k]
    if (typeof val !== "number" || !isFinite(val)) continue

    const rest = k.slice(PREFIX.length)
    if (rest.startsWith("req|")) {
      const parts = rest.split("|")
      if (parts.length === 4) {
        reqEntries.push({ method: parts[1], route: parts[2], status: parts[3], count: val })
      }
    } else if (rest.startsWith("dur_sum|")) {
      const parts = rest.split("|")
      if (parts.length === 3) {
        const rk = parts[1] + "|" + parts[2]
        if (!routeHist[rk]) routeHist[rk] = { method: parts[1], route: parts[2], sum: 0, count: 0, buckets: {} }
        routeHist[rk].sum = val
      }
    } else if (rest.startsWith("dur_cnt|")) {
      const parts = rest.split("|")
      if (parts.length === 3) {
        const rk = parts[1] + "|" + parts[2]
        if (!routeHist[rk]) routeHist[rk] = { method: parts[1], route: parts[2], sum: 0, count: 0, buckets: {} }
        routeHist[rk].count = val
      }
    } else if (rest.startsWith("dur_b|")) {
      const parts = rest.split("|")
      if (parts.length === 4) {
        const rk = parts[1] + "|" + parts[2]
        const bi = parseInt(parts[3], 10)
        if (!routeHist[rk]) routeHist[rk] = { method: parts[1], route: parts[2], sum: 0, count: 0, buckets: {} }
        routeHist[rk].buckets[bi] = val
      }
    }
  }

  reqEntries.sort((a, b) => {
    if (a.route !== b.route) return a.route < b.route ? -1 : 1
    if (a.method !== b.method) return a.method < b.method ? -1 : 1
    return a.status < b.status ? -1 : a.status > b.status ? 1 : 0
  })

  const histKeys = Object.keys(routeHist).sort()
  const out = []

  // ---- API request counts ----
  out.push("# HELP openph_api_requests_total Total number of OpenPH API HTTP requests.")
  out.push("# TYPE openph_api_requests_total counter")
  for (let i = 0; i < reqEntries.length; i++) {
    const r = reqEntries[i]
    out.push(
      `openph_api_requests_total{method="${escapeLabel(r.method)}",route="${escapeLabel(r.route)}",status="${escapeLabel(r.status)}"} ${fmtNum(r.count)}`
    )
  }

  // ---- API latency histogram ----
  out.push("# HELP openph_api_request_duration_seconds OpenPH API request latency in seconds.")
  out.push("# TYPE openph_api_request_duration_seconds histogram")
  for (let i = 0; i < histKeys.length; i++) {
    const h = routeHist[histKeys[i]]
    const lbl = `method="${escapeLabel(h.method)}",route="${escapeLabel(h.route)}"`
    let cum = 0
    for (let bi = 0; bi < LATENCY_BUCKETS.length; bi++) {
      cum += h.buckets[bi] || 0
      out.push(`openph_api_request_duration_seconds_bucket{${lbl},le="${LATENCY_BUCKETS[bi]}"} ${fmtNum(cum)}`)
    }
    cum += h.buckets[LATENCY_BUCKETS.length] || 0
    const totalCount = Math.max(cum, h.count)
    out.push(`openph_api_request_duration_seconds_bucket{${lbl},le="+Inf"} ${fmtNum(totalCount)}`)
    out.push(`openph_api_request_duration_seconds_sum{${lbl}} ${fmtNum(Number(h.sum.toFixed(6)))}`)
    out.push(`openph_api_request_duration_seconds_count{${lbl}} ${fmtNum(totalCount)}`)
  }

  // ---- Concurrency & Realtime SSE ----
  out.push("# HELP openph_api_in_flight_requests Current number of in-flight non-SSE API requests.")
  out.push("# TYPE openph_api_in_flight_requests gauge")
  out.push(`openph_api_in_flight_requests ${fmtNum(inflight)}`)

  out.push("# HELP openph_realtime_connections Current number of active /api/realtime SSE connections.")
  out.push("# TYPE openph_realtime_connections gauge")
  out.push(`openph_realtime_connections ${fmtNum(rtActive)}`)

  out.push("# HELP openph_realtime_connections_total Total number of /api/realtime SSE connections opened.")
  out.push("# TYPE openph_realtime_connections_total counter")
  out.push(`openph_realtime_connections_total ${fmtNum(rtTotal)}`)

  // ---- Process uptime ----
  out.push("# HELP openph_process_start_time_seconds Unix timestamp when PocketBase started.")
  out.push("# TYPE openph_process_start_time_seconds gauge")
  out.push(`openph_process_start_time_seconds ${fmtNum(startSec)}`)

  out.push("# HELP openph_process_uptime_seconds Seconds since PocketBase started.")
  out.push("# TYPE openph_process_uptime_seconds gauge")
  out.push(`openph_process_uptime_seconds ${fmtNum(Math.max(0, nowSec - startSec))}`)

  // ---- Host CPU / Memory / Load & PocketBase RSS (Linux /proc) ----
  const host = hostOverride || collectHostMetrics()

  out.push("# HELP openph_host_metrics_available Whether Linux /proc host CPU and memory metrics are available (1=yes, 0=no).")
  out.push("# TYPE openph_host_metrics_available gauge")
  out.push(`openph_host_metrics_available ${host.available ? 1 : 0}`)

  if (host.cpu) {
    out.push("# HELP openph_host_cpu_seconds_total Cumulative host CPU time in seconds by mode (from /proc/stat).")
    out.push("# TYPE openph_host_cpu_seconds_total counter")
    for (let i = 0; i < CPU_MODES.length; i++) {
      const mode = CPU_MODES[i]
      if (typeof host.cpu.modes[mode] === "number") {
        out.push(`openph_host_cpu_seconds_total{mode="${mode}"} ${fmtNum(Number(host.cpu.modes[mode].toFixed(4)))}`)
      }
    }
    out.push("# HELP openph_host_cpu_cores Number of logical CPU cores.")
    out.push("# TYPE openph_host_cpu_cores gauge")
    out.push(`openph_host_cpu_cores ${fmtNum(host.cpu.cores)}`)
  }

  if (host.load) {
    out.push("# HELP openph_host_load1 Host 1-minute load average.")
    out.push("# TYPE openph_host_load1 gauge")
    out.push(`openph_host_load1 ${fmtNum(host.load.load1)}`)
    out.push("# HELP openph_host_load5 Host 5-minute load average.")
    out.push("# TYPE openph_host_load5 gauge")
    out.push(`openph_host_load5 ${fmtNum(host.load.load5)}`)
    out.push("# HELP openph_host_load15 Host 15-minute load average.")
    out.push("# TYPE openph_host_load15 gauge")
    out.push(`openph_host_load15 ${fmtNum(host.load.load15)}`)
  }

  if (host.mem) {
    out.push("# HELP openph_host_memory_total_bytes Total physical memory in bytes (MemTotal).")
    out.push("# TYPE openph_host_memory_total_bytes gauge")
    out.push(`openph_host_memory_total_bytes ${fmtNum(host.mem.total)}`)

    out.push("# HELP openph_host_memory_available_bytes Available memory in bytes (MemAvailable).")
    out.push("# TYPE openph_host_memory_available_bytes gauge")
    out.push(`openph_host_memory_available_bytes ${fmtNum(host.mem.available)}`)

    out.push("# HELP openph_host_memory_used_bytes Used memory in bytes (MemTotal - MemAvailable).")
    out.push("# TYPE openph_host_memory_used_bytes gauge")
    out.push(`openph_host_memory_used_bytes ${fmtNum(host.mem.used)}`)

    out.push("# HELP openph_host_memory_free_bytes Free memory in bytes (MemFree).")
    out.push("# TYPE openph_host_memory_free_bytes gauge")
    out.push(`openph_host_memory_free_bytes ${fmtNum(host.mem.free)}`)

    out.push("# HELP openph_host_memory_buffers_bytes Buffer memory in bytes (Buffers).")
    out.push("# TYPE openph_host_memory_buffers_bytes gauge")
    out.push(`openph_host_memory_buffers_bytes ${fmtNum(host.mem.buffers)}`)

    out.push("# HELP openph_host_memory_cached_bytes Page cache memory in bytes (Cached).")
    out.push("# TYPE openph_host_memory_cached_bytes gauge")
    out.push(`openph_host_memory_cached_bytes ${fmtNum(host.mem.cached)}`)

    out.push("# HELP openph_host_memory_used_ratio Fraction of physical memory currently used (0 to 1).")
    out.push("# TYPE openph_host_memory_used_ratio gauge")
    out.push(`openph_host_memory_used_ratio ${fmtNum(Number(host.mem.usedRatio.toFixed(6)))}`)

    out.push("# HELP openph_host_swap_total_bytes Total swap space in bytes.")
    out.push("# TYPE openph_host_swap_total_bytes gauge")
    out.push(`openph_host_swap_total_bytes ${fmtNum(host.mem.swapTotal)}`)

    out.push("# HELP openph_host_swap_used_bytes Used swap space in bytes.")
    out.push("# TYPE openph_host_swap_used_bytes gauge")
    out.push(`openph_host_swap_used_bytes ${fmtNum(host.mem.swapUsed)}`)
  }

  if (host.proc) {
    if (host.proc.rss !== null) {
      out.push("# HELP openph_process_resident_memory_bytes PocketBase process resident memory (VmRSS) in bytes.")
      out.push("# TYPE openph_process_resident_memory_bytes gauge")
      out.push(`openph_process_resident_memory_bytes ${fmtNum(host.proc.rss)}`)
    }
    if (host.proc.vsize !== null) {
      out.push("# HELP openph_process_virtual_memory_bytes PocketBase process virtual memory (VmSize) in bytes.")
      out.push("# TYPE openph_process_virtual_memory_bytes gauge")
      out.push(`openph_process_virtual_memory_bytes ${fmtNum(host.proc.vsize)}`)
    }
    if (host.proc.threads !== null) {
      out.push("# HELP openph_process_threads Current number of OS threads in PocketBase process.")
      out.push("# TYPE openph_process_threads gauge")
      out.push(`openph_process_threads ${fmtNum(host.proc.threads)}`)
    }
  }

  return out.join("\n") + "\n"
}

function checkMetricsAuth(e) {
  const expected = String($os.getenv("OPENPH_METRICS_TOKEN") || "").trim()
  if (!expected) {
    throw new NotFoundError("Not found.")
  }
  const auth = String((e.request && e.request.header && e.request.header.get("Authorization")) || "").trim()
  const m = auth.match(/^Bearer\s+(.+)$/i)
  const got = m ? m[1].trim() : ""
  if (!got || !$security.equal(got, expected)) {
    e.response.header().set("WWW-Authenticate", 'Bearer realm="openph-metrics"')
    throw new UnauthorizedError("Invalid or missing metrics token.")
  }
}

module.exports = {
  LATENCY_BUCKETS,
  CPU_MODES,
  MAX_ROUTES,
  normalizeMethod,
  normalizeRoute,
  bucketIndex,
  parseProcStat,
  parseProcMeminfo,
  parseProcLoadavg,
  parseProcSelfStatus,
  ensureStartTime,
  middleware,
  renderPrometheus,
  checkMetricsAuth,
}
