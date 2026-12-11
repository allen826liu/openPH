/* ==========================================================================
   OpenPH — Tools page: tool books + interactive workbench
   GPA (+ target planner), final-exam target, DDL board, mistake log, AP, IB,
   schedule checker. All personal numbers stay in this browser.
   ========================================================================== */

(function () {
  "use strict";

  const P = window.OpenPHPlanner;
  const esc = P.esc;

  const IB_KEY = "openph_v2_ib_state";
  const GPA_KEY = "openph_v2_gpa_state";
  const GPA_EXTRA_KEY = "openph_v2_gpa_extra";
  const FINAL_KEY = "openph_v2_final_state";

  const TABS = ["gpa", "final", "ddl", "mistakes", "ap", "ib", "schedule"];
  const TITLES = {
    gpa: ["GPA 计算", "GPA Calculator"],
    final: ["期末保分计算", "Final Exam Target"],
    ddl: ["DDL 看板", "Deadline Board"],
    mistakes: ["错题本", "Mistake Log"],
    ap: ["AP 换算", "AP Curve"],
    ib: ["IB 预估分", "IB Predicted Score"],
    schedule: ["选课冲突检查", "Schedule Check"]
  };

  const DEFAULT_IB = {
    target: 40,
    bonus: 2,
    subjects: [
      { name: "Math AA", level: "HL", score: 6 },
      { name: "Physics", level: "HL", score: 6 },
      { name: "Economics", level: "HL", score: 6 },
      { name: "Chinese A", level: "SL", score: 7 },
      { name: "English B", level: "SL", score: 6 },
      { name: "Chemistry", level: "SL", score: 6 }
    ]
  };

  const DEFAULT_GPA = [
    { name: "AP Calculus BC", tier: "ap", grade: "A" },
    { name: "AP Physics 1", tier: "ap", grade: "A-" },
    { name: "Honors English", tier: "honors", grade: "B+" },
    { name: "World History", tier: "regular", grade: "A-" }
  ];
  const DEFAULT_GPA_EXTRA = { target: 4.0, prevW: "", prevUW: "", prevN: "" };
  const DEFAULT_FINAL = { course: "", current: 88, weight: 20, target: "A-" };
  const TARGET_OPTIONS = [3.0, 3.3, 3.5, 3.7, 3.8, 3.9, 4.0, 4.1, 4.2, 4.3, 4.4, 4.5];

  /* ---------- GPA rules (configurable in study-data.js) ---------- */
  const FALLBACK_RULES = {
    isExample: true,
    name: { zh: "示例规则", en: "Example rules" },
    letters: [
      { letter: "A", min: 93, points: 4.0 }, { letter: "A-", min: 90, points: 3.7 },
      { letter: "B+", min: 87, points: 3.3 }, { letter: "B", min: 83, points: 3.0 },
      { letter: "B-", min: 80, points: 2.7 }, { letter: "C+", min: 77, points: 2.3 },
      { letter: "C", min: 73, points: 2.0 }, { letter: "F", min: 0, points: 0 }
    ],
    tierBonus: { regular: 0, honors: 0.5, ap: 1.0 },
    bonusMinPoints: 1.0
  };
  function rules() { return (P.study().gpaRules) || FALLBACK_RULES; }
  function letterRow(letter) { return rules().letters.find((l) => l.letter === letter) || null; }
  function points(letter) { const r = letterRow(letter); return r ? r.points : 0; }
  function bonus(tier, pts) {
    const r = rules();
    return pts >= (r.bonusMinPoints || 0) ? (r.tierBonus[tier] || 0) : 0;
  }
  function letterForPct(pct) {
    const rows = rules().letters;
    for (const r of rows) if (pct >= r.min) return r.letter;
    return rows[rows.length - 1].letter;
  }
  function ruleNoteHTML(t) {
    const r = rules();
    const name = esc(r.name ? t(r.name.zh, r.name.en) : "");
    const table = `<details class="rule-table"><summary>${t("等级和绩点对照", "Letter → points table")}</summary><span>${
      r.letters.map((l) => `${esc(l.letter)} ≥${l.min}% = ${l.points.toFixed(1)}`).join(" · ")}</span></details>`;
    return (r.isExample
      ? `<b>${t("示例规则", "Example rules")}</b> · ${name}${t("。", ". ")}${t("学校真实的 GPA 规则还没确认，结果仅供参考。", "PH's real GPA rules are not confirmed yet, so treat results as a rough guide.")}`
      : name) + table;
  }

  let activeToolFilter = "all";
  let activeTab = "gpa";
  let searchOutsideBound = false;
  let tabFadeResizeBound = false;
  let ibState = loadJSON(IB_KEY, clone(DEFAULT_IB));
  let gpaRows = loadJSON(GPA_KEY, clone(DEFAULT_GPA));
  let gpaExtra = Object.assign(clone(DEFAULT_GPA_EXTRA), loadJSON(GPA_EXTRA_KEY, {}));
  let finalState = Object.assign(clone(DEFAULT_FINAL), loadJSON(FINAL_KEY, {}));
  let apSubjectKey = "calc_bc";
  let apMcq = 31;
  let apFrq = 36;
  let selectedCourses = new Set(["c-calc", "c-chin", "c-phys", "c-chem"]);

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function loadJSON(key, fb) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fb; } catch { return fb; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }
  function num(v) {
    if (v === "" || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  /* ---------- 1. Spotlight Live Search ---------- */
  function initSearch() {
    const input = document.getElementById("home-search-input");
    const clearBtn = document.getElementById("home-search-clear");
    const dropdown = document.getElementById("home-search-results");
    const shell = document.getElementById("home-search-shell");
    if (!input || !dropdown) return;

    function update() {
      const val = input.value;
      clearBtn.classList.toggle("visible", val.length > 0);
      if (!val.trim()) {
        dropdown.classList.remove("open");
        dropdown.innerHTML = "";
        return;
      }
      dropdown.innerHTML = window.OpenPH.renderSearchMarkup(window.OpenPH.queryAll(val));
      dropdown.classList.add("open");
    }

    input.addEventListener("input", update);
    input.addEventListener("focus", () => { if (input.value.trim()) update(); });
    clearBtn.addEventListener("click", () => { input.value = ""; update(); input.focus(); });
    if (!searchOutsideBound) {
      searchOutsideBound = true;
      document.addEventListener("click", (e) => {
        const sh = document.getElementById("home-search-shell");
        const dd = document.getElementById("home-search-results");
        if (sh && dd && !sh.contains(e.target)) dd.classList.remove("open");
      });
    }
    dropdown.addEventListener("click", (e) => {
      const item = e.target.closest("[data-sr-tool]");
      if (item && item.dataset.srTool) {
        e.preventDefault();
        switchWorkbenchTab(item.dataset.srTool);
        dropdown.classList.remove("open");
        document.getElementById("workbench").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  /* ---------- 2. Tool Shelf (each tool is a book) ---------- */
  const CURR_DOT = {
    IB: "var(--bk-teal)",
    AP: "var(--bk-coral)",
    "A-Level": "var(--bk-blue)",
    GPA: "var(--bk-yellow)"
  };

  function bookByline(tool, t) {
    const curr = tool.tags.filter((tag) => CURR_DOT[tag]);
    const parts = curr.length
      ? curr.map((tag) => `<span class="lib-label">${tag}</span><span class="book-dot" style="--dot:${CURR_DOT[tag]}"></span>`).join("")
      : `<span class="lib-label">${t("全校", "All students")}</span><span class="book-dot" style="--dot:var(--bk-gray)"></span>`;
    return `<div class="book-byline"><i>${t("适用", "for")}</i>${parts}</div>`;
  }

  function renderToolDock() {
    const grid = document.getElementById("tool-dock-grid");
    if (!grid) return;

    const lang = window.OpenPH.state.lang;
    const t = window.OpenPH.t;
    const list = window.OPENPH_DATA.tools.filter((tool) => {
      return activeToolFilter === "all" || tool.tags.includes(activeToolFilter);
    });

    const countEl = document.getElementById("tool-result-count");
    if (countEl) {
      const live = list.filter((x) => x.live).length;
      countEl.textContent = t(`共 ${list.length} 件工具 · ${live} 件可用`, `${list.length} tools · ${live} live`);
    }

    if (!list.length) {
      grid.innerHTML = `<div class="book-empty">${t("这一格书架暂时是空的", "This shelf is empty for now")}</div>`;
      return;
    }

    grid.innerHTML = list.map((tool) => {
      const copy = tool[lang];
      const nudged = window.OpenPH.state.nudges.includes(tool.id);
      const nudgeCount = tool.nudges + (nudged ? 1 : 0);
      const status = tool.live
        ? (tool.verifiedUsers > 0 ? t(`${tool.verifiedUsers} 人用过`, `${tool.verifiedUsers} users`) : copy.badge)
        : copy.badge;

      const action = tool.live
        ? `<span class="book-open">${t("打开", "Open")}</span>`
        : `<button type="button" class="tool-pill nudge-btn ${nudged ? "nudged" : ""}" data-nudge="${tool.id}" aria-pressed="${nudged}" title="${t("我也想要", "I want this")}">▲ ${nudgeCount}</button>`;

      const inner = `
        <div class="book-cover" style="${window.OpenPH.coverStyle(tool.id)}">
          <span class="book-glyph" aria-hidden="true">${tool.glyph}</span>
          ${tool.live ? "" : `<span class="book-ribbon">${t("即将上架", "SOON")}</span>`}
        </div>
        <div class="book-title">${copy.name}</div>
        ${bookByline(tool, t)}
        <div class="book-foot">
          <span class="book-status">${status}</span>
          ${action}
        </div>`;

      if (tool.href) {
        return `<a class="book" href="${tool.href}" title="${copy.desc}">${inner}</a>`;
      }
      const clickable = Boolean(tool.workbenchTab);
      return `<div class="book ${tool.live ? "" : "is-soon"}" data-tool-card="${tool.workbenchTab || ""}" role="${clickable ? "button" : "article"}" tabindex="${clickable ? "0" : "-1"}" title="${copy.desc}">${inner}</div>`;
    }).join("");

    grid.querySelectorAll("[data-tool-card]").forEach((card) => {
      const tab = card.dataset.toolCard;
      if (!tab) return;
      const activate = () => {
        switchWorkbenchTab(tab);
        document.getElementById("workbench").scrollIntoView({ behavior: "smooth", block: "start" });
      };
      card.addEventListener("click", (e) => { if (!e.target.closest("[data-nudge]")) activate(); });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
      });
    });

    grid.querySelectorAll("[data-nudge]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.OpenPH.toggleNudge(btn.dataset.nudge);
      });
    });
  }

  function initFilterChips() {
    const wrap = document.getElementById("tool-filter-chips");
    if (!wrap) return;
    wrap.addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      activeToolFilter = chip.dataset.filter;
      wrap.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === chip));
      renderToolDock();
    });
  }

  /* ---------- 3. Workbench Tabs ---------- */
  // Fade the edge of the tab bar that has more tabs hidden behind it
  function updateTabFade() {
    const seg = document.querySelector(".wb-tabs");
    if (!seg) return;
    const max = seg.scrollWidth - seg.clientWidth;
    seg.classList.toggle("has-more-left", seg.scrollLeft > 4);
    seg.classList.toggle("has-more-right", max - seg.scrollLeft > 4);
  }

  function switchWorkbenchTab(tab) {
    if (!TABS.includes(tab)) return;
    activeTab = tab;
    document.querySelectorAll("[data-wb-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.wbTab === tab);
    });
    document.querySelectorAll(".wb-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${tab}`);
    });
    const titleEl = document.getElementById("wb-active-title");
    if (titleEl && TITLES[tab]) {
      // keep data-zh/en in sync, or the next language pass resets the title
      const [zh, en] = TITLES[tab];
      titleEl.dataset.zh = zh;
      titleEl.dataset.en = en;
      titleEl.textContent = window.OpenPH.t(zh, en);
    }
    const seg = document.querySelector(".wb-tabs");
    if (seg && window.OpenPH.syncSegmented) window.OpenPH.syncSegmented(seg, false);
    const panelEl = document.getElementById(`panel-${tab}`);
    if (panelEl && window.OpenPH.syncSegmented) {
      panelEl.querySelectorAll(".segmented").forEach((s) => window.OpenPH.syncSegmented(s, true));
    }
    const btn = document.querySelector(`[data-wb-tab="${tab}"]`);
    if (btn && btn.scrollIntoView && seg && seg.scrollWidth > seg.clientWidth) {
      btn.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    }
  }

  /* ---------- 3A. IB 45 ---------- */
  function renderIB() {
    const list = document.getElementById("ib-subject-list");
    if (!list) return;
    const t = window.OpenPH.t;

    const subjectHtml = ibState.subjects.map((s, idx) => `
      <li>
        <div class="subj-meta">
          <span class="subj-name">${esc(s.name)}</span>
          <button type="button" class="lvl-toggle ${s.level === "HL" ? "hl" : ""}" data-ib-lvl="${idx}">${s.level === "HL" ? "HL" : "SL"}</button>
        </div>
        <span class="stepper">
          <button type="button" data-ib-step="${idx}" data-delta="-1" ${s.score <= 1 ? "disabled" : ""} aria-label="Decrease">−</button>
          <output>${Number(s.score) || 1}</output>
          <button type="button" data-ib-step="${idx}" data-delta="1" ${s.score >= 7 ? "disabled" : ""} aria-label="Increase">+</button>
        </span>
      </li>
    `).join("");

    const bonusHtml = `
      <li>
        <div class="subj-meta">
          <span class="subj-name" style="color:var(--ink-2)">TOK + EE</span>
        </div>
        <span class="stepper">
          <button type="button" data-ib-bonus="-1" ${ibState.bonus <= 0 ? "disabled" : ""} aria-label="Decrease">−</button>
          <output>${Number(ibState.bonus) || 0}</output>
          <button type="button" data-ib-bonus="1" ${ibState.bonus >= 3 ? "disabled" : ""} aria-label="Increase">+</button>
        </span>
      </li>
    `;

    list.innerHTML = subjectHtml + bonusHtml;

    const total = ibState.subjects.reduce((acc, s) => acc + s.score, 0) + ibState.bonus;
    const hlTotal = ibState.subjects.filter((s) => s.level === "HL").reduce((acc, s) => acc + s.score, 0);
    const target = Number(ibState.target) || 40;

    document.getElementById("ib-target-select").value = String(target);
    document.getElementById("ib-total-num").textContent = total;
    document.getElementById("ib-meter-fill").style.width = `${Math.min(100, (total / 45) * 100).toFixed(1)}%`;
    document.getElementById("ib-meter-target").style.left = `${Math.min(100, (target / 45) * 100).toFixed(1)}%`;

    const adviceEl = document.getElementById("ib-advice");
    const diff = target - total;
    if (diff <= 0) {
      adviceEl.className = "advice-box reached";
      adviceEl.textContent = t(`已达 ${target} 目标 · HL ${hlTotal}`, `Target ${target} reached · HL ${hlTotal}`);
    } else {
      adviceEl.className = "advice-box";
      const top = ibState.subjects.filter((s) => s.score < 7).sort((a, b) => (a.level === "HL" ? -1 : 1) || a.score - b.score)[0];
      adviceEl.textContent = top
        ? t(`距 ${target} 差 ${diff} 分 · 优先提 ${top.name}`, `${diff} short of ${target} · lift ${top.name}`)
        : t(`距 ${target} 差 ${diff} 分`, `${diff} short of ${target}`);
    }

    list.querySelectorAll("[data-ib-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.ibStep);
        ibState.subjects[idx].score = Math.max(1, Math.min(7, ibState.subjects[idx].score + Number(btn.dataset.delta)));
        saveJSON(IB_KEY, ibState);
        renderIB();
      });
    });
    list.querySelectorAll("[data-ib-lvl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.ibLvl);
        ibState.subjects[idx].level = ibState.subjects[idx].level === "HL" ? "SL" : "HL";
        saveJSON(IB_KEY, ibState);
        renderIB();
      });
    });
    list.querySelectorAll("[data-ib-bonus]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ibState.bonus = Math.max(0, Math.min(3, ibState.bonus + Number(btn.dataset.ibBonus)));
        saveJSON(IB_KEY, ibState);
        renderIB();
      });
    });
  }

  /* ---------- 3B. AP ----------
     Subjects with cuts: null have a known exam structure but no checked cutoffs yet:
     the tool shows the weighted percentage only. frqMax: null means FRQ is entered as a %. */
  function apCfg() { return window.OPENPH_DATA.apCurves[apSubjectKey]; }
  function frqMaxOf(cfg) { return cfg.frqMax || 100; }

  function fillAPOptions() {
    const sel = document.getElementById("ap-subject-select");
    if (!sel) return;
    sel.innerHTML = Object.entries(window.OPENPH_DATA.apCurves)
      .map(([k, v]) => `<option value="${k}">${esc(v.name)}${v.cuts ? "" : window.OpenPH.t(" · 只算得分率", " · % only")}</option>`).join("");
    sel.value = apSubjectKey;
  }

  function initAP() {
    const sel = document.getElementById("ap-subject-select");
    if (!sel) return;
    fillAPOptions();

    const mcqSlider = document.getElementById("ap-mcq-slider");
    const frqSlider = document.getElementById("ap-frq-slider");

    function syncBounds() {
      const cfg = apCfg();
      mcqSlider.max = cfg.mcqMax;
      frqSlider.max = frqMaxOf(cfg);
      apMcq = Math.min(cfg.mcqMax, Math.round(cfg.mcqMax * 0.72));
      apFrq = Math.min(frqMaxOf(cfg), Math.round(frqMaxOf(cfg) * 0.68));
      mcqSlider.value = apMcq;
      frqSlider.value = apFrq;
      renderAP();
    }

    sel.addEventListener("change", () => { apSubjectKey = sel.value; syncBounds(); });
    mcqSlider.addEventListener("input", () => { apMcq = Number(mcqSlider.value); renderAP(); });
    frqSlider.addEventListener("input", () => { apFrq = Number(frqSlider.value); renderAP(); });
    syncBounds();
  }

  function renderAP() {
    const cfg = apCfg();
    if (!cfg) return;
    const t = window.OpenPH.t;
    const w = typeof cfg.mcqWeight === "number" ? cfg.mcqWeight : 0.5;
    const frqMax = frqMaxOf(cfg);
    const pct = ((apMcq / cfg.mcqMax) * w * 100) + ((apFrq / frqMax) * (1 - w) * 100);

    document.getElementById("ap-mcq-readout").textContent = `${apMcq} / ${cfg.mcqMax}`;
    document.getElementById("ap-frq-readout").textContent = cfg.frqMax ? `${apFrq} / ${frqMax}` : `${apFrq}%`;
    document.getElementById("ap-pct-badge").textContent = `${pct.toFixed(1)}%`;
    document.getElementById("ap-meter-fill").style.width = `${Math.min(100, pct).toFixed(1)}%`;

    const advice = document.getElementById("ap-advice");
    const bars = document.getElementById("ap-curve-bars");
    const target = document.getElementById("ap-meter-target");

    if (!Array.isArray(cfg.cuts)) {
      document.getElementById("ap-score-num").textContent = "?";
      target.style.display = "none";
      bars.innerHTML = `<p class="pl-sub">${t(`MCQ ${Math.round(w * 100)}% · FRQ ${Math.round((1 - w) * 100)}%。这一科的分数线还没核对，暂时只算加权得分率。`, `MCQ ${Math.round(w * 100)}% · FRQ ${Math.round((1 - w) * 100)}%. Cutoffs for this subject are not checked yet, so only the weighted percentage is shown.`)}</p>`;
      advice.className = "advice-box";
      advice.textContent = t(`加权得分率 ${pct.toFixed(1)}%`, `Weighted ${pct.toFixed(1)}%`);
      return;
    }

    let score = 1;
    cfg.cuts.forEach((cut, idx) => { if (pct >= cut) score = idx + 1; });
    document.getElementById("ap-score-num").textContent = score;
    target.style.display = "";
    target.style.left = `${cfg.cuts[4]}%`;
    bars.innerHTML = cfg.cuts.map((c, idx) => `
      <div class="ap-band ${score === idx + 1 ? "hit" : ""}"><b>${idx + 1}</b>${c}%+</div>
    `).join("");

    const cut5 = cfg.cuts[4];
    if (score === 5) {
      advice.className = "advice-box reached";
      advice.textContent = t(`高出 5 分线 ${(pct - cut5).toFixed(1)}%`, `+${(pct - cut5).toFixed(1)}% above 5 cutoff`);
    } else {
      const gapPct = cut5 - pct;
      // each MCQ question is worth (w * 100 / mcqMax) percentage points
      const neededMcq = Math.ceil(gapPct / ((w * 100) / cfg.mcqMax));
      const mcqLeft = cfg.mcqMax - apMcq;
      advice.className = "advice-box";
      advice.textContent = neededMcq <= mcqLeft
        ? t(`距 5 分线差 ${gapPct.toFixed(1)}%（约多对 ${neededMcq} 道 MCQ）`, `${gapPct.toFixed(1)}% below 5 (~${neededMcq} more MCQ)`)
        : t(`距 5 分线差 ${gapPct.toFixed(1)}%，只靠 MCQ 补不上，FRQ 也要提`, `${gapPct.toFixed(1)}% below 5 — MCQ alone can't close it, lift FRQ too`);
    }
  }

  /* ---------- 3C. GPA + target planner ---------- */
  function rowPoints(r) {
    const base = points(r.grade);
    return { uw: base, w: base + bonus(r.tier, base) };
  }

  function gpaTotals() {
    let uwSum = 0, wSum = 0;
    gpaRows.forEach((r) => { const p = rowPoints(r); uwSum += p.uw; wSum += p.w; });
    const n = gpaRows.length;
    const prevN = Math.max(0, Math.floor(num(gpaExtra.prevN) || 0));
    const inRange = (v, max) => (v !== null && v >= 0 && v <= max ? v : null);
    const prevW = inRange(num(gpaExtra.prevW), 6);
    const prevUW = inRange(num(gpaExtra.prevUW), 4.5);
    const hasPrev = prevN > 0 && (prevW !== null || prevUW !== null);
    return {
      n, uwSum, wSum,
      w: n ? wSum / n : 0,
      uw: n ? uwSum / n : 0,
      hasPrev, prevN,
      prevW, prevUW,
      cumW: hasPrev && prevW !== null ? (prevW * prevN + wSum) / (prevN + n) : null,
      cumUW: hasPrev && prevUW !== null ? (prevUW * prevN + uwSum) / (prevN + n) : null
    };
  }

  // Exact plan: the fewest single-letter steps that lift the (cumulative) weighted GPA to the
  // target. Small knapsack over courses: dp[c] = best total gain using c steps.
  function gpaPlan(target) {
    const letters = rules().letters.map((l) => l.letter);
    const tot = gpaTotals();
    const useCum = tot.cumW !== null;
    const denom = useCum ? tot.prevN + tot.n : tot.n;
    const base = useCum ? tot.prevW * tot.prevN : 0;
    const need = target * denom - base - tot.wSum; // extra weighted points needed
    const wp = (tier, letter) => points(letter) + bonus(tier, points(letter));

    // For each course: the ladder of letters that are each worth more than the last
    const ladders = gpaRows.map((r) => {
      const steps = [];
      let curL = r.grade;
      for (let j = letters.indexOf(curL) - 1; j >= 0; j--) {
        if (wp(r.tier, letters[j]) > wp(r.tier, curL) + 1e-9) {
          steps.push({ from: curL, to: letters[j], gain: wp(r.tier, letters[j]) - wp(r.tier, curL) });
          curL = letters[j];
        }
      }
      return steps;
    });
    const maxSteps = ladders.reduce((a, l) => a + l.length, 0);
    const totalGain = ladders.reduce((a, l) => a + l.reduce((b, x) => b + x.gain, 0), 0);
    const finalBest = (base + tot.wSum + totalGain) / denom;
    if (need > totalGain + 1e-9) return { steps: [], reached: false, final: finalBest };

    // dp over courses; choice[i][c] = steps taken on course i when c steps are used in total
    let dp = new Array(maxSteps + 1).fill(-Infinity);
    dp[0] = 0;
    const choice = [];
    ladders.forEach((lad, i) => {
      const prefix = [0];
      lad.forEach((x) => prefix.push(prefix[prefix.length - 1] + x.gain));
      const next = new Array(maxSteps + 1).fill(-Infinity);
      const pick = new Array(maxSteps + 1).fill(0);
      for (let c = 0; c <= maxSteps; c++) {
        if (dp[c] === -Infinity) continue;
        for (let k = 0; k < prefix.length && c + k <= maxSteps; k++) {
          const v = dp[c] + prefix[k];
          if (v > next[c + k] + 1e-12) { next[c + k] = v; pick[c + k] = k; }
        }
      }
      choice[i] = pick;
      dp = next;
    });
    let used = 0;
    while (used <= maxSteps && !(dp[used] >= need - 1e-9)) used++;
    // walk back to recover how many steps each course takes
    const takes = new Array(ladders.length).fill(0);
    let c = used;
    for (let i = ladders.length - 1; i >= 0; i--) { takes[i] = choice[i][c]; c -= takes[i]; }
    const steps = [];
    takes.forEach((k, i) => {
      ladders[i].slice(0, k).forEach((x) => steps.push({ name: gpaRows[i].name, from: x.from, to: x.to, gain: x.gain / denom }));
    });
    const gained = steps.reduce((a, x) => a + x.gain * denom, 0);
    return { steps, reached: true, final: (base + tot.wSum + gained) / denom };
  }

  function renderGPA(opts) {
    const container = document.getElementById("gpa-rows");
    if (!container) return;
    const keepRows = opts && opts.keepRows;
    const t = window.OpenPH.t;
    const r = rules();
    const gradeOpts = r.letters.map((l) => l.letter);

    document.getElementById("gpa-rule-note").innerHTML = ruleNoteHTML(t);

    const tierLabel = (k) => {
      const b = r.tierBonus[k] || 0;
      const nm = { regular: "Regular", honors: "Honors", ap: "AP" }[k];
      return b ? `${nm} +${b}` : nm;
    };

    if (!keepRows) container.innerHTML = gpaRows.map((row, idx) => `
      <div class="gpa-row">
        <input type="text" value="${esc(row.name)}" maxlength="40" data-gpa-field="name" data-idx="${idx}" aria-label="Course">
        <select data-gpa-field="tier" data-idx="${idx}" aria-label="Level">
          ${["regular", "honors", "ap"].map((k) => `<option value="${k}" ${row.tier === k ? "selected" : ""}>${tierLabel(k)}</option>`).join("")}
        </select>
        <select data-gpa-field="grade" data-idx="${idx}" aria-label="Grade">
          ${gradeOpts.map((g) => `<option value="${esc(g)}" ${row.grade === g ? "selected" : ""}>${esc(g)}</option>`).join("")}
        </select>
        <button type="button" class="gpa-del" data-gpa-del="${idx}" aria-label="${t("删除这门课", "Remove course")}" ${gpaRows.length <= 1 ? "disabled" : ""}>×</button>
      </div>
    `).join("");

    ["prevW", "prevUW", "prevN"].forEach((k) => {
      const el = document.getElementById({ prevW: "gpa-prev-w", prevUW: "gpa-prev-uw", prevN: "gpa-prev-n" }[k]);
      if (el && document.activeElement !== el) el.value = gpaExtra[k];
    });

    const tot = gpaTotals();
    // With earlier semesters filled in, the big numbers show the cumulative GPA (that's what the
    // planner below works towards); this term's numbers move to the line underneath.
    const setStat = (id, value, zh, en) => {
      document.getElementById(id).textContent = value;
      const lab = document.getElementById(`${id}-label`);
      lab.dataset.zh = zh; lab.dataset.en = en; lab.textContent = t(zh, en);
    };
    const fmt = (v) => (tot.n && v !== null ? v.toFixed(2) : "–");
    if (tot.cumW !== null) setStat("gpa-weighted", fmt(tot.cumW), "累计加权", "Cumulative weighted");
    else setStat("gpa-weighted", fmt(tot.w), "本学期加权", "Term weighted");
    if (tot.cumUW !== null) setStat("gpa-unweighted", fmt(tot.cumUW), "累计未加权", "Cumulative unweighted");
    else setStat("gpa-unweighted", fmt(tot.uw), "本学期未加权", "Term unweighted");
    const cumLine = document.getElementById("gpa-cum-line");
    cumLine.textContent = tot.hasPrev
      ? t(`含以前 ${tot.prevN} 门。只看本学期 ${tot.n} 门：加权 ${tot.w.toFixed(2)} · 未加权 ${tot.uw.toFixed(2)}`,
          `Includes ${tot.prevN} earlier courses. This term only (${tot.n}): weighted ${tot.w.toFixed(2)} · unweighted ${tot.uw.toFixed(2)}`)
      : t(`本学期 ${tot.n} 门课程，每门权重相同。`, `${tot.n} courses this term, equally weighted.`);

    const sel = document.getElementById("gpa-target-select");
    if (!sel.options.length) {
      sel.innerHTML = TARGET_OPTIONS.map((v) => `<option value="${v}">${v.toFixed(1)}</option>`).join("");
    }
    sel.value = String(gpaExtra.target);
    if (sel.value === "") { gpaExtra.target = 4.0; sel.value = "4"; }
    const target = Number(gpaExtra.target);

    const advice = document.getElementById("gpa-advice");
    const planEl = document.getElementById("gpa-plan");
    const now = tot.cumW !== null ? tot.cumW : tot.w;
    if (!tot.n) {
      advice.className = "advice-box";
      advice.textContent = t("先添加至少一门课程。", "Add at least one course first.");
      planEl.innerHTML = "";
      return;
    }
    if (now >= target - 1e-9) {
      advice.className = "advice-box reached";
      advice.textContent = t(`已达到 ${target.toFixed(1)}，保持住就行。`, `You're at or above ${target.toFixed(1)}. Keep it up.`);
      planEl.innerHTML = "";
      return;
    }
    const plan = gpaPlan(target);
    advice.className = "advice-box";
    if (plan.reached) {
      advice.textContent = t(`差 ${(target - now).toFixed(2)}。最少这样提 ${plan.steps.length} 档就能到 ${target.toFixed(1)}：`, `${(target - now).toFixed(2)} short. The fewest grade steps to reach ${target.toFixed(1)} (${plan.steps.length}):`);
    } else {
      advice.textContent = t(`按现在的课程，所有课都拿到最高也只能到 ${plan.final.toFixed(2)}，到不了 ${target.toFixed(1)}。`, `With these courses the best possible is ${plan.final.toFixed(2)}, below ${target.toFixed(1)}.`);
    }
    // One line per course: B → A- (2 steps) rather than one line per single step
    const grouped = [];
    plan.steps.forEach((s) => {
      const g = grouped.find((x) => x.name === s.name);
      if (g) { g.to = s.to; g.gain += s.gain; g.n += 1; } else grouped.push(Object.assign({ n: 1 }, s));
    });
    planEl.innerHTML = plan.reached
      ? grouped.map((s) => `<li><span>${esc(s.name)}</span><b>${esc(s.from)} → ${esc(s.to)}${s.n > 1 ? ` <small>${t(`${s.n} 档`, `${s.n} steps`)}</small>` : ""}</b><i>+${s.gain.toFixed(3)}</i></li>`).join("")
      : "";
  }

  function bindGPA() {
    const container = document.getElementById("gpa-rows");
    const cumBox = document.getElementById("gpa-cum");
    if (cumBox && (gpaExtra.prevN || gpaExtra.prevW || gpaExtra.prevUW)) cumBox.open = true;
    container.addEventListener("change", (e) => {
      const el = e.target.closest("[data-gpa-field]");
      if (!el) return;
      const row = gpaRows[Number(el.dataset.idx)];
      if (!row) return;
      row[el.dataset.gpaField] = el.dataset.gpaField === "name" ? el.value.slice(0, 40) : el.value;
      saveJSON(GPA_KEY, gpaRows);
      // the controls already show the new value; only refresh the totals and plan
      renderGPA({ keepRows: true });
    });
    container.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gpa-del]");
      if (!btn || gpaRows.length <= 1) return;
      gpaRows.splice(Number(btn.dataset.gpaDel), 1);
      saveJSON(GPA_KEY, gpaRows);
      renderGPA();
    });
    [["gpa-prev-w", "prevW"], ["gpa-prev-uw", "prevUW"], ["gpa-prev-n", "prevN"]].forEach(([id, k]) => {
      document.getElementById(id).addEventListener("input", (e) => {
        gpaExtra[k] = e.target.value;
        saveJSON(GPA_EXTRA_KEY, gpaExtra);
        renderGPA();
      });
    });
    document.getElementById("gpa-target-select").addEventListener("change", (e) => {
      gpaExtra.target = Number(e.target.value);
      saveJSON(GPA_EXTRA_KEY, gpaExtra);
      renderGPA();
    });
  }

  /* ---------- 3D. Final exam target ---------- */
  function renderFinal() {
    const tbl = document.getElementById("final-table");
    if (!tbl) return;
    const t = window.OpenPH.t;
    document.getElementById("final-rule-note").innerHTML =
      `<b>${t("等级线", "Letter cutoffs")}</b> · ${t("用的是常见百分制（A- ≥ 90%、B+ ≥ 87% …）。各科老师的线可能不同，以课程大纲为准。",
        "Uses the common percentage scale (A- ≥ 90%, B+ ≥ 87% …). Your teacher's cutoffs may differ; check the syllabus.")}`;

    const targetSel = document.getElementById("final-target");
    const passing = rules().letters.filter((l) => l.min > 0);
    targetSel.innerHTML = passing.map((l) => `<option value="${esc(l.letter)}">${esc(l.letter)} ${t(`（≥ ${l.min}%）`, `(≥ ${l.min}%)`)}</option>`).join("");
    if (!letterRow(finalState.target)) finalState.target = passing[0] ? passing[0].letter : "";
    targetSel.value = finalState.target;
    const fields = { "final-course": "course", "final-current": "current", "final-weight": "weight" };
    Object.entries(fields).forEach(([id, k]) => {
      const el = document.getElementById(id);
      if (document.activeElement !== el) el.value = finalState[k];
    });

    const cur = num(finalState.current);
    const wPct = num(finalState.weight);
    const need = document.getElementById("final-need-num");
    const advice = document.getElementById("final-advice");
    const tag = document.getElementById("final-target-tag");
    tag.textContent = finalState.target;

    const curBad = cur !== null && (cur < 0 || cur > 120);
    const wBad = wPct !== null && (wPct <= 0 || wPct > 100);
    const mark = (id, bad) => {
      const el = document.getElementById(id);
      el.classList.toggle("is-invalid", bad);
      el.setAttribute("aria-invalid", bad ? "true" : "false");
    };
    mark("final-current", curBad);
    mark("final-weight", wBad);
    if (cur === null || wPct === null || curBad || wBad) {
      need.textContent = "–";
      advice.className = "advice-box";
      advice.textContent = curBad ? t("平时成绩要在 0–120% 之间。", "Current grade should be between 0 and 120%.")
        : wBad ? t("期末占比要在 1–100% 之间。", "The final's weight should be between 1 and 100%.")
        : t("填入平时成绩和期末占比。", "Enter your current grade and the final's weight.");
      tbl.innerHTML = "";
      return;
    }
    // Work in whole percentages and round away IEEE noise (90 × 0.7 = 62.99999…)
    const clean = (v) => Math.round(v * 1e6) / 1e6;
    const needed = (min) => clean((min * 100 - cur * (100 - wPct)) / wPct);
    const best = clean((cur * (100 - wPct) + 100 * wPct) / 100);
    const worst = clean((cur * (100 - wPct)) / 100);
    const up1 = (v) => (Math.ceil(clean(v * 10)) / 10).toFixed(1);
    const row = letterRow(finalState.target);
    const n = needed(row.min);
    const name = finalState.course ? `${finalState.course} ` : "";
    const nameEn = finalState.course ? `${finalState.course}: ` : "";

    if (n <= 0) {
      need.textContent = "0";
      advice.className = "advice-box reached";
      advice.textContent = t(`${name}已经稳了：期末就算 0 分，总评也有 ${worst.toFixed(1)}%，能拿 ${finalState.target}。`, `${nameEn}You're safe: even 0 on the final leaves ${worst.toFixed(1)}%, which is ${finalState.target}.`);
    } else if (n > 100) {
      need.textContent = ">100";
      advice.className = "advice-box";
      advice.textContent = t(`期末满分总评也只有 ${best.toFixed(1)}%（${letterForPct(best)}），到不了 ${finalState.target}。`, `Even 100 on the final gives ${best.toFixed(1)}% (${letterForPct(best)}), short of ${finalState.target}.`);
    } else {
      need.textContent = up1(n);
      advice.className = "advice-box";
      advice.textContent = t(`${name}期末考到 ${up1(n)}% 以上，总评就能拿 ${finalState.target}（≥ ${row.min}%）。`, `${nameEn}Score ${up1(n)}%+ on the final to get ${finalState.target} (≥ ${row.min}%).`);
    }

    tbl.innerHTML = `<thead><tr><th>${t("等级", "Letter")}</th><th>${t("总评线", "Cutoff")}</th><th>${t("期末要考", "Final needed")}</th></tr></thead><tbody>` +
      passing.map((l) => {
        const v = needed(l.min);
        const cell = v <= 0 ? t("已稳", "Secured") : v > 100 ? t("到不了", "Out of reach") : `${up1(v)}%`;
        const cls = v <= 0 ? "ok" : v > 100 ? "no" : "";
        return `<tr class="${l.letter === finalState.target ? "on" : ""}"><td>${esc(l.letter)}</td><td>${l.min}%</td><td class="${cls}">${cell}</td></tr>`;
      }).join("") + "</tbody>";
  }

  function bindFinal() {
    const map = { "final-course": "course", "final-current": "current", "final-weight": "weight", "final-target": "target" };
    Object.entries(map).forEach(([id, k]) => {
      const el = document.getElementById(id);
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => {
        finalState[k] = k === "course" ? el.value.slice(0, 40) : el.value;
        saveJSON(FINAL_KEY, finalState);
        renderFinal();
      });
    });
  }

  /* ---------- 3E. Schedule ---------- */
  function renderSchedule() {
    const picksEl = document.getElementById("sched-picks");
    const gridEl = document.getElementById("sched-grid");
    if (!picksEl || !gridEl) return;
    const t = window.OpenPH.t;
    const courses = window.OPENPH_DATA.demoCourses;

    picksEl.innerHTML = courses.map((c) => `
      <button type="button" class="course-pill ${selectedCourses.has(c.id) ? "on" : ""}" data-course="${c.id}">
        ${selectedCourses.has(c.id) ? "✓" : "+"} ${esc(c.name)}
      </button>
    `).join("");

    const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
    const dayLabels = t(["一", "二", "三", "四", "五"], days);
    const slotMap = {};
    courses.filter((c) => selectedCourses.has(c.id)).forEach((c) => {
      c.slots.forEach((slot) => {
        if (!slotMap[slot]) slotMap[slot] = [];
        slotMap[slot].push(c);
      });
    });

    let gridHtml = `<div class="sched-h"></div>` + dayLabels.map((d) => `<div class="sched-h">${d}</div>`).join("");
    const conflicts = [];
    for (let p = 1; p <= 4; p++) {
      gridHtml += `<div class="sched-h">P${p}</div>`;
      days.forEach((d, dIdx) => {
        const list = slotMap[`${d}-${p}`] || [];
        if (list.length > 1) {
          conflicts.push(`${dayLabels[dIdx]} P${p}: ${list.map((x) => x.short).join(" × ")}`);
          gridHtml += `<div class="sched-cell conflict">${list.map((x) => esc(x.short)).join("/")}</div>`;
        } else if (list.length === 1) {
          gridHtml += `<div class="sched-cell filled">${esc(list[0].short)}</div>`;
        } else {
          gridHtml += `<div class="sched-cell">·</div>`;
        }
      });
    }
    gridEl.innerHTML = gridHtml;

    document.getElementById("sched-conflict-num").textContent = conflicts.length;
    document.getElementById("sched-count-tag").textContent = t(`${selectedCourses.size} 门`, `${selectedCourses.size} selected`);
    const adv = document.getElementById("sched-advice");
    if (conflicts.length === 0) {
      adv.className = "advice-box reached";
      adv.textContent = t("无时间冲突", "No conflicts");
    } else {
      adv.className = "advice-box";
      adv.textContent = conflicts.join(" · ");
    }

    picksEl.querySelectorAll("[data-course]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.course;
        if (selectedCourses.has(id)) selectedCourses.delete(id);
        else selectedCourses.add(id);
        renderSchedule();
      });
    });
  }

  /* ---------- 4. Init ---------- */
  function initTools() {
    if (!document.getElementById("tool-dock-grid")) return;
    activeTab = "gpa";
    initSearch();
    initFilterChips();
    const tabBar = document.querySelector(".wb-tabs");
    if (tabBar) {
      tabBar.addEventListener("scroll", updateTabFade, { passive: true });
      if (!tabFadeResizeBound) { tabFadeResizeBound = true; window.addEventListener("resize", updateTabFade, { passive: true }); }
      setTimeout(updateTabFade, 0);
    }
    initAP();
    bindGPA();
    bindFinal();
    const ext = window.OpenPHTools || {};
    if (ext.initDDL) ext.initDDL();
    if (ext.initMistakes) ext.initMistakes();

    document.querySelectorAll("[data-wb-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchWorkbenchTab(btn.dataset.wbTab));
    });

    const urlTool = new URLSearchParams(window.location.search).get("tool");
    if (urlTool && TABS.includes(urlTool)) switchWorkbenchTab(urlTool);

    document.getElementById("ib-target-select").addEventListener("change", (e) => {
      ibState.target = Number(e.target.value); saveJSON(IB_KEY, ibState); renderIB();
    });
    document.getElementById("ib-reset-btn").addEventListener("click", () => {
      ibState = clone(DEFAULT_IB); saveJSON(IB_KEY, ibState); renderIB();
    });
    document.getElementById("ib-copy-btn").addEventListener("click", () => {
      const total = ibState.subjects.reduce((a, s) => a + s.score, 0) + ibState.bonus;
      copyText(`OpenPH IB: ${total}/45 — ` + ibState.subjects.map((s) => `${s.name} ${s.score}`).join(", "));
    });
    document.getElementById("ap-copy-btn").addEventListener("click", () => {
      const cfg = apCfg();
      const pctText = document.getElementById("ap-pct-badge").textContent;
      copyText(Array.isArray(cfg.cuts)
        ? `OpenPH ${cfg.name}: ${document.getElementById("ap-score-num").textContent}/5 (${pctText})`
        : `OpenPH ${cfg.name}: ${pctText}`);
    });
    document.getElementById("gpa-add-btn").addEventListener("click", () => {
      if (gpaRows.length >= 20) return;
      gpaRows.push({ name: "Elective", tier: "regular", grade: "A" }); saveJSON(GPA_KEY, gpaRows); renderGPA();
    });
    document.getElementById("gpa-reset-btn").addEventListener("click", () => {
      gpaRows = clone(DEFAULT_GPA); gpaExtra = clone(DEFAULT_GPA_EXTRA);
      saveJSON(GPA_KEY, gpaRows); saveJSON(GPA_EXTRA_KEY, gpaExtra); renderGPA();
    });
    document.getElementById("gpa-copy-btn").addEventListener("click", () => {
      copyText(`OpenPH GPA: ${document.getElementById("gpa-weighted").textContent} W / ${document.getElementById("gpa-unweighted").textContent} UW`);
    });
    document.getElementById("sched-fix-btn").addEventListener("click", () => {
      const used = new Set(), kept = new Set();
      window.OPENPH_DATA.demoCourses.forEach((c) => {
        if (!selectedCourses.has(c.id)) return;
        if (!c.slots.some((s) => used.has(s))) { kept.add(c.id); c.slots.forEach((s) => used.add(s)); }
      });
      selectedCourses = kept;
      renderSchedule();
    });

    function renderAll() {
      updateTabFade();
      renderToolDock(); renderIB(); fillAPOptions(); renderAP(); renderGPA(); renderFinal(); renderSchedule();
      if (ext.renderDDL) ext.renderDDL();
      if (ext.renderMistakes) ext.renderMistakes();
    }
    window.OpenPH.setActiveRender(renderAll);
    renderAll();
  }

  window.OpenPH.registerPage("tools", initTools);

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => window.OpenPH.showToast(window.OpenPH.t("已复制", "Copied")));
    }
  }
})();
