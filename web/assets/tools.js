/* ==========================================================================
   OpenPH — Tools page: tool books + interactive workbench
   ========================================================================== */

(function () {
  "use strict";

  const IB_KEY = "openph_v2_ib_state";
  const GPA_KEY = "openph_v2_gpa_state";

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
    { name: "AP Physics C", tier: "ap", grade: "A-" },
    { name: "Honors English 11", tier: "honors", grade: "A" },
    { name: "World History", tier: "regular", grade: "A-" }
  ];

  const GRADE_POINTS = {
    "A+": 4.0, "A": 4.0, "A-": 3.7,
    "B+": 3.3, "B": 3.0, "B-": 2.7,
    "C+": 2.3, "C": 2.0
  };
  const TIER_BONUS = { regular: 0, honors: 0.5, ap: 1.0 };

  let activeToolFilter = "all";
  let ibState = loadJSON(IB_KEY, clone(DEFAULT_IB));
  let gpaRows = loadJSON(GPA_KEY, clone(DEFAULT_GPA));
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
    document.addEventListener("click", (e) => { if (!shell.contains(e.target)) dropdown.classList.remove("open"); });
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
  function switchWorkbenchTab(tab) {
    document.querySelectorAll("[data-wb-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.wbTab === tab);
    });
    document.querySelectorAll(".wb-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${tab}`);
    });
    const titleEl = document.getElementById("wb-active-title");
    const titles = {
      ib: ["IB 预估分", "IB Predicted Score"],
      ap: ["AP 换算", "AP Curve"],
      gpa: ["GPA 计算", "GPA Calculator"],
      schedule: ["选课冲突检查", "Schedule Check"]
    };
    if (titleEl && titles[tab]) {
      // keep data-zh/en in sync, or the next language pass resets the title to IB
      const [zh, en] = titles[tab];
      titleEl.dataset.zh = zh;
      titleEl.dataset.en = en;
      titleEl.textContent = window.OpenPH.t(zh, en);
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
          <span class="subj-name">${s.name}</span>
          <button type="button" class="lvl-toggle ${s.level === "HL" ? "hl" : ""}" data-ib-lvl="${idx}">${s.level}</button>
        </div>
        <span class="stepper">
          <button type="button" data-ib-step="${idx}" data-delta="-1" ${s.score <= 1 ? "disabled" : ""} aria-label="Decrease">−</button>
          <output>${s.score}</output>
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
          <output>${ibState.bonus}</output>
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

  /* ---------- 3B. AP ---------- */
  function initAP() {
    const sel = document.getElementById("ap-subject-select");
    if (!sel) return;
    sel.innerHTML = Object.entries(window.OPENPH_DATA.apCurves)
      .map(([k, v]) => `<option value="${k}">${v.name}</option>`).join("");
    sel.value = apSubjectKey;

    const mcqSlider = document.getElementById("ap-mcq-slider");
    const frqSlider = document.getElementById("ap-frq-slider");

    function syncBounds() {
      const cfg = window.OPENPH_DATA.apCurves[apSubjectKey];
      mcqSlider.max = cfg.mcqMax;
      frqSlider.max = cfg.frqMax;
      apMcq = Math.min(cfg.mcqMax, Math.round(cfg.mcqMax * 0.72));
      apFrq = Math.min(cfg.frqMax, Math.round(cfg.frqMax * 0.68));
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
    const cfg = window.OPENPH_DATA.apCurves[apSubjectKey];
    if (!cfg) return;
    const t = window.OpenPH.t;
    const w = typeof cfg.mcqWeight === "number" ? cfg.mcqWeight : 0.5;
    const pct = ((apMcq / cfg.mcqMax) * w * 100) + ((apFrq / cfg.frqMax) * (1 - w) * 100);
    let score = 1;
    cfg.cuts.forEach((cut, idx) => { if (pct >= cut) score = idx + 1; });

    document.getElementById("ap-mcq-readout").textContent = `${apMcq} / ${cfg.mcqMax}`;
    document.getElementById("ap-frq-readout").textContent = `${apFrq} / ${cfg.frqMax}`;
    document.getElementById("ap-score-num").textContent = score;
    document.getElementById("ap-pct-badge").textContent = `${pct.toFixed(1)}%`;
    document.getElementById("ap-meter-fill").style.width = `${Math.min(100, pct).toFixed(1)}%`;
    document.getElementById("ap-meter-target").style.left = `${cfg.cuts[4]}%`;

    document.getElementById("ap-curve-bars").innerHTML = cfg.cuts.map((c, idx) => `
      <div class="ap-band ${score === idx + 1 ? "hit" : ""}"><b>${idx + 1}</b>${c}%+</div>
    `).join("");

    const advice = document.getElementById("ap-advice");
    const cut5 = cfg.cuts[4];
    if (score === 5) {
      advice.className = "advice-box reached";
      advice.textContent = t(`高出 5 分线 ${(pct - cut5).toFixed(1)}%`, `+${(pct - cut5).toFixed(1)}% above 5 cutoff`);
    } else {
      const gapPct = cut5 - pct;
      const neededMcq = Math.ceil((gapPct / 50) * cfg.mcqMax);
      advice.className = "advice-box";
      advice.textContent = t(`距 5 分线差 ${gapPct.toFixed(1)}%（约 ${neededMcq} 道 MCQ）`, `${gapPct.toFixed(1)}% below 5 (~${neededMcq} MCQ)`);
    }
  }

  /* ---------- 3C. GPA ---------- */
  function renderGPA() {
    const container = document.getElementById("gpa-rows");
    if (!container) return;
    const t = window.OpenPH.t;
    const gradeOpts = Object.keys(GRADE_POINTS);

    container.innerHTML = gpaRows.map((row, idx) => `
      <div class="gpa-row">
        <input type="text" value="${row.name}" data-gpa-field="name" data-idx="${idx}" aria-label="Course">
        <select data-gpa-field="tier" data-idx="${idx}" aria-label="Level">
          <option value="regular" ${row.tier === "regular" ? "selected" : ""}>Regular</option>
          <option value="honors" ${row.tier === "honors" ? "selected" : ""}>Honors +0.5</option>
          <option value="ap" ${row.tier === "ap" ? "selected" : ""}>AP/HL +1.0</option>
        </select>
        <select data-gpa-field="grade" data-idx="${idx}" aria-label="Grade">
          ${gradeOpts.map((g) => `<option value="${g}" ${row.grade === g ? "selected" : ""}>${g}</option>`).join("")}
        </select>
        <button type="button" class="gpa-del" data-gpa-del="${idx}" aria-label="Remove">×</button>
      </div>
    `).join("");

    let uwSum = 0, wSum = 0;
    gpaRows.forEach((r) => {
      const base = GRADE_POINTS[r.grade] || 0;
      uwSum += base;
      wSum += base + (TIER_BONUS[r.tier] || 0);
    });
    const n = gpaRows.length || 1;
    document.getElementById("gpa-weighted").textContent = (wSum / n).toFixed(2);
    document.getElementById("gpa-unweighted").textContent = (uwSum / n).toFixed(2);
    document.getElementById("gpa-advice").textContent = t(`${gpaRows.length} 门课程`, `${gpaRows.length} courses`);

    container.querySelectorAll("[data-gpa-field]").forEach((el) => {
      el.addEventListener("change", () => {
        gpaRows[Number(el.dataset.idx)][el.dataset.gpaField] = el.value;
        saveJSON(GPA_KEY, gpaRows);
        renderGPA();
      });
    });
    container.querySelectorAll("[data-gpa-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (gpaRows.length <= 1) return;
        gpaRows.splice(Number(btn.dataset.gpaDel), 1);
        saveJSON(GPA_KEY, gpaRows);
        renderGPA();
      });
    });
  }

  /* ---------- 3D. Schedule ---------- */
  function renderSchedule() {
    const picksEl = document.getElementById("sched-picks");
    const gridEl = document.getElementById("sched-grid");
    if (!picksEl || !gridEl) return;
    const t = window.OpenPH.t;
    const courses = window.OPENPH_DATA.demoCourses;

    picksEl.innerHTML = courses.map((c) => `
      <button type="button" class="course-pill ${selectedCourses.has(c.id) ? "on" : ""}" data-course="${c.id}">
        ${selectedCourses.has(c.id) ? "✓" : "+"} ${c.name}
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
          gridHtml += `<div class="sched-cell conflict">${list.map((x) => x.short).join("/")}</div>`;
        } else if (list.length === 1) {
          gridHtml += `<div class="sched-cell filled">${list[0].short}</div>`;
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

  /* ---------- 4. Study Catalog (library index table) ---------- */
  function initTools() {
    if (!document.getElementById("tool-dock-grid")) return;
    initSearch();
    initFilterChips();
    initAP();

    document.querySelectorAll("[data-wb-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchWorkbenchTab(btn.dataset.wbTab);
        const seg = btn.closest(".segmented");
        if (seg && window.OpenPH.syncSegmented) window.OpenPH.syncSegmented(seg, false);
      });
    });

    const urlTool = new URLSearchParams(window.location.search).get("tool");
    if (urlTool && ["ib", "ap", "gpa", "schedule"].includes(urlTool)) switchWorkbenchTab(urlTool);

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
      const cfg = window.OPENPH_DATA.apCurves[apSubjectKey];
      copyText(`OpenPH ${cfg.name}: ${document.getElementById("ap-score-num").textContent}/5 (${document.getElementById("ap-pct-badge").textContent})`);
    });
    document.getElementById("gpa-add-btn").addEventListener("click", () => {
      gpaRows.push({ name: "Elective", tier: "regular", grade: "A" }); saveJSON(GPA_KEY, gpaRows); renderGPA();
    });
    document.getElementById("gpa-reset-btn").addEventListener("click", () => {
      gpaRows = clone(DEFAULT_GPA); saveJSON(GPA_KEY, gpaRows); renderGPA();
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
      renderToolDock(); renderIB(); renderAP(); renderGPA(); renderSchedule();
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
