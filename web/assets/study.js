/* ==========================================================================
   OpenPH v2 — Study Hub Controller
   Filtering · Centered reader window · Backend (approved) + static resources
   ========================================================================== */

(function () {
  "use strict";

  let currFilter = "all";
  let subjFilter = "all";
  let typeFilter = "all";
  let savedOnly = false;
  let query = "";
  let activeDrawerId = null;
  let pendingOpenId = null;

  let teacherListenerBound = false;

  function teacherOnly() {
    return Boolean(window.OpenPHStudyPlan && window.OpenPHStudyPlan.isTeacherOnly());
  }

  // Approved resources from the backend, normalised to the same shape as data.js entries.
  let backendRes = [];
  const htmlCache = new Map();

  // PH runs AP only; anything filed under another curriculum shows up as "General"
  const CURRICULA = ["AP", "general"];
  const CURR_DOT = { AP: "var(--bk-coral)", general: "var(--bk-gray)" };
  const KIND_LABEL = {
    pdf: { zh: "PDF", en: "PDF" },
    image: { zh: "图片", en: "Image" },
    link: { zh: "链接", en: "Link" },
    html: { zh: "交互 HTML", en: "Interactive HTML" },
    markdown: { zh: "Markdown", en: "Markdown" }
  };

  const esc = (v) => window.OpenPH.esc(v);

  function currLabel(c) {
    return c === "general" ? window.OpenPH.t("通用", "General") : c;
  }

  function safeUrl(u) {
    return /^https?:\/\//i.test(u || "") ? u : "#";
  }

  /* ---------- Backend data ---------- */
  function normalize(rec) {
    const author = (rec.expand && rec.expand.author) || null;
    let tags = rec.tags;
    if (typeof tags === "string") { try { tags = JSON.parse(tags); } catch { tags = []; } }
    if (!Array.isArray(tags)) tags = [];
    const kind = KIND_LABEL[rec.kind] ? rec.kind : "pdf";
    const curriculum = rec.curriculum === "AP" ? "AP" : "general";
    const subject = rec.subject || "";
    const uploader = author ? (author.name || t0("匿名读者", "Anonymous reader")) : t0("匿名读者", "Anonymous reader");
    const copy = { title: rec.title || "", note: rec.summary || "", curator: uploader };
    return {
      backend: true,
      rec,
      id: rec.id,
      kind,
      curriculum,
      subject,
      glyph: subject.slice(0, 2) || KIND_LABEL[kind].zh.slice(0, 2),
      sourceType: kind === "link" ? "external" : "internal",
      sourceLabel: KIND_LABEL[kind],
      url: rec.url || "",
      updated: String(rec.created || "").slice(0, 10),
      tags,
      authorId: author ? author.id : rec.author,
      uploader,
      zh: copy,
      en: copy
    };
  }

  function t0(zh, en) {
    return window.OpenPH.t(zh, en);
  }

  // For the course roadmap: approved uploads tagged to a course unit, and a way to open one.
  window.OpenPHStudyLib = {
    unitUploads(courseId, unit) {
      const tag = window.OpenPH.makeUnitTag(courseId, unit);
      return backendRes.filter((r) => (r.tags || []).includes(tag));
    },
    open: (id) => openDrawer(id)
  };

  function loadBackend() {
    if (!window.OpenPHApi) return Promise.resolve(false);
    return window.OpenPHApi.listApproved()
      .then((items) => { backendRes = items.map(normalize); if (window.OpenPHStudyPlan) window.OpenPHStudyPlan.renderPlan(); return true; })
      .catch(() => false); // offline / server down: keep whatever we have, static data still shows
  }

  function allResources() {
    return [...backendRes, ...window.OpenPH.getAllResources()];
  }

  /* ---------- Filtering ---------- */
  function matchesQuery(r) {
    if (!query.trim()) return true;
    const hay = `${r.curriculum} ${currLabel(r.curriculum)} ${r.subject} ${r.zh.title} ${r.zh.note} ${r.en.title} ${r.en.note} ${(r.tags || []).map(window.OpenPH.tagLabel).join(" ")} ${r.backend ? r.uploader : ""}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  }

  function getFiltered() {
    const bookmarks = window.OpenPH.state.bookmarks;
    return allResources().filter((r) => {
      if (currFilter !== "all" && r.curriculum !== currFilter) return false;
      if (subjFilter !== "all" && r.subject !== subjFilter) return false;
      if (typeFilter === "internal" && r.sourceType !== "internal") return false;
      if (typeFilter === "external" && r.sourceType !== "external") return false;
      if (savedOnly && !bookmarks.includes(r.id)) return false;
      if (teacherOnly() && !r.teacherTag) return false;
      return matchesQuery(r);
    });
  }

  function renderSubjects() {
    const wrap = document.getElementById("study-subj-chips");
    if (!wrap) return;
    const t = window.OpenPH.t;
    const pool = allResources().filter((r) => currFilter === "all" || r.curriculum === currFilter);
    const counts = {};
    pool.forEach((r) => { if (r.subject) counts[r.subject] = (counts[r.subject] || 0) + 1; });
    const subjects = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
    if (subjFilter !== "all" && !counts[subjFilter]) subjFilter = "all";
    wrap.innerHTML = [
      `<button type="button" class="chip ${subjFilter === "all" ? "active" : ""}" data-subj="all">${t("全部", "All")}<span class="tab-count">${pool.length}</span></button>`,
      ...subjects.map((sj) => `<button type="button" class="chip ${subjFilter === sj ? "active" : ""}" data-subj="${esc(sj)}">${esc(sj)}<span class="tab-count">${counts[sj]}</span></button>`)
    ].join("");    if (window.OpenPH.watchScrollFade) window.OpenPH.watchScrollFade(wrap);
  }

  function cardHTML(r) {
    const lang = window.OpenPH.state.lang;
    const t = window.OpenPH.t;
    const copy = r[lang];
    const saved = window.OpenPH.state.bookmarks.includes(r.id);
    let label;
    if (r.backend) {
      label = `${esc(r.sourceLabel[lang])} · <a href="me.html?u=${encodeURIComponent(r.authorId || "")}">${esc(r.uploader)}</a>`;
    } else {
      label = esc((r.sourceLabel && r.sourceLabel[lang]) || "");
    }
    let primaryAction;
    if (r.sourceType === "internal") {
      primaryAction = `<button type="button" class="btn btn-primary btn-xs" data-read-res="${esc(r.id)}">${t("站内阅读", "Read guide")}</button>`;
    } else {
      primaryAction = `<a class="btn btn-secondary btn-xs" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer" data-track="res:open"${r.backend ? ` data-view-res="${esc(r.id)}"` : ""}>${t("前往外链 ↗", "Open link ↗")}</a>`;
    }
    return `
      <article class="study-card">
        <div class="study-card-top">
          ${window.OpenPH.subjectCover(r.subject, "study-cover")}
          <h3 class="study-card-title">${esc(copy.title)}</h3>
        </div>
        ${r.teacherTag ? `<span class="tag pl-teacher">${r.teacherTag.type === "preclass" ? t("老师指定 · 课前必看", "Teacher: watch before class") : t("老师推荐", "Teacher pick")}${r.teacherTag.teacher ? ` · ${window.OpenPHPlanner.esc(r.teacherTag.teacher)}` : ""}</span>` : ""}
        <p class="study-card-note">${esc(copy.note)}</p>
        <div class="study-card-foot">
          <div class="study-card-meta">
            <span class="lib-label"><span class="book-dot" style="--dot:${CURR_DOT[r.curriculum] || "var(--bk-gray)"}"></span>${esc(currLabel(r.curriculum))}${r.subject ? " · " + esc(r.subject) : ""}</span>
            <i>${label}</i>
          </div>
          <div class="res-actions">
            <button type="button" class="bm-btn ${saved ? "saved" : ""}" data-bm="${esc(r.id)}" aria-label="${t("收藏资料", "Bookmark resource")}" aria-pressed="${saved}" title="${saved ? t("取消收藏", "Remove bookmark") : t("收藏", "Bookmark")}">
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
          <p>${savedOnly ? t("收藏里还没有符合条件的资料。", "No bookmarks match these filters.") : teacherOnly() ? t("还没有老师推荐的资料。老师可以通过投稿表单推荐。", "No teacher picks yet. Teachers can recommend through the submission form.") : t("这一格书架暂时是空的，换个学科试试。", "Nothing on this shelf yet — try another subject.")}</p>
          <button type="button" class="btn btn-ghost btn-sm" data-clear-filters>${t("清空筛选", "Clear filters")}</button>
        </div>`;
    } else if (currFilter === "all" && filtered.some((r) => r.curriculum !== "AP")) {
      // Group headings only help when something is filed outside AP
      listEl.innerHTML = CURRICULA.map((c) => {
        const items = filtered.filter((r) => r.curriculum === c);
        if (!items.length) return "";
        return `
          <section class="study-group">
            <div class="study-group-head"><span class="lib-label">${esc(currLabel(c))}</span><span class="study-group-count">${items.length}</span></div>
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
    listEl.querySelectorAll("[data-view-res]").forEach((a) => {
      a.addEventListener("click", () => { if (window.OpenPHApi) window.OpenPHApi.addView(a.dataset.viewRes); });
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
    const saved = allResources().filter((r) => bookmarks.includes(r.id));
    document.getElementById("study-saved-count").textContent = saved.length ? String(saved.length) : "";
    listEl.innerHTML = saved.length
      ? saved.map((r) => `
          <li>
            <button type="button" class="saved-item" data-open-saved="${esc(r.id)}">
              ${window.OpenPH.subjectCover(r.subject, "saved-cover")}
              <span class="saved-title">${esc(r[lang].title)}</span>
            </button>
          </li>`).join("")
      : `<li class="saved-empty">${t("点资料卡片上的书签，就会收在这里。", "Tap the bookmark on any resource and it lands here.")}</li>`;
    listEl.querySelectorAll("[data-open-saved]").forEach((btn) => {
      btn.addEventListener("click", () => { setShelfOpen(false, false); openDrawer(btn.dataset.openSaved); });
    });
    const toggle = document.getElementById("study-saved-only");
    if (toggle) toggle.checked = savedOnly;
  }

  /* ---------- Bookmarks popover (header button) ---------- */
  function setShelfOpen(open, focusBack = true) {
    const btn = document.getElementById("shelf-toggle");
    const panel = document.getElementById("study-shelf");
    if (!btn || !panel) return;
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (!open && focusBack) btn.focus();
  }

  function bindShelf() {
    const btn = document.getElementById("shelf-toggle");
    const panel = document.getElementById("study-shelf");
    if (!btn || !panel) return;
    btn.addEventListener("click", () => setShelfOpen(panel.hidden));
    panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); setShelfOpen(false); } });
    btn.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) setShelfOpen(false); });
    if (!document.documentElement.dataset.shelfBound) {
      document.documentElement.dataset.shelfBound = "1";
      document.addEventListener("pointerdown", (e) => {
        const box = document.querySelector(".shelf-pop");
        const p = document.getElementById("study-shelf");
        if (box && p && !p.hidden && !box.contains(e.target)) setShelfOpen(false, false);
      });
    }
  }

  function renderAll() {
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
    document.querySelectorAll("#study-type-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.rtype === "all"));
    renderAll();
    syncSegs();
  }

  function syncSegs() {
    if (!window.OpenPH.syncSegmented) return;
    document.querySelectorAll("#study-type-tabs").forEach((seg) => window.OpenPH.syncSegmented(seg, false));
  }

  /* ---------- Reader window (centered, near full-screen) ---------- */
  // HTML and Markdown files are fetched as text (cached per resource)
  function loadHtmlText(res) {
    if (htmlCache.has(res.id)) return Promise.resolve(htmlCache.get(res.id));
    return fetch(window.OpenPHApi.fileUrl(res.rec))
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then((text) => { htmlCache.set(res.id, text); return text; });
  }

  function staticDocHTML(res) {
    const t = window.OpenPH.t;
    const copy = res[window.OpenPH.state.lang];
    const outlineHtml = (copy.outline || []).map((line) => `<li>${esc(line)}</li>`).join("");
    return `
      <p class="viewer-lead">${esc(copy.note)}</p>
      <h3>${t("核心章节与考前重点", "Key Exam Highlights")}</h3>
      <ul>${outlineHtml}</ul>
      ${copy.formula ? `<h3>${t("核心公式", "Formulas")}</h3><div class="formula-card">${esc(copy.formula)}</div>` : ""}`;
  }

  function viewerActions(res) {
    const t = window.OpenPH.t;
    const saved = window.OpenPH.state.bookmarks.includes(res.id);
    const actions = [];
    // Moderators can take any uploaded item off the shelf (status → removed). The server checks the role.
    if (res.backend && window.OpenPHApi && window.OpenPHApi.isModerator()) {
      actions.push({ label: t("下架", "Take down"), cls: "btn btn-sm btn-reject-sm", onClick: () => takeDown(res) });
    }
    actions.push({
      label: saved ? t("已收藏 ✓", "Bookmarked ✓") : t("收藏", "Bookmark"),
      cls: `btn btn-sm ${saved ? "btn-secondary" : "btn-primary"}`,
      onClick: () => {
        window.OpenPH.toggleBookmark(res.id);
        window.OpenPHViewer.setActions(viewerActions(res));
      }
    });
    return actions;
  }

  function takeDown(res) {
    const O = window.OpenPH;
    const api = window.OpenPHApi;
    const title = res[O.state.lang].title;
    if (!window.confirm(O.t(`下架「${title}」？\n下架后所有人都看不到它。下架后几秒内可以撤销。`, `Take down "${title}"?\nNo one will see it any more. You can undo for a few seconds.`))) return;
    api.reviewMaterial(res.id, "removed")
      .then(() => {
        backendRes = backendRes.filter((r) => r.id !== res.id);
        if (activeDrawerId === res.id) window.OpenPHViewer.close();
        renderAll();
        O.showToast(O.t("已下架", "Taken down"), {
          action: { label: O.t("撤销", "Undo"), onClick: () => {
            api.reviewMaterial(res.id, "approved")
              .then(() => loadBackend())
              .then(() => { renderAll(); O.showToast(O.t("已恢复上架", "Back on the shelf")); })
              .catch((err) => O.showToast(api.friendlyError(err)));
          } }
        });
      })
      .catch((err) => O.showToast(api.friendlyError(err)));
  }

  // returns true when the resource exists
  function openDrawer(resId, opts) {
    const res = allResources().find((r) => r.id === resId);
    if (!res) return false;
    const rerender = !!(opts && opts.rerender);
    if (res.sourceType === "external" && !res.backend) {
      window.open(res.url, "_blank", "noopener,noreferrer");
      return true;
    }
    if (!window.OpenPHViewer) return false;
    // Language / bookmark refresh: only the bar changes, the open file keeps running
    if (rerender && activeDrawerId === resId && window.OpenPHViewer.isOpen()) {
      window.OpenPHViewer.setActions(viewerActions(res));
      return true;
    }
    activeDrawerId = resId;
    const lang = window.OpenPH.state.lang;
    const copy = res[lang];
    const meta = res.backend
      ? `<a href="me.html?u=${encodeURIComponent(res.authorId || "")}">${esc(res.uploader)}</a><span>${esc(res.updated)}</span>`
      : `<span>${esc(copy.curator)}</span><span>${esc(res.updated)}</span>`;
    const base = {
      title: copy.title,
      tags: [currLabel(res.curriculum), res.subject, res.sourceLabel[lang]].concat(res.backend ? (res.tags || []).map(window.OpenPH.tagLabel) : []),
      meta,
      actions: viewerActions(res),
      onClose: () => { if (activeDrawerId === resId) activeDrawerId = null; }
    };

    if (res.backend) {
      const fileUrl = window.OpenPHApi ? window.OpenPHApi.fileUrl(res.rec) : "";
      if (res.kind === "pdf" || res.kind === "image") Object.assign(base, { kind: res.kind, src: fileUrl, newTab: fileUrl });
      else if (res.kind === "link") Object.assign(base, { kind: "link", url: res.url, newTab: safeUrl(res.url) });
      else if (res.kind === "html") Object.assign(base, { kind: "html", loadHtml: () => loadHtmlText(res) });
      else if (res.kind === "markdown") Object.assign(base, { kind: "markdown", loadText: () => loadHtmlText(res) });
      if (res.zh.note) base.meta += `<span class="viewer-note" title="${esc(res.zh.note)}">${esc(res.zh.note)}</span>`;
      if (!rerender && window.OpenPHApi) window.OpenPHApi.addView(res.id);
    } else {
      Object.assign(base, { kind: "doc", docHTML: staticDocHTML(res) });
    }

    window.OpenPHViewer.open(base);
    return true;
  }

  function tryOpenPending() {
    if (!pendingOpenId) return;
    if (openDrawer(pendingOpenId)) pendingOpenId = null;
  }

  /* ---------- Init ---------- */
  function initStudy() {
    if (!document.getElementById("study-list")) return;
    currFilter = "all";
    subjFilter = "all";
    typeFilter = "all";
    savedOnly = false;
    query = "";
    activeDrawerId = null;
    pendingOpenId = new URLSearchParams(window.location.search).get("open");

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

    bindShelf();

    document.getElementById("study-saved-only").addEventListener("change", (e) => {
      savedOnly = e.target.checked;
      renderList();
    });

    document.getElementById("study-search-input").addEventListener("input", (e) => {
      query = e.target.value;
      renderList();
    });

    // Uploading needs the account backend. Until OPENPH_CONFIG.authEnabled is on,
    // send people to the external form instead, or hide the button if there is none.
    const submitBtn = document.getElementById("btn-submit-resource");
    const subCfg = window.OPENPH_CONFIG || {};
    if (submitBtn && !subCfg.authEnabled) {
      if (subCfg.submitResourceUrl) {
        submitBtn.href = subCfg.submitResourceUrl;
        submitBtn.target = "_blank";
        submitBtn.rel = "noopener";
      } else {
        submitBtn.hidden = true;
        const closed = document.getElementById("res-closed-note");
        if (closed) closed.hidden = false;
      }
    }

    if (window.OpenPHStudyPlan) window.OpenPHStudyPlan.initPlan();
    if (!teacherListenerBound) {
      teacherListenerBound = true;
      document.addEventListener("openph:teacher-filter", () => { if (document.getElementById("study-list")) renderList(); });
    }

    window.OpenPH.setActiveRender(() => {
      if (window.OpenPHStudyPlan) window.OpenPHStudyPlan.renderPlan();
      renderAll();
      if (activeDrawerId && window.OpenPHViewer && window.OpenPHViewer.isOpen()) openDrawer(activeDrawerId, { rerender: true });
    });

    renderAll();
    tryOpenPending();

    loadBackend().then((ok) => {
      if (!ok || !document.getElementById("study-list")) return;
      renderAll();
      syncSegs();
      tryOpenPending();
    });
  }

  window.OpenPH.registerPage("study", initStudy);
})();
