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
  const MINE_KEY = "openph_v2_my_courses";   // starred courses: a list of course ids, kept on this device only

  const state = { course: null, teacherOnly: false, cnOnly: false, sheetCourse: "all", masked: false, revealed: new Set(), mine: [], indexOpen: false };

  /* Course index: courses grouped by subject area, in the order AP Central uses. A course's group comes
     from its `subject`; anything not listed falls under "Other". `alias` holds the Chinese names (and common
     short forms) people type when searching. */
  const GROUPS = [
    { id: "science", zh: "科学", en: "Sciences", subjects: ["Physics", "Chemistry", "Biology", "Environmental Science"] },
    { id: "math", zh: "数学与计算机", en: "Math & Computer Science", subjects: ["Math", "Statistics", "Computer Science"] },
    { id: "social", zh: "历史与社科", en: "History & Social Sciences", subjects: ["Economics", "Psychology", "History", "Government", "Geography"] },
    { id: "english", zh: "英语", en: "English", subjects: ["English"] },
    { id: "lang", zh: "语言与文化", en: "World Languages", subjects: ["Chinese", "Spanish", "French", "German", "Japanese", "Latin"] },
    { id: "arts", zh: "艺术", en: "Arts", subjects: ["Art", "Music"] }
  ];
  const OTHER = { id: "other", zh: "其他", en: "Other" };
  const ALIAS = {
    Physics: "物理 phys", Chemistry: "化学 chem", Biology: "生物 bio", "Environmental Science": "环境 apes",
    Math: "数学 math", Statistics: "统计 stats", "Computer Science": "计算机 cs 编程",
    Economics: "经济 econ", Psychology: "心理 psych", History: "历史", Government: "政府 政治 gov", Geography: "地理",
    English: "英语 英文 lang lit", Art: "艺术 美术", Music: "音乐"
  };
  const NAME_ALIAS = [[/micro/i, "微观"], [/macro/i, "宏观"], [/calculus/i, "微积分 calc"], [/statistics/i, "统计 stats"], [/precalculus/i, "预备微积分 precalc"], [/mechanics/i, "力学"], [/electricity|magnetism/i, "电磁"]];

  const groupOf = (c) => GROUPS.find((g) => g.subjects.includes(c.subject)) || OTHER;
  const haystack = (c) => {
    const g = groupOf(c);
    return [c.name, c.subject, ALIAS[c.subject] || "", g.zh, g.en, ...NAME_ALIAS.filter(([re]) => re.test(c.name)).map(([, a]) => a)]
      .join(" ").toLowerCase();
  };
  const STAR = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>`;
  const CHEVRON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;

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
          ${url ? `<a href="${esc(url)}" data-track="res:open" target="_blank" rel="noopener noreferrer">${esc(text(r.title, lang))} ↗</a>` : `<span>${esc(text(r.title, lang))}</span>`}
          <div class="pl-res-tags">
            <span class="tag tag-neutral">${t(kind[0], kind[1])}</span>
            <span class="tag pl-cn pl-cn-${cn[2]}">${t(cn[0], cn[1])}</span>
            ${teacherBadge(r.teacherTag, t)}
          </div>
        </div>
      </li>`;
  }

  // An upload from the library that its uploader tied to this unit ("@course/unit" tag)
  function uploadHTML(r, t, lang) {
    const kind = r.sourceLabel ? r.sourceLabel[lang] : "";
    return `
      <li class="pl-res">
        <div class="pl-res-main">
          <a href="study.html?open=${encodeURIComponent(r.id)}" data-open-upload="${esc(r.id)}">${esc(r.zh.title)}</a>
          <div class="pl-res-tags">
            <span class="tag tag-neutral">${esc(kind)}</span>
            <span class="pl-sub">${t("同学上传", "Uploaded by")} · ${esc(r.uploader)}</span>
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

  function indexBodyHTML(courses, current, t, lang) {
    const row = (x) => {
      const starred = state.mine.includes(x.id);
      return `<li class="pl-index-row ${x.id === current.id ? "is-current" : ""}" data-hay="${esc(haystack(x))}">
        <button type="button" class="pl-index-pick" data-rm-course="${esc(x.id)}" ${x.id === current.id ? 'aria-current="true"' : ""}>
          <span class="pl-index-name">${esc(x.name)}</span>
          <span class="pl-index-count">${t(`${x.resources.length} 份资料`, `${x.resources.length} resources`)}</span>
        </button>
        <button type="button" class="pl-star ${starred ? "is-on" : ""}" data-star="${esc(x.id)}" aria-pressed="${starred}"
          aria-label="${esc(starred ? t(`从我的课程移除 ${x.name}`, `Remove ${x.name} from my courses`) : t(`把 ${x.name} 加到我的课程`, `Add ${x.name} to my courses`))}">${STAR}</button>
      </li>`;
    };
    const section = (id, title, list, extra = "") => `<section class="pl-index-group" data-group="${id}">
        <h3>${esc(title)}</h3>${extra}<ul>${list.map(row).join("")}</ul></section>`;

    const mine = state.mine.map((id) => courses.find((x) => x.id === id)).filter(Boolean);
    let html = mine.length
      ? section("mine", t("我的课程", "My courses"), mine)
      : `<p class="pl-index-hint" data-group-hint>${t("点课程右边的 ☆，把自己在上的课放到最上面。只存在这台设备上。", "Tap ☆ next to a course to pin it here. Saved on this device only.")}</p>`;
    [...GROUPS, OTHER].forEach((g) => {
      const list = courses.filter((x) => groupOf(x) === g);
      if (list.length) html += section(g.id, text(g, lang), list);
    });
    return html + `<p class="pl-index-empty" data-index-empty hidden>${t("没有找到这门课。可以在意见页告诉我们想要哪门课的路线图。", "No such course yet. Tell us on the feedback page which roadmap you need.")}</p>`;
  }

  // Filter the index in place, so typing never re-renders the search box
  function filterIndex(q) {
    const body = document.querySelector("[data-index-body]");
    if (!body) return;
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let any = false;
    body.querySelectorAll(".pl-index-group").forEach((g) => {
      let shown = 0;
      g.querySelectorAll(".pl-index-row").forEach((r) => {
        const ok = words.every((w) => r.dataset.hay.includes(w));
        r.hidden = !ok;
        if (ok) shown++;
      });
      // While searching, "My courses" would only repeat results from the groups below
      g.hidden = !shown || (words.length > 0 && g.dataset.group === "mine");
      if (!g.hidden) any = true;
    });
    const hint = body.querySelector("[data-group-hint]");
    if (hint) hint.hidden = words.length > 0;
    body.querySelector("[data-index-empty]").hidden = any;
  }

  function setIndexOpen(open, { focus = true } = {}) {
    const box = document.getElementById("pl-index");
    const btn = document.querySelector("[data-index-toggle]");
    if (!box || !btn) return;
    state.indexOpen = open;
    box.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    document.documentElement.classList.toggle("pl-index-open", open);
    if (open) {
      const search = box.querySelector("[data-index-search]");
      search.value = "";
      filterIndex("");
      // Keep the current course in view; only jump into the search box where there is a real keyboard
      const cur = box.querySelector(".is-current");
      if (cur) cur.scrollIntoView({ block: "nearest" });
      if (focus && window.matchMedia("(pointer: fine)").matches) search.focus();
    } else if (focus) {
      btn.focus();
    }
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

    const TOPIC_TYPE = { concept: t("概念", "Concept"), method: t("方法", "Method"), calculus: t("微积分", "Calculus"), theorem: t("定理", "Theorem") };
    const noteList = (label, list, withType) => list && list.length
      ? `<div class="pl-notes-group"><div class="lib-label">${label}</div><ul class="pl-notes">${list.map((x) =>
          `<li>${withType && TOPIC_TYPE[x.type] ? `<span class="pl-note-type">${TOPIC_TYPE[x.type]}</span>` : ""}${esc(text(x, lang))}</li>`).join("")}</ul></div>`
      : "";
    // What PH actually covered in a unit (topics, problem types, extras beyond the CED); hidden until opened.
    const unitNotesHTML = (u) => {
      const topics = u.topics || [], types = u.problemTypes || [], extra = u.beyondCED || [], emphasis = u.emphasis || [];
      if (!topics.length && !types.length && !extra.length && !emphasis.length) return "";
      const bits = [topics.length && t(`知识点 ${topics.length}`, `${topics.length} topics`), types.length && t(`题型 ${types.length}`, `${types.length} problem types`)].filter(Boolean);
      return `<details class="pl-details pl-unit-notes">
          <summary>${bits.join(" · ")}</summary>
          ${noteList(t("知识点", "Topics"), topics, true)}
          ${noteList(t("常见题型", "Common problem types"), types, false)}
          ${noteList(t("课上强调的重点", "Stressed in class"), emphasis, false)}
          ${noteList(t("PH 比 College Board 多讲的", "Covered at PH beyond the College Board outline"), extra, false)}
          ${c.unitNotesSource ? `<p class="pl-sub">${t("来源：", "Source: ")}${esc(text(c.unitNotesSource, lang))}</p>` : ""}
        </details>`;
    };

    const unitRow = (u) => {
      const res = filterRes(c.resources.filter((r) => Array.isArray(r.units) && r.units.includes(u.n)));
      const ups = !state.teacherOnly && window.OpenPHStudyLib ? window.OpenPHStudyLib.unitUploads(c.id, u.n) : [];
      const sheet = sheets.find((s) => s.unit === u.n);
      return `
        <li class="pl-unit">
          <div class="pl-unit-head">
            <span class="pl-unit-n">U${u.n}</span>
            <span class="pl-unit-title">${esc(u.title)}${u.chapters ? `<span class="pl-unit-ch">${esc(u.chapters)}</span>` : ""}</span>
            ${sheet ? `<button type="button" class="pl-link" data-open-sheet="${esc(sheet.id)}">${t("速查卡", "Cheat sheet")} →</button>` : ""}
          </div>
          ${res.length ? `<ul class="pl-res-list">${res.map((r) => resourceHTML(r, t, lang)).join("")}</ul>` : ""}
          ${ups.length ? `<ul class="pl-res-list">${ups.map((r) => uploadHTML(r, t, lang)).join("")}</ul>` : ""}
          ${unitNotesHTML(u)}
        </li>`;
    };

    let unitsHTML;
    if (hasTerms) {
      unitsHTML = ["fall", "spring"].map((term) => {
        const us = c.units.filter((u) => u.term === term);
        return us.length ? `<div class="pl-term"><div class="lib-label">${termLabel[term]}</div><ol class="pl-units">${us.map(unitRow).join("")}</ol></div>` : "";
      }).join("") + (c.units.some((u) => !u.term) ? `<div class="pl-term"><div class="lib-label">${t("还没排进学期", "Not scheduled yet")}</div><ol class="pl-units">${c.units.filter((u) => !u.term).map(unitRow).join("")}</ol></div>` : "");
    } else {
      unitsHTML = `<p class="pl-sub">${t("上下学期怎么分还没和课代表确认，先按 College Board 的 Unit 顺序列出。", "PH's semester split isn't confirmed with class reps yet, so units follow the College Board order.")}</p><ol class="pl-units">${c.units.map(unitRow).join("")}</ol>`;
    }

    const ced = P.safeUrl(c.ced);
    el.innerHTML = `
      <div class="pl-course">
        <div class="pl-course-head">
          <div class="pl-picker">
            <div class="pl-crumb">${esc(text(groupOf(c), lang))} · ${t(`共 ${courses.length} 门课程`, `${courses.length} courses`)}</div>
            <h2><button type="button" class="pl-switch" data-index-toggle aria-label="${esc(`${c.name}，${t("换课程", "change course")}`)}" aria-haspopup="dialog" aria-expanded="${state.indexOpen}" aria-controls="pl-index">
              <span class="pl-switch-name">${esc(c.name)}</span><span class="pl-switch-hint">${t("换课程", "Change")}${CHEVRON}</span>
            </button></h2>
            <div class="pl-index" id="pl-index" role="dialog" aria-label="${t("选择课程", "Choose a course")}" ${state.indexOpen ? "" : "hidden"}>
              <div class="pl-index-top">
                <input type="search" class="pl-index-search" data-index-search autocomplete="off"
                  placeholder="${t("搜课程，比如 calc、物理、微观", "Search, e.g. calc, physics, micro")}" aria-label="${t("搜课程", "Search courses")}">
                <button type="button" class="pl-index-close" data-index-close aria-label="${t("关闭", "Close")}">×</button>
              </div>
              <div class="pl-index-body" data-index-body>${indexBodyHTML(courses, c, t, lang)}</div>
            </div>
          </div>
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
          <div class="lib-label">${c.textbook ? t("按 Unit / 教材章节", "By unit & textbook chapter") : t("按 Unit", "By unit")}</div>
          ${c.textbook ? `<p class="pl-sub pl-textbook">${esc(text(c.textbook, lang))}</p>` : ""}
          ${unitsHTML}
        </div>
        <p class="pl-sub">${t("目前收录的是公开学习资源，链接都指向原网站；老师推荐的资料会单独标注。", "These are public study resources linking to their original sites; teacher picks are marked separately.")}</p>
        ${(window.OPENPH_CONFIG || {}).authEnabled ? `<p class="pl-sub">${t("有这门课的笔记？", "Have notes for this course?")} <a class="pl-link" href="upload.html?course=${encodeURIComponent(c.id)}">${t("上传时选上课程和 Unit，就会显示在这里 →", "Pick the course and unit when uploading and they'll show up here →")}</a></p>` : ""}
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
    // Keep each course's sheets together and in unit order, whatever order they were added in.
    const courseOrder = Array.from(new Set(all.map((s) => s.course)));
    const list = all.filter((s) => state.sheetCourse === "all" || s.course === state.sheetCourse)
      .slice().sort((a, b) => courseOrder.indexOf(a.course) - courseOrder.indexOf(b.course) || a.unit - b.unit);

    el.innerHTML = `
      <div class="pl-sheet-bar">
        <div class="chip-row">
          <button type="button" class="chip ${state.sheetCourse === "all" ? "active" : ""}" data-sheet-course="all">${t("全部", "All")}<span class="tab-count">${all.length}</span></button>
          ${courseIds.map((id) => `<button type="button" class="chip ${state.sheetCourse === id ? "active" : ""}" data-sheet-course="${esc(id)}">${esc(P.courseName(id))}</button>`).join("")}
        </div>
        <div class="pl-sheet-actions">
          <label class="aside-toggle pl-inline"><input type="checkbox" data-sheet-mask ${state.masked ? "checked" : ""}><span>${t("遮住答案自测", "Hide answers")}</span></label>
          ${state.masked ? (() => {
            const total = list.reduce((a, x) => a + x.items.length, 0);
            const seen = list.reduce((a, x) => a + x.items.filter((_, i) => state.revealed.has(`${x.id}:${i}`)).length, 0);
            return `<span class="pl-sub pl-progress">${t(`已看 ${seen}/${total}`, `${seen}/${total} revealed`)}</span>${seen ? `<button type="button" class="btn btn-ghost btn-xs" data-sheet-cover>${t("全部盖回", "Cover all")}</button>` : ""}`;
          })() : ""}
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
              const shown = state.masked && state.revealed.has(key);
              return `<div class="pl-qa-row"><dt>${esc(text(it.q, lang))}</dt><dd>${hidden
                ? `<button type="button" class="pl-reveal" data-reveal="${esc(key)}">${t("点一下看答案", "Tap to reveal")}</button><span class="pl-print-only">${esc(text(it.a, lang))}</span>`
                : shown
                  ? `<button type="button" class="pl-answer" data-cover="${esc(key)}" title="${t("再点一下盖回去", "Tap again to hide")}">${esc(text(it.a, lang))}</button>`
                  : esc(text(it.a, lang))}</dd></div>`;
            }).join("")}
          </dl>
          ${(s.pitfalls || []).length ? `<div class="pl-pitfalls"><div class="lib-label">${t("易错点", "Common traps")}</div><ul>${s.pitfalls.map((p) => `<li>${esc(text(p, lang))}</li>`).join("")}</ul></div>` : ""}
          ${s.source ? `<p class="pl-sub">${t("来源：", "Source: ")}${esc(text(s.source, lang))}</p>` : ""}
        </article>`).join("") : `<div class="lib-empty"><p>${t("还没有速查卡。", "No cheat sheets yet.")}</p></div>`}
      <p class="pl-sub">${t("内容是课本和 College Board 课程说明里的标准公式和常见错误，个别卡片标了其他来源。发现错误请在意见页反馈。", "Standard formulas and common mistakes from textbooks and the College Board course descriptions; some sheets note another source. Spot an error? Tell us on the feedback page.")}</p>`;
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
    if (!["roadmap", "library", "sheets"].includes(view)) view = "library";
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
      if (view === "library") url.searchParams.delete("view"); else url.searchParams.set("view", view);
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
    state.mine = P.load(MINE_KEY, []);
    if (!Array.isArray(state.mine)) state.mine = [];
    state.indexOpen = false;
    document.documentElement.classList.remove("pl-index-open");
    state.teacherOnly = false;
    state.cnOnly = false;
    state.sheetCourse = "all";
    state.masked = false;
    state.revealed = new Set();

    document.getElementById("study-view-tabs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-view]");
      if (b) setView(b.dataset.view);
    });

    const roadmap = document.getElementById("study-roadmap");
    roadmap.addEventListener("click", (e) => {
      const upload = e.target.closest("[data-open-upload]");
      if (upload && window.OpenPHStudyLib && window.OpenPHStudyLib.open(upload.dataset.openUpload)) { e.preventDefault(); return; }
      const chip = e.target.closest("[data-rm-course]");
      const star = e.target.closest("[data-star]");
      const sheetBtn = e.target.closest("[data-open-sheet]");
      if (e.target.closest("[data-index-toggle]")) {
        setIndexOpen(!state.indexOpen);
      } else if (e.target.closest("[data-index-close]") || e.target.matches(".pl-index")) {
        setIndexOpen(false);
      } else if (star) {
        const id = star.dataset.star;
        state.mine = state.mine.includes(id) ? state.mine.filter((x) => x !== id) : [...state.mine, id];
        P.save(MINE_KEY, state.mine);
        // Re-render only the list, keeping the search text and the scroll position
        const body = roadmap.querySelector("[data-index-body]");
        const search = roadmap.querySelector("[data-index-search]");
        const top = body.scrollTop;
        body.innerHTML = indexBodyHTML(P.courses(), P.course(state.course), window.OpenPH.t, window.OpenPH.state.lang);
        filterIndex(search.value);
        body.scrollTop = top;
        const again = body.querySelector(`[data-star="${CSS.escape(id)}"]`);
        if (again) again.focus();
      } else if (chip) {
        state.course = chip.dataset.rmCourse;
        state.indexOpen = false;
        document.documentElement.classList.remove("pl-index-open");
        P.save(COURSE_KEY, state.course);
        window.OpenPH.track("study:course." + state.course);
        renderRoadmap();
        const btn = roadmap.querySelector("[data-index-toggle]");
        if (btn) btn.focus();
      } else if (sheetBtn) {
        const sheet = (P.study().cheatSheets || []).find((x) => x.id === sheetBtn.dataset.openSheet);
        state.sheetCourse = sheet ? sheet.course : "all";
        renderSheets();
        setView("sheets");
        const target = document.getElementById(`sheet-${sheetBtn.dataset.openSheet}`);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    roadmap.addEventListener("input", (e) => {
      if (e.target.matches("[data-index-search]")) filterIndex(e.target.value);
    });
    roadmap.addEventListener("keydown", (e) => {
      if (!state.indexOpen) return;
      if (e.key === "Escape") { e.stopPropagation(); setIndexOpen(false); }
      // Enter in the search box picks the first course left in the list
      if (e.key === "Enter" && e.target.matches("[data-index-search]")) {
        const first = [...roadmap.querySelectorAll(".pl-index-group:not([hidden]) .pl-index-row:not([hidden]) [data-rm-course]")][0];
        if (first) { e.preventDefault(); first.click(); }
      }
    });
    // Clicking anywhere outside the index closes it
    if (!document.documentElement.dataset.plIndexBound) {
      document.documentElement.dataset.plIndexBound = "1";
      document.addEventListener("pointerdown", (e) => {
        if (!state.indexOpen) return;
        const picker = document.querySelector(".pl-picker");
        if (picker && !picker.contains(e.target)) setIndexOpen(false, { focus: false });
      });
      // Leaving the page with the back button while the index is open must not leave the page scroll-locked
      window.addEventListener("popstate", () => {
        state.indexOpen = false;
        document.documentElement.classList.remove("pl-index-open");
      });
    }
    roadmap.addEventListener("change", (e) => {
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
      else if (e.target.closest("[data-cover]")) { state.revealed.delete(e.target.closest("[data-cover]").dataset.cover); renderSheets(); }
      else if (e.target.closest("[data-sheet-cover]")) { state.revealed = new Set(); renderSheets(); }
      else if (e.target.closest("[data-sheet-print]")) { setView("sheets"); window.print(); }
    });
    sheetsEl.addEventListener("change", (e) => {
      if (e.target.matches("[data-sheet-mask]")) {
        state.masked = e.target.checked;
        state.revealed = new Set();
        renderSheets();
      }
    });

    // Deep links from search: ?course=<id> opens that roadmap, ?sheet=<id> jumps to a cheat sheet
    const params = new URLSearchParams(window.location.search);
    const wantCourse = params.get("course");
    if (wantCourse && P.course(wantCourse)) { state.course = wantCourse; P.save(COURSE_KEY, wantCourse); }
    const wantSheet = (P.study().cheatSheets || []).find((x) => x.id === params.get("sheet"));
    if (wantSheet) state.sheetCourse = wantSheet.course;
    renderPlan();
    setView(wantSheet ? "sheets" : params.get("view") || (wantCourse ? "roadmap" : "library"));
    if (wantSheet) {
      // Look the sheet up when jumping, not now: the plan re-renders during start-up, which
      // replaces this node (only noticeable once a course has several sheets).
      const jump = () => {
        const target = document.getElementById(`sheet-${wantSheet.id}`);
        if (target) target.scrollIntoView({ block: "start" });
      };
      if (document.readyState === "complete") setTimeout(jump, 0);
      else window.addEventListener("load", () => setTimeout(jump, 0), { once: true });
    }
  }

  window.OpenPHStudyPlan = { initPlan, renderPlan, isTeacherOnly: () => state.teacherOnly };
})();
