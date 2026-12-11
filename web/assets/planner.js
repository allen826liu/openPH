/* ==========================================================================
   OpenPH — Planner helpers shared by home, tools and study pages.
   Everything personal (own DDLs, mistakes, subscriptions) lives only in this
   browser's localStorage. Nothing here talks to a server.
   ========================================================================== */

(function () {
  "use strict";

  const KEYS = {
    ddl: "openph_v2_ddl_items",
    ddlSubs: "openph_v2_ddl_subs",
    ddlDone: "openph_v2_ddl_done_public",
    mistakes: "openph_v2_mistakes"
  };

  const DAY = 24 * 3600 * 1000;

  function load(key, fb) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fb; } catch { return fb; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
  }

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]); }

  // Only allow http(s) links from data/user input
  function safeUrl(u) {
    if (typeof u !== "string" || !u.trim()) return "";
    try {
      const url = new URL(String(u), window.location.href);
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
    } catch { return ""; }
  }

  /* ---------- Dates (local calendar days, no time-zone surprises) ---------- */
  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function parseISO(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d.getMonth() === Number(m[2]) - 1 ? d : null;
  }
  function addDaysISO(iso, n) {
    const d = parseISO(iso) || new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  // Whole calendar days from today to iso (negative = past)
  function daysUntil(iso) {
    const d = parseISO(iso);
    if (!d) return null;
    const t = parseISO(todayISO());
    return Math.round((d - t) / DAY);
  }
  function relLabel(days, t) {
    if (days === null) return "";
    if (days === 0) return t("今天", "Today");
    if (days === 1) return t("明天", "Tomorrow");
    if (days === 2) return t("后天", "In 2 days");
    if (days > 0) return t(`${days} 天后`, `In ${days} days`);
    return t(`已过 ${-days} 天`, -days === 1 ? "1 day ago" : `${-days} days ago`);
  }
  function urgency(days) {
    if (days === null) return "none";
    if (days < 0) return "past";
    if (days <= 1) return "urgent";
    if (days <= 6) return "soon";
    return "later";
  }

  /* ---------- Courses ---------- */
  function study() { return window.OPENPH_STUDY || { courses: [], deadlines: [], cheatSheets: [], officeHours: [] }; }
  function courses() { return study().courses || []; }
  function course(id) { return courses().find((c) => c.id === id) || null; }
  function courseName(id) {
    const c = course(id);
    return c ? c.name : (id || "");
  }

  /* ---------- Deadlines: public (from data) + personal (local) ---------- */
  function personalDeadlines() { return load(KEYS.ddl, []); }
  function savePersonalDeadlines(list) { return save(KEYS.ddl, list); }
  function subscriptions() { return load(KEYS.ddlSubs, []); }
  function saveSubscriptions(list) { return save(KEYS.ddlSubs, list); }
  function donePublic() { return load(KEYS.ddlDone, []); }
  function saveDonePublic(list) { return save(KEYS.ddlDone, list); }

  // Public items shown to this visitor: all of them if no subscription, otherwise subscribed courses
  // plus school-wide items (no course).
  function visiblePublic() {
    const subs = subscriptions();
    const done = donePublic();
    return (study().deadlines || [])
      .filter((d) => parseISO(d.date))
      .filter((d) => !subs.length || !d.course || subs.includes(d.course))
      .map((d) => Object.assign({}, d, { isPublic: true, done: done.includes(d.id) }));
  }

  function allDeadlines() {
    const mine = personalDeadlines()
      .filter((d) => parseISO(d.date))
      .map((d) => Object.assign({}, d, { isPublic: false }));
    return visiblePublic().concat(mine).sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return String(a.time || "99:99") < String(b.time || "99:99") ? -1 : 1;
    });
  }

  function upcoming(limit) {
    return allDeadlines().filter((d) => !d.done && daysUntil(d.date) >= 0).slice(0, limit || 99);
  }

  function itemTitle(d, lang) {
    if (d.title && typeof d.title === "object") return d.title[lang] || d.title.zh || d.title.en || "";
    return d.title || "";
  }

  /* ---------- .ics export ---------- */
  function icsEscape(s) {
    return String(s || "")
      .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,")
      .replace(/\r\n|\r|\n/g, "\\n")
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
  }
  const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  function icsFold(line) {
    // RFC 5545: lines over 75 octets are folded; keep it simple by splitting characters
    const out = [];
    let cur = "";
    for (const ch of line) {
      if (new TextEncoder().encode(cur + ch).length > 74) { out.push(cur); cur = " " + ch; } else cur += ch;
    }
    out.push(cur);
    return out.join("\r\n");
  }
  function buildICS(items, lang) {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//OpenPH//DDL//ZH", "CALSCALE:GREGORIAN"];
    if (items.some((d) => d.time && TIME_RE.test(d.time))) {
      // China has no DST: a fixed +08:00 zone is enough for RFC 5545 clients
      lines.push("BEGIN:VTIMEZONE", "TZID:Asia/Shanghai", "BEGIN:STANDARD", "DTSTART:19700101T000000",
        "TZOFFSETFROM:+0800", "TZOFFSETTO:+0800", "TZNAME:CST", "END:STANDARD", "END:VTIMEZONE");
    }
    items.forEach((d) => {
      const day = d.date.replace(/-/g, "");
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:${String(d.id).replace(/[^A-Za-z0-9._-]/g, "")}@openph.cn`);
      lines.push(`DTSTAMP:${stamp}`);
      if (d.time && TIME_RE.test(d.time)) {
        const [hh, mm] = d.time.split(":").map(Number);
        const end = hh * 60 + mm;
        const start = Math.max(0, end - 30);
        const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
        lines.push(`DTSTART;TZID=Asia/Shanghai:${day}T${fmt(start)}`);
        lines.push(`DTEND;TZID=Asia/Shanghai:${day}T${fmt(end === start ? end + 1 : end)}`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${day}`);
        lines.push(`DTEND;VALUE=DATE:${addDaysISO(d.date, 1).replace(/-/g, "")}`);
      }
      const name = [d.course ? courseName(d.course) : "", itemTitle(d, lang)].filter(Boolean).join(" · ");
      lines.push(`SUMMARY:${icsEscape(name)}`);
      lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape(name)}`, "TRIGGER:-P1D", "END:VALARM");
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.map(icsFold).join("\r\n") + "\r\n";
  }

  function downloadText(filename, text, mime) {
    const blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------- JSON backup of personal data ---------- */
  function exportBackup(kind) {
    const data = kind === "mistakes"
      ? { kind: "openph-mistakes", version: 1, items: load(KEYS.mistakes, []) }
      : { kind: "openph-ddl", version: 1, items: personalDeadlines(), subs: subscriptions(), donePublic: donePublic() };
    downloadText(`openph-${kind}-${todayISO()}.json`, JSON.stringify(data, null, 2), "application/json");
  }

  const str = (v, max) => (typeof v === "string" ? v.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, max) : "");
  const isoOr = (v, fallback) => (typeof v === "string" && parseISO(v) ? v : fallback);
  function cleanId(v) { const id = str(v, 60).replace(/[^A-Za-z0-9._-]/g, ""); return id || null; }
  function cleanDeadline(x) {
    if (!x || typeof x !== "object") return null;
    const id = cleanId(x.id);
    const title = str(x.title, 60);
    if (!id || !title || !isoOr(x.date, null)) return null;
    return {
      id, title, date: x.date,
      time: typeof x.time === "string" && TIME_RE.test(x.time) ? x.time : "",
      course: str(x.course, 40), type: str(x.type, 20) || "other",
      done: x.done === true, created: isoOr(x.created, todayISO())
    };
  }
  function cleanMistake(x) {
    if (!x || typeof x !== "object") return null;
    const id = cleanId(x.id);
    const note = str(x.note, 300);
    if (!id || !note) return null;
    const stage = Math.min(3, Math.max(0, Math.floor(Number(x.stage)) || 0));
    const created = isoOr(x.created, todayISO());
    return {
      id, note, created, stage,
      next: stage >= 3 ? "" : isoOr(x.next, addDaysISO(todayISO(), 1)),
      course: str(x.course, 40), unit: str(String(x.unit == null ? "" : x.unit), 6),
      reason: ["concept", "calc", "read", "memory", "time", "other"].includes(x.reason) ? x.reason : "other", ref: str(x.ref, 200)
    };
  }

  // Returns number of items imported, -1 if the file is not a matching backup, -2 if saving failed
  function importBackup(kind, text) {
    let data;
    try { data = JSON.parse(text); } catch { return -1; }
    if (!data || !Array.isArray(data.items)) return -1;
    if (kind === "mistakes" && data.kind !== "openph-mistakes") return -1;
    if (kind === "ddl" && data.kind !== "openph-ddl") return -1;
    const key = kind === "mistakes" ? KEYS.mistakes : KEYS.ddl;
    const limit = kind === "mistakes" ? 500 : 300;
    const existing = load(key, []);
    const ids = new Set(existing.map((x) => x.id));
    const clean = [];
    for (const x of data.items) {
      if (existing.length + clean.length >= limit) break;
      const item = kind === "mistakes" ? cleanMistake(x) : cleanDeadline(x);
      if (!item || ids.has(item.id)) continue;
      ids.add(item.id);
      clean.push(item);
    }
    if (clean.length && !save(key, existing.concat(clean))) return -2;
    if (kind === "ddl") {
      if (Array.isArray(data.subs)) saveSubscriptions(Array.from(new Set(subscriptions().concat(data.subs.filter((s) => typeof s === "string")))));
      if (Array.isArray(data.donePublic)) saveDonePublic(Array.from(new Set(donePublic().concat(data.donePublic.filter((s) => typeof s === "string")))));
    }
    return clean.length;
  }

  function pickFile(accept) {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = accept || "application/json,.json";
      input.addEventListener("change", () => {
        const f = input.files && input.files[0];
        if (!f) return resolve(null);
        if (f.size > 2 * 1024 * 1024) return resolve(null);
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ""));
        r.onerror = () => resolve(null);
        r.readAsText(f);
      });
      input.click();
    });
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  window.OpenPHPlanner = {
    KEYS, load, save, esc, safeUrl, uid,
    todayISO, parseISO, addDaysISO, daysUntil, relLabel, urgency,
    study, courses, course, courseName,
    personalDeadlines, savePersonalDeadlines, subscriptions, saveSubscriptions,
    donePublic, saveDonePublic, visiblePublic, allDeadlines, upcoming, itemTitle,
    buildICS, downloadText, exportBackup, importBackup, pickFile
  };
})();
