/* ==========================================================================
   OpenPH v2 — Study Hub Controller
   Filtering · Slide-Over Reader Drawer · Login-Gated Submission
   ========================================================================== */

(function () {
  "use strict";

  let currFilter = "all";
  let subjFilter = "all";
  let typeFilter = "all";
  let savedOnly = false;
  let query = "";
  let activeDrawerId = null;
  let teacherListenerBound = false;

  function teacherOnly() {
    return Boolean(window.OpenPHStudyPlan && window.OpenPHStudyPlan.isTeacherOnly());
  }

  const CURRICULA = ["IB", "AP", "A-Level"];
  const CURR_DOT = { IB: "var(--bk-teal)", AP: "var(--bk-coral)", "A-Level": "var(--bk-blue)" };

  function matchesQuery(r) {
    if (!query.trim()) return true;
    const hay = `${r.curriculum} ${r.subject} ${r.zh.title} ${r.zh.note} ${r.en.title} ${r.en.note}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  }

  function getFiltered() {
    const bookmarks = window.OpenPH.state.bookmarks;
    return window.OpenPH.getAllResources().filter((r) => {
      if (currFilter !== "all" && r.curriculum !== currFilter) return false;
      if (subjFilter !== "all" && r.subject !== subjFilter) return false;
      if (typeFilter === "internal" && r.sourceType !== "internal") return false;
      if (typeFilter === "external" && r.sourceType !== "external") return false;
      if (savedOnly && !bookmarks.includes(r.id)) return false;
      if (teacherOnly() && !r.teacherTag) return false;
      return matchesQuery(r);
    });
  }

  function renderCurrCounts() {
    const all = window.OpenPH.getAllResources();
    document.querySelectorAll("[data-curr-count]").forEach((el) => {
      const c = el.dataset.currCount;
      el.textContent = c === "all" ? all.length : all.filter((r) => r.curriculum === c).length;
    });
  }

  function renderSubjects() {
    const wrap = document.getElementById("study-subj-chips");
    if (!wrap) return;
    const t = window.OpenPH.t;
    const pool = window.OpenPH.getAllResources().filter((r) => currFilter === "all" || r.curriculum === currFilter);
    const counts = {};
    pool.forEach((r) => { counts[r.subject] = (counts[r.subject] || 0) + 1; });
    const subjects = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
    if (subjFilter !== "all" && !counts[subjFilter]) subjFilter = "all";
    wrap.innerHTML = [
      `<button type="button" class="chip ${subjFilter === "all" ? "active" : ""}" data-subj="all">${t("全部", "All")}<span class="tab-count">${pool.length}</span></button>`,
      ...subjects.map((sj) => `<button type="button" class="chip ${subjFilter === sj ? "active" : ""}" data-subj="${sj}">${sj}<span class="tab-count">${counts[sj]}</span></button>`)
    ].join("");
  }

  function cardHTML(r) {
    const lang = window.OpenPH.state.lang;
    const t = window.OpenPH.t;
    const copy = r[lang];
    const saved = window.OpenPH.state.bookmarks.includes(r.id);
    const label = (r.sourceLabel && r.sourceLabel[lang]) || "";
    const primaryAction = r.sourceType === "internal"
      ? `<button type="button" class="btn btn-primary btn-xs" data-read-res="${r.id}">${t("站内阅读", "Read guide")}</button>`
      : `<a class="btn btn-secondary btn-xs" href="${r.url}" target="_blank" rel="noopener noreferrer">${t("前往外链 ↗", "Open link ↗")}</a>`;
    return `
      <article class="study-card">
        <div class="study-card-top">
          <span class="mini-cover study-cover" style="${window.OpenPH.coverStyle(r.id)}" aria-hidden="true">${r.glyph}</span>
          <h3 class="study-card-title">${copy.title}</h3>
        </div>
        ${r.teacherTag ? `<span class="tag pl-teacher">${r.teacherTag.type === "preclass" ? t("老师指定 · 课前必看", "Teacher: watch before class") : t("老师推荐", "Teacher pick")}${r.teacherTag.teacher ? ` · ${window.OpenPHPlanner.esc(r.teacherTag.teacher)}` : ""}</span>` : ""}
        <p class="study-card-note">${copy.note}</p>
        <div class="study-card-foot">
          <div class="study-card-meta">
            <span class="lib-label"><span class="book-dot" style="--dot:${CURR_DOT[r.curriculum] || "var(--bk-gray)"}"></span>${r.curriculum} · ${r.subject}</span>
            <i>${label}</i>
          </div>
          <div class="res-actions">
            <button type="button" class="bm-btn ${saved ? "saved" : ""}" data-bm="${r.id}" aria-label="${t("收藏资料", "Bookmark resource")}" aria-pressed="${saved}" title="${saved ? t("取消收藏", "Remove bookmark") : t("收藏", "Bookmark")}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="${saved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            </button>
            ${primaryAction}
          </div>
        </div>
      </article>`;
  }

  function renderList() {
    const listEl = document.getElementById("study-list");
    if (!listEl) return;
    const t = window.OpenPH.t;
    const filtered = getFiltered();

    const countEl = document.getElementById("study-result-count");
    if (countEl) countEl.textContent = t(`共 ${filtered.length} 份资料`, `${filtered.length} resource${filtered.length === 1 ? "" : "s"}`);

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="lib-empty">
          <p>${savedOnly ? t("收藏里还没有符合条件的资料。", "No bookmarks match these filters.") : teacherOnly() ? t("还没有老师推荐的资料。老师可以通过投稿表单推荐。", "No teacher picks yet. Teachers can recommend through the submission form.") : t("这一格书架暂时是空的，换个体系或学科试试。", "Nothing on this shelf yet — try another curriculum or subject.")}</p>
          <button type="button" class="btn btn-ghost btn-sm" data-clear-filters>${t("清空筛选", "Clear filters")}</button>
        </div>`;
    } else if (currFilter === "all") {
      listEl.innerHTML = CURRICULA.map((c) => {
        const items = filtered.filter((r) => r.curriculum === c);
        if (!items.length) return "";
        return `
          <section class="study-group">
            <div class="study-group-head"><span class="lib-label">${c}</span><span class="study-group-count">${items.length}</span></div>
            <div class="study-cards">${items.map(cardHTML).join("")}</div>
          </section>`;
      }).join("");
    } else {
      listEl.innerHTML = `<div class="study-cards">${filtered.map(cardHTML).join("")}</div>`;
    }

    listEl.querySelectorAll("[data-bm]").forEach((btn) => {
      btn.addEventListener("click", () => window.OpenPH.toggleBookmark(btn.dataset.bm));
    });
    listEl.querySelectorAll("[data-read-res]").forEach((btn) => {
      btn.addEventListener("click", () => openDrawer(btn.dataset.readRes));
    });
    const clearBtn = listEl.querySelector("[data-clear-filters]");
    if (clearBtn) clearBtn.addEventListener("click", clearFilters);
  }

  function renderSaved() {
    const listEl = document.getElementById("study-saved-list");
    if (!listEl) return;
    const lang = window.OpenPH.state.lang;
    const t = window.OpenPH.t;
    const bookmarks = window.OpenPH.state.bookmarks;
    const saved = window.OpenPH.getAllResources().filter((r) => bookmarks.includes(r.id));
    document.getElementById("study-saved-count").textContent = saved.length ? `(${saved.length})` : "";
    listEl.innerHTML = saved.length
      ? saved.map((r) => `
          <li>
            <button type="button" class="saved-item" data-open-saved="${r.id}">
              <span class="mini-cover saved-cover" style="${window.OpenPH.coverStyle(r.id)}" aria-hidden="true">${r.glyph}</span>
              <span class="saved-title">${r[lang].title}</span>
            </button>
          </li>`).join("")
      : `<li class="saved-empty">${t("点资料卡片上的书签，就会收在这里。", "Tap the bookmark on any resource and it lands here.")}</li>`;
    listEl.querySelectorAll("[data-open-saved]").forEach((btn) => {
      btn.addEventListener("click", () => openDrawer(btn.dataset.openSaved));
    });
    const toggle = document.getElementById("study-saved-only");
    if (toggle) toggle.checked = savedOnly;
  }

  function renderAll() {
    renderCurrCounts();
    renderSubjects();
    renderList();
    renderSaved();
  }

  function clearFilters() {
    currFilter = "all"; subjFilter = "all"; typeFilter = "all"; savedOnly = false; query = "";
    const teacherBox = document.getElementById("study-teacher-only");
    if (teacherBox && teacherBox.checked) { teacherBox.checked = false; teacherBox.dispatchEvent(new Event("change")); }
    const input = document.getElementById("study-search-input");
    if (input) input.value = "";
    document.querySelectorAll("#study-curr-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.curr === "all"));
    document.querySelectorAll("#study-type-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.rtype === "all"));
    renderAll();
    syncSegs();
  }

  function syncSegs() {
    if (!window.OpenPH.syncSegmented) return;
    document.querySelectorAll("#study-curr-tabs, #study-type-tabs").forEach((seg) => window.OpenPH.syncSegmented(seg, false));
  }

  function openDrawer(resId) {
    const res = window.OpenPH.getAllResources().find((r) => r.id === resId);
    if (!res) return;
    if (res.sourceType === "external") {
      window.open(res.url, "_blank", "noopener,noreferrer");
      return;
    }
    activeDrawerId = resId;
    const lang = window.OpenPH.state.lang;
    const t = window.OpenPH.t;
    const copy = res[lang];
    const saved = window.OpenPH.state.bookmarks.includes(res.id);

    document.getElementById("drawer-tags").innerHTML = `
      <span class="tag tag-brand">${res.curriculum}</span>
      <span class="tag tag-neutral">${res.subject}</span>
      <span class="tag tag-neutral">${res.sourceLabel[lang]}</span>
    `;
    document.getElementById("drawer-title").textContent = copy.title;
    document.getElementById("drawer-curator").textContent = `${copy.curator} · ${res.updated}`;

    const outlineHtml = (copy.outline || []).map((line) => `<li>${line}</li>`).join("");
    document.getElementById("drawer-body").innerHTML = `
      <p>${copy.note}</p>
      <h3>${t("核心章节与考前重点", "Key Exam Highlights")}</h3>
      <ul>${outlineHtml}</ul>
      ${copy.formula ? `
        <h3>${t("核心公式", "Formulas")}</h3>
        <div class="formula-card">${copy.formula}</div>
      ` : ""}
    `;

    const bmBtn = document.getElementById("drawer-bookmark-btn");
    bmBtn.textContent = saved ? t("已收藏 ✓", "Bookmarked ✓") : t("收藏此讲义", "Bookmark guide");
    bmBtn.onclick = () => {
      window.OpenPH.toggleBookmark(res.id);
      openDrawer(res.id);
    };

    const drawer = document.getElementById("study-drawer");
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
  }

  function openSubmitResModal() {
    const cfg = window.OPENPH_CONFIG || {};
    if (!cfg.authEnabled) {
      // No real accounts yet: send people to the external form instead of a local-only mock.
      if (cfg.submitResourceUrl) window.open(cfg.submitResourceUrl, "_blank", "noopener");
      return;
    }
    if (!window.OpenPH.state.user) {
      window.OpenPH.showToast(window.OpenPH.t("推荐或投稿资料需先验证 PH 学校邮箱", "Please sign in with your PH school email to submit a resource."));
      window.OpenPH.openAuthModal(openSubmitResModal);
      return;
    }
    const modal = document.getElementById("submit-res-modal");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.getElementById("res-title-in").focus();
  }

  function initStudy() {
    if (!document.getElementById("study-list")) return;
    currFilter = "all";
    subjFilter = "all";
    typeFilter = "all";
    savedOnly = false;
    query = "";
    activeDrawerId = null;

    document.getElementById("study-curr-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      currFilter = btn.dataset.curr;
      subjFilter = "all";
      document.querySelectorAll("#study-curr-tabs button").forEach((b) => b.classList.toggle("active", b === btn));
      renderSubjects();
      renderList();
    });

    document.getElementById("study-subj-chips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-subj]");
      if (!btn) return;
      subjFilter = btn.dataset.subj;
      renderSubjects();
      renderList();
    });

    document.getElementById("study-type-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      typeFilter = btn.dataset.rtype;
      document.querySelectorAll("#study-type-tabs button").forEach((b) => b.classList.toggle("active", b === btn));
      renderList();
    });

    document.getElementById("study-saved-only").addEventListener("change", (e) => {
      savedOnly = e.target.checked;
      renderList();
    });

    document.getElementById("study-search-input").addEventListener("input", (e) => {
      query = e.target.value;
      renderList();
    });

    const drawer = document.getElementById("study-drawer");
    document.getElementById("drawer-close").addEventListener("click", () => {
      drawer.classList.remove("open");
      drawer.setAttribute("aria-hidden", "true");
    });
    drawer.addEventListener("click", (e) => {
      if (e.target === drawer) {
        drawer.classList.remove("open");
        drawer.setAttribute("aria-hidden", "true");
      }
    });

    const submitBtn = document.getElementById("btn-submit-resource");
    const subCfg = window.OPENPH_CONFIG || {};
    if (!subCfg.authEnabled && !subCfg.submitResourceUrl) {
      submitBtn.hidden = true;
      const closed = document.getElementById("res-closed-note");
      if (closed) closed.hidden = false;
    }
    submitBtn.addEventListener("click", openSubmitResModal);

    const modal = document.getElementById("submit-res-modal");
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("[data-close-res]")) {
        window.OpenPH.closeModal("submit-res-modal");
      }
    });

    document.getElementById("submit-res-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const title = document.getElementById("res-title-in").value.trim();
      const curriculum = document.getElementById("res-curr-in").value;
      const subject = document.getElementById("res-subj-in").value;
      const url = document.getElementById("res-url-in").value.trim();
      const note = document.getElementById("res-note-in").value.trim();
      const u = window.OpenPH.state.user;
      if (!title || !url || !note) return;

      const host = (() => {
        try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "Link"; }
      })();

      window.OpenPH.saveCustomResource({
        id: "res-user-" + Date.now(),
        curriculum,
        subject,
        glyph: subject.slice(0, 2),
        tone: "green",
        sourceType: "external",
        sourceLabel: { zh: `外链 · ${host}`, en: `External · ${host}` },
        url,
        cnDirect: true,
        updated: "2026-12",
        bookmarks: 0,
        zh: { title, note, curator: `${u.name} (${u.grade})` },
        en: { title, note, curator: `${u.name} (${u.grade})` }
      });

      e.target.reset();
      window.OpenPH.closeModal("submit-res-modal");
      window.OpenPH.showToast(window.OpenPH.t("已提交", "Submitted"));
    });

    if (window.OpenPHStudyPlan) window.OpenPHStudyPlan.initPlan();
    if (!teacherListenerBound) {
      teacherListenerBound = true;
      document.addEventListener("openph:teacher-filter", () => { if (document.getElementById("study-list")) renderList(); });
    }

    window.OpenPH.setActiveRender(() => {
      if (window.OpenPHStudyPlan) window.OpenPHStudyPlan.renderPlan();
      renderAll();
      if (activeDrawerId && drawer.classList.contains("open")) openDrawer(activeDrawerId);
    });

    renderAll();

    const openId = new URLSearchParams(window.location.search).get("open");
    if (openId) openDrawer(openId);
  }

  window.OpenPH.registerPage("study", initStudy);
})();
