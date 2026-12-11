/* ==========================================================================
   OpenPH — Study page: course roadmap (#4), teacher tags (#5), course
   overview cards (#8), cheat sheets (#6) and teacher office hours (#10).
   Content comes from OPENPH_STUDY (assets/study-data.js).
   ========================================================================== */

(function () {
  "use strict";

  const P = window.OpenPHPlanner;
  const esc = P.esc;
  const COURSE_KEY = "openph_v2_roadmap_course";

  const state = { course: null, teacherOnly: false, cnOnly: false, sheetCourse: "all", masked: false, revealed: new Set() };

  const KIND = {
    video: ["视频", "Video"],
    course: ["网课", "Course"],
    notes: ["笔记", "Notes"],
    official: ["官方", "Official"],
    practice: ["练习", "Practice"]
  };
  const CN = {
    direct: ["国内直连", "Works in China", "ok"],
    vpn: ["需要梯子", "Needs VPN", "warn"],
    unknown: ["国内访问未确认", "China access unchecked", "muted"]
  };
  const DAYS = { 1: ["周一", "Mon"], 2: ["周二", "Tue"], 3: ["周三", "Wed"], 4: ["周四", "Thu"], 5: ["周五", "Fri"] };

  function text(obj, lang) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return obj[lang] || obj.zh || obj.en || "";
  }

  function teacherBadge(tag, t) {
    if (!tag) return "";
    const label = tag.type === "preclass" ? t("老师指定 · 课前必看", "Teacher: watch before class") : t("老师推荐", "Teacher pick");
    return `<span class="tag pl-teacher" title="${esc(tag.teacher || "")}">${label}${tag.teacher ? ` · ${esc(tag.teacher)}` : ""}</span>`;
  }

  function resourceHTML(r, t, lang) {
    const url = P.safeUrl(r.url);
    const kind = KIND[r.kind] || KIND.notes;
    const cn = CN[r.cn] || CN.unknown;
    return `
      <li class="pl-res">
        <div class="pl-res-main">
          ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text(r.title, lang))} ↗</a>` : `<span>${esc(text(r.title, lang))}</span>`}
          <div class="pl-res-tags">
            <span class="tag tag-neutral">${t(kind[0], kind[1])}</span>
            <span class="tag pl-cn pl-cn-${cn[2]}">${t(cn[0], cn[1])}</span>
            ${teacherBadge(r.teacherTag, t)}
          </div>
        </div>
      </li>`;
  }

  function filterRes(list) {
    return list.filter((r) => (!state.teacherOnly || r.teacherTag) && (!state.cnOnly || r.cn === "direct"));
  }

  function overviewHTML(c, t, lang) {
    const o = c.overview;
    const form = P.safeUrl(P.study().overviewFormUrl || "");
    if (!o) {
      return `
        <div class="pl-overview is-empty">
          <div>
            <b>${t("课业量和避坑", "Workload & tips")}</b>
            <p>${t("还没有学长学姐填写这门课的课业量和避坑建议。", "No senior has filled in workload and tips for this course yet.")}</p>
          </div>
          ${form ? `<a class="btn btn-secondary btn-xs" href="${esc(form)}" target="_blank" rel="noopener">${t("我上过这门课，来填 ↗", "I took it — add tips ↗")}</a>` : ""}
        </div>`;
    }
    const dots = o.difficulty ? `<span class="pl-diff" aria-label="${t("难度", "Difficulty")} ${o.difficulty}/5">${"●".repeat(o.difficulty)}${"○".repeat(5 - o.difficulty)}</span>` : "";
    return `
      <div class="pl-overview">
        <div class="pl-ov-row">
          ${o.workload ? `<div><small>${t("每周课业量", "Weekly workload")}</small><b>${esc(text(o.workload, lang))}</b></div>` : ""}
          ${o.difficulty ? `<div><small>${t("难度", "Difficulty")}</small><b>${dots}</b></div>` : ""}
          ${o.prereq ? `<div><small>${t("建议先修", "Prerequisites")}</small><b>${esc(text(o.prereq, lang))}</b></div>` : ""}
        </div>
        ${(o.tips || []).length ? `<ol class="pl-tips">${o.tips.slice(0, 3).map((x) => `<li>${esc(text(x, lang))}</li>`).join("")}</ol>` : ""}
        ${o.by ? `<p class="pl-sub">${esc(text(o.by, lang))}${o.updated ? ` · ${esc(o.updated)}` : ""}</p>` : ""}
      </div>`;
  }

  function renderRoadmap() {
    const el = document.getElementById("study-roadmap");
    if (!el) return;
    const t = window.OpenPH.t;
    const lang = window.OpenPH.state.lang;
    const courses = P.courses();
    if (!courses.length) { el.innerHTML = `<div class="lib-empty"><p>${t("还没有课程路线图。", "No course roadmaps yet.")}</p></div>`; return; }
    if (!P.course(state.course)) state.course = courses[0].id;
    const c = P.course(state.course);

    const sheets = (P.study().cheatSheets || []).filter((s) => s.course === c.id);
    const courseWide = filterRes(c.resources.filter((r) => r.units === "all"));
    const hasTerms = c.units.some((u) => u.term);
    const termLabel = { fall: t("上学期", "Fall semester"), spring: t("下学期", "Spring semester") };

    const unitRow = (u) => {
      const res = filterRes(c.resources.filter((r) => Array.isArray(r.units) && r.units.includes(u.n)));
      const sheet = sheets.find((s) => s.unit === u.n);
      return `
        <li class="pl-unit">
          <div class="pl-unit-head">
            <span class="pl-unit-n">U${u.n}</span>
            <span class="pl-unit-title">${esc(u.title)}</span>
            ${sheet ? `<button type="button" class="pl-link" data-open-sheet="${esc(sheet.id)}">${t("速查卡", "Cheat sheet")} →</button>` : ""}
          </div>
          ${res.length ? `<ul class="pl-res-list">${res.map((r) => resourceHTML(r, t, lang)).join("")}</ul>` : ""}
        </li>`;
    };

    let unitsHTML;
    if (hasTerms) {
      unitsHTML = ["fall", "spring"].map((term) => {
        const us = c.units.filter((u) => u.term === term);
        return us.length ? `<div class="pl-term"><div class="lib-label">${termLabel[term]}</div><ol class="pl-units">${us.map(unitRow).join("")}</ol></div>` : "";
      }).join("") + (c.units.some((u) => !u.term) ? `<ol class="pl-units">${c.units.filter((u) => !u.term).map(unitRow).join("")}</ol>` : "");
    } else {
      unitsHTML = `<p class="pl-sub">${t("上下学期怎么分还没和课代表确认，先按 College Board 的 Unit 顺序列出。", "PH's semester split isn't confirmed with class reps yet, so units follow the College Board order.")}</p><ol class="pl-units">${c.units.map(unitRow).join("")}</ol>`;
    }

    const ced = P.safeUrl(c.ced);
    el.innerHTML = `
      <div class="chip-row pl-course-chips" role="tablist" aria-label="${t("课程", "Course")}">
        ${courses.map((x) => `<button type="button" class="chip ${x.id === c.id ? "active" : ""}" data-rm-course="${esc(x.id)}" aria-pressed="${x.id === c.id}">${esc(x.name)}</button>`).join("")}
      </div>
      <div class="pl-course">
        <div class="pl-course-head">
          <h2>${esc(c.name)}</h2>
          ${ced ? `<a class="pl-link" href="${esc(ced)}" target="_blank" rel="noopener noreferrer">${t("College Board 官方课程说明 ↗", "College Board course page ↗")}</a>` : ""}
        </div>
        ${overviewHTML(c, t, lang)}
        <div class="pl-filters">
          <label class="aside-toggle pl-inline"><input type="checkbox" data-rm-cn ${state.cnOnly ? "checked" : ""}><span>${t("只看国内直连", "China-accessible only")}</span></label>
        </div>
        <div class="pl-block">
          <div class="lib-label">${t("全课程通用", "Whole course")}</div>
          ${courseWide.length ? `<ul class="pl-res-list">${courseWide.map((r) => resourceHTML(r, t, lang)).join("")}</ul>`
            : `<p class="pl-empty">${state.teacherOnly ? t("这门课还没有老师推荐的资料。老师可以通过投稿表单推荐。", "No teacher picks for this course yet.") : t("没有符合筛选条件的资料。", "Nothing matches these filters.")}</p>`}
        </div>
        <div class="pl-block">
          <div class="lib-label">${t("按 Unit", "By unit")}</div>
          ${unitsHTML}
        </div>
        <p class="pl-sub">${t("目前收录的是公开学习资源，链接都指向原网站；老师推荐的资料会单独标注。", "These are public study resources linking to their original sites; teacher picks are marked separately.")}</p>
      </div>`;
  }

  function renderSheets() {
    const el = document.getElementById("study-sheets");
    if (!el) return;
    const t = window.OpenPH.t;
    const lang = window.OpenPH.state.lang;
    const all = P.study().cheatSheets || [];
    const courseIds = Array.from(new Set(all.map((s) => s.course)));
    if (state.sheetCourse !== "all" && !courseIds.includes(state.sheetCourse)) state.sheetCourse = "all";
    const list = all.filter((s) => state.sheetCourse === "all" || s.course === state.sheetCourse);

    el.innerHTML = `
      <div class="pl-sheet-bar">
        <div class="chip-row">
          <button type="button" class="chip ${state.sheetCourse === "all" ? "active" : ""}" data-sheet-course="all">${t("全部", "All")}<span class="tab-count">${all.length}</span></button>
          ${courseIds.map((id) => `<button type="button" class="chip ${state.sheetCourse === id ? "active" : ""}" data-sheet-course="${esc(id)}">${esc(P.courseName(id))}</button>`).join("")}
        </div>
        <div class="pl-sheet-actions">
          <label class="aside-toggle pl-inline"><input type="checkbox" data-sheet-mask ${state.masked ? "checked" : ""}><span>${t("遮住答案自测", "Hide answers")}</span></label>
          <button type="button" class="btn btn-ghost btn-xs" data-sheet-print>${t("打印", "Print")}</button>
        </div>
      </div>
      ${list.length ? list.map((s) => `
        <article class="pl-sheet" id="sheet-${esc(s.id)}">
          <h3>${esc(text(s.title, lang))}</h3>
          <dl class="pl-qa">
            ${s.items.map((it, i) => {
              const key = `${s.id}:${i}`;
              const hidden = state.masked && !state.revealed.has(key);
              return `<div class="pl-qa-row"><dt>${esc(text(it.q, lang))}</dt><dd>${hidden
                ? `<button type="button" class="pl-reveal" data-reveal="${esc(key)}">${t("点一下看答案", "Tap to reveal")}</button><span class="pl-print-only">${esc(text(it.a, lang))}</span>`
                : esc(text(it.a, lang))}</dd></div>`;
            }).join("")}
          </dl>
          ${(s.pitfalls || []).length ? `<div class="pl-pitfalls"><div class="lib-label">${t("易错点", "Common traps")}</div><ul>${s.pitfalls.map((p) => `<li>${esc(text(p, lang))}</li>`).join("")}</ul></div>` : ""}
        </article>`).join("") : `<div class="lib-empty"><p>${t("还没有速查卡。", "No cheat sheets yet.")}</p></div>`}
      <p class="pl-sub">${t("内容是课本和 College Board 课程说明里的标准公式和常见错误。发现错误请在意见页反馈。", "Standard formulas and common mistakes from textbooks and the College Board course descriptions. Spot an error? Tell us on the feedback page.")}</p>`;
  }

  function renderOfficeHours() {
    const box = document.getElementById("study-oh");
    const list = document.getElementById("study-oh-list");
    if (!box || !list) return;
    const t = window.OpenPH.t;
    const lang = window.OpenPH.state.lang;
    const rows = (P.study().officeHours || []).filter((r) => DAYS[r.day]).slice().sort((a, b) => a.day - b.day || String(a.from).localeCompare(String(b.from)));
    box.hidden = !rows.length;
    if (!rows.length) { list.innerHTML = ""; return; }
    const today = new Date().getDay();
    list.innerHTML = rows.map((r) => `
      <li class="${r.day === today ? "is-today" : ""}">
        <b>${t(DAYS[r.day][0], DAYS[r.day][1])} ${esc(r.from)}–${esc(r.to)}</b>
        <span>${esc(r.teacher)} · ${esc(r.subject)}${r.room ? ` · ${esc(r.room)}` : ""}</span>
        ${r.note ? `<i>${esc(text(r.note, lang))}</i>` : ""}
      </li>`).join("");
  }

  function setView(view) {
    if (!["roadmap", "library", "sheets"].includes(view)) view = "roadmap";
    document.querySelectorAll("[data-view-pane]").forEach((p) => { p.hidden = p.dataset.viewPane !== view; });
    document.querySelectorAll("#study-view-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    const seg = document.getElementById("study-view-tabs");
    if (window.OpenPH.syncSegmented) {
      if (seg) window.OpenPH.syncSegmented(seg, false);
      const pane = document.querySelector(`[data-view-pane="${view}"]`);
      if (pane) pane.querySelectorAll(".segmented").forEach((s) => window.OpenPH.syncSegmented(s, true));
    }
    document.body.dataset.studyView = view;
    try {
      const url = new URL(window.location.href);
      if (view === "roadmap") url.searchParams.delete("view"); else url.searchParams.set("view", view);
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    } catch {}
  }

  function renderPlan() {
    renderRoadmap();
    renderSheets();
    renderOfficeHours();
  }

  function initPlan() {
    if (!document.getElementById("study-roadmap")) return;
    state.course = P.load(COURSE_KEY, null);
    state.teacherOnly = false;
    state.cnOnly = false;
    state.sheetCourse = "all";
    state.masked = false;
    state.revealed = new Set();

    document.getElementById("study-view-tabs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-view]");
      if (b) setView(b.dataset.view);
    });

    document.getElementById("study-roadmap").addEventListener("click", (e) => {
      const chip = e.target.closest("[data-rm-course]");
      const sheetBtn = e.target.closest("[data-open-sheet]");
      if (chip) {
        state.course = chip.dataset.rmCourse;
        P.save(COURSE_KEY, state.course);
        renderRoadmap();
      } else if (sheetBtn) {
        state.sheetCourse = "all";
        renderSheets();
        setView("sheets");
        const target = document.getElementById(`sheet-${sheetBtn.dataset.openSheet}`);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    document.getElementById("study-roadmap").addEventListener("change", (e) => {
      if (e.target.matches("[data-rm-cn]")) { state.cnOnly = e.target.checked; renderRoadmap(); }
    });

    const teacherToggle = document.getElementById("study-teacher-only");
    if (teacherToggle) {
      teacherToggle.checked = false;
      teacherToggle.addEventListener("change", () => {
        state.teacherOnly = teacherToggle.checked;
        renderRoadmap();
        document.dispatchEvent(new CustomEvent("openph:teacher-filter", { detail: state.teacherOnly }));
      });
    }

    const sheetsEl = document.getElementById("study-sheets");
    sheetsEl.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-sheet-course]");
      const reveal = e.target.closest("[data-reveal]");
      if (chip) { state.sheetCourse = chip.dataset.sheetCourse; renderSheets(); }
      else if (reveal) { state.revealed.add(reveal.dataset.reveal); renderSheets(); }
      else if (e.target.closest("[data-sheet-print]")) { setView("sheets"); window.print(); }
    });
    sheetsEl.addEventListener("change", (e) => {
      if (e.target.matches("[data-sheet-mask]")) {
        state.masked = e.target.checked;
        state.revealed = new Set();
        renderSheets();
      }
    });

    renderPlan();
    setView(new URLSearchParams(window.location.search).get("view") || "roadmap");
  }

  window.OpenPHStudyPlan = { initPlan, renderPlan, isTeacherOnly: () => state.teacherOnly };
})();
