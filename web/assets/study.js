/* ==========================================================================
   OpenPH v2 — Study Hub Controller
   Filtering · Slide-Over Reader Drawer · Backend (approved) + static resources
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

  // Approved resources from the backend, normalised to the same shape as data.js entries.
  let backendRes = [];
  const htmlCache = new Map();

  const CURRICULA = ["IB", "AP", "A-Level", "general"];
  const CURR_DOT = { IB: "var(--bk-teal)", AP: "var(--bk-coral)", "A-Level": "var(--bk-blue)", general: "var(--bk-gray)" };
  const KIND_LABEL = {
    pdf: { zh: "PDF", en: "PDF" },
    image: { zh: "图片", en: "Image" },
    link: { zh: "链接", en: "Link" },
    html: { zh: "交互 HTML", en: "Interactive HTML" }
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
    const curriculum = rec.curriculum === "通用" ? "general" : (rec.curriculum || "general");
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

  function loadBackend() {
    if (!window.OpenPHApi) return Promise.resolve(false);
    return window.OpenPHApi.listApproved()
      .then((items) => { backendRes = items.map(normalize); return true; })
      .catch(() => false); // offline / server down: keep whatever we have, static data still shows
  }

  function allResources() {
    return [...backendRes, ...window.OpenPH.getAllResources()];
  }

  /* ---------- Filtering ---------- */
  function matchesQuery(r) {
    if (!query.trim()) return true;
    const hay = `${r.curriculum} ${currLabel(r.curriculum)} ${r.subject} ${r.zh.title} ${r.zh.note} ${r.en.title} ${r.en.note} ${(r.tags || []).join(" ")} ${r.backend ? r.uploader : ""}`.toLowerCase();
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
      return matchesQuery(r);
    });
  }

  function renderCurrCounts() {
    const all = allResources();
    document.querySelectorAll("[data-curr-count]").forEach((el) => {
      const c = el.dataset.currCount;
      el.textContent = c === "all" ? all.length : all.filter((r) => r.curriculum === c).length;
    });
    // The "General" tab only appears when something is filed under it
    const generalTab = document.getElementById("study-curr-general");
    if (generalTab) {
      const has = all.some((r) => r.curriculum === "general");
      generalTab.style.display = has ? "" : "none";
      if (!has && currFilter === "general") {
        currFilter = "all";
        document.querySelectorAll("#study-curr-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.curr === "all"));
      }
      if (window.OpenPH.syncSegmented) window.OpenPH.syncSegmented(document.getElementById("study-curr-tabs"), true);
    }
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
    ].join("");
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
      primaryAction = `<a class="btn btn-secondary btn-xs" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer"${r.backend ? ` data-view-res="${esc(r.id)}"` : ""}>${t("前往外链 ↗", "Open link ↗")}</a>`;
    }
    return `
      <article class="study-card">
        <div class="study-card-top">
          <span class="mini-cover study-cover" style="${window.OpenPH.coverStyle(r.id)}" aria-hidden="true">${esc(r.glyph)}</span>
          <h3 class="study-card-title">${esc(copy.title)}</h3>
        </div>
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
          <p>${savedOnly ? t("收藏里还没有符合条件的资料。", "No bookmarks match these filters.") : t("这一格书架暂时是空的，换个体系或学科试试。", "Nothing on this shelf yet — try another curriculum or subject.")}</p>
          <button type="button" class="btn btn-ghost btn-sm" data-clear-filters>${t("清空筛选", "Clear filters")}</button>
        </div>`;
    } else if (currFilter === "all") {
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
    document.getElementById("study-saved-count").textContent = saved.length ? `(${saved.length})` : "";
    listEl.innerHTML = saved.length
      ? saved.map((r) => `
          <li>
            <button type="button" class="saved-item" data-open-saved="${esc(r.id)}">
              <span class="mini-cover saved-cover" style="${window.OpenPH.coverStyle(r.id)}" aria-hidden="true">${esc(r.glyph)}</span>
              <span class="saved-title">${esc(r[lang].title)}</span>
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

  /* ---------- Reader drawer ---------- */
  function backendBodyHTML(res) {
    const t = window.OpenPH.t;
    const rec = res.rec;
    let html = res.zh.note ? `<p>${esc(res.zh.note)}</p>` : "";
    if (res.tags.length) {
      html += `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">${res.tags.map((tg) => `<span class="tag tag-neutral">${esc(tg)}</span>`).join("")}</div>`;
    }
    const fileUrl = window.OpenPHApi ? window.OpenPHApi.fileUrl(rec) : "";
    if (res.kind === "pdf") {
      html += `<p><a class="btn btn-primary btn-sm" href="${esc(fileUrl)}" target="_blank" rel="noopener noreferrer">${t("打开 PDF", "Open PDF")}</a></p>
        <iframe title="PDF" src="${esc(fileUrl)}" style="width:100%;height:70vh;border:1px solid var(--rule);border-radius:8px;background:#fff"></iframe>`;
    } else if (res.kind === "image") {
      html += `<img src="${esc(fileUrl)}" alt="${esc(res.zh.title)}" style="max-width:100%;height:auto;border:1px solid var(--rule);border-radius:8px">`;
    } else if (res.kind === "link") {
      html += `<p style="word-break:break-all;color:var(--ink-3);font-size:13px">${esc(res.url)}</p>
        <p><a class="btn btn-primary btn-sm" href="${esc(safeUrl(res.url))}" target="_blank" rel="noopener noreferrer">${t("打开链接 ↗", "Open link ↗")}</a></p>`;
    } else if (res.kind === "html") {
      html += `<div id="drawer-html-host"><p class="saved-empty">${t("加载中…", "Loading…")}</p></div>`;
    }
    return html;
  }

  // Interactive HTML runs in a sandboxed srcdoc iframe: scripts allowed, but never
  // allow-same-origin, and the uploaded file is never used as the iframe's src.
  function mountHtmlFrame(res) {
    const t = window.OpenPH.t;
    const show = (text) => {
      if (activeDrawerId !== res.id) return;
      const host = document.getElementById("drawer-html-host");
      if (!host) return;
      const frame = document.createElement("iframe");
      frame.className = "sandbox-frame";
      frame.setAttribute("sandbox", "allow-scripts");
      frame.setAttribute("title", res.zh.title);
      frame.srcdoc = text;
      host.replaceChildren(frame);
    };
    const fail = () => {
      if (activeDrawerId !== res.id) return;
      const host = document.getElementById("drawer-html-host");
      if (host) host.innerHTML = `<p class="saved-empty">${esc(t("加载失败，请稍后再试。", "Couldn't load this file. Please try again later."))}</p>`;
    };
    if (htmlCache.has(res.id)) { show(htmlCache.get(res.id)); return; }
    fetch(window.OpenPHApi.fileUrl(res.rec))
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then((text) => { htmlCache.set(res.id, text); show(text); })
      .catch(fail);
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
    activeDrawerId = resId;
    const lang = window.OpenPH.state.lang;
    const t = window.OpenPH.t;
    const copy = res[lang];
    const saved = window.OpenPH.state.bookmarks.includes(res.id);

    document.getElementById("drawer-tags").innerHTML = `
      <span class="tag tag-brand">${esc(currLabel(res.curriculum))}</span>
      ${res.subject ? `<span class="tag tag-neutral">${esc(res.subject)}</span>` : ""}
      <span class="tag tag-neutral">${esc(res.sourceLabel[lang])}</span>
    `;
    document.getElementById("drawer-title").textContent = copy.title;
    document.getElementById("drawer-curator").innerHTML = res.backend
      ? `<a href="me.html?u=${encodeURIComponent(res.authorId || "")}">${esc(res.uploader)}</a> · ${esc(res.updated)}`
      : esc(`${copy.curator} · ${res.updated}`);

    if (res.backend) {
      document.getElementById("drawer-body").innerHTML = backendBodyHTML(res);
      if (res.kind === "html" && window.OpenPHApi) mountHtmlFrame(res);
      if (!rerender && window.OpenPHApi) window.OpenPHApi.addView(res.id);
    } else {
      const outlineHtml = (copy.outline || []).map((line) => `<li>${esc(line)}</li>`).join("");
      document.getElementById("drawer-body").innerHTML = `
        <p>${esc(copy.note)}</p>
        <h3>${t("核心章节与考前重点", "Key Exam Highlights")}</h3>
        <ul>${outlineHtml}</ul>
        ${copy.formula ? `
          <h3>${t("核心公式", "Formulas")}</h3>
          <div class="formula-card">${esc(copy.formula)}</div>
        ` : ""}
      `;
    }

    const bmBtn = document.getElementById("drawer-bookmark-btn");
    bmBtn.textContent = saved ? t("已收藏 ✓", "Bookmarked ✓") : t("收藏此讲义", "Bookmark guide");
    bmBtn.onclick = () => {
      window.OpenPH.toggleBookmark(res.id);
      openDrawer(res.id, { rerender: true });
    };

    const drawer = document.getElementById("study-drawer");
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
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
    const closeDrawer = () => {
      drawer.classList.remove("open");
      drawer.setAttribute("aria-hidden", "true");
      activeDrawerId = null;
      // drop any running sandboxed page
      const host = document.getElementById("drawer-body");
      if (host) host.innerHTML = "";
    };
    document.getElementById("drawer-close").addEventListener("click", closeDrawer);
    drawer.addEventListener("click", (e) => {
      if (e.target === drawer) closeDrawer();
    });

    window.OpenPH.setActiveRender(() => {
      renderAll();
      if (activeDrawerId && drawer.classList.contains("open")) openDrawer(activeDrawerId, { rerender: true });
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
