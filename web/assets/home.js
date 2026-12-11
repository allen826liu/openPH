/* ==========================================================================
   OpenPH — Home: one book cover per section, then a front desk
   (upcoming deadlines + tools you can open straight away).
   To add a section later, append one entry to SECTIONS.
   ========================================================================== */

(function () {
  "use strict";

  const SECTIONS = [
    {
      id: "sec-study",
      href: "study.html",
      zh: "学习资料", en: "Study",
      color: "var(--bk-blue)",
      desc: ["考前手册、讲义和公式速查卡", "Exam briefs, notes and formula cards"],
      label: (t) => {
        const n = window.OpenPH.getAllResources().length;
        return { num: n, unit: t("份资料", n === 1 ? "resource" : "resources") };
      }
    },
    {
      id: "sec-clubs",
      href: "clubs.html",
      zh: "社团", en: "Clubs",
      color: "var(--bk-yellow)",
      soon: true,
      desc: ["社团介绍和招新信息，正在整理", "Club profiles and recruiting info, being collected"],
      label: (t) => ({ num: "", unit: t("即将上架", "Coming soon") })
    },
    {
      id: "sec-tools",
      href: "tools.html",
      zh: "工具", en: "Tools",
      color: "var(--bk-teal)",
      desc: ["算分、DDL 看板、错题本，打开就能用", "Grade planner, deadline board, mistake log"],
      label: (t) => {
        const live = window.OPENPH_DATA.tools.filter((x) => x.live).length;
        return { num: live, unit: t("件可用", "live") };
      }
    },
    {
      id: "sec-board",
      href: "board.html",
      zh: "意见", en: "Feedback",
      color: "var(--bk-coral)",
      desc: ["说出校园里不方便的事，给别人的想法投票", "Name what's inconvenient on campus, vote on ideas"],
      label: (t) => {
        const n = window.OpenPH.getAllWishes().length;
        return { num: n, unit: t("条意见", n === 1 ? "post" : "posts") };
      }
    }
  ];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function renderBooks() {
    const grid = document.getElementById("section-books");
    if (!grid) return;
    const t = window.OpenPH.t;
    const clubsOn = (window.OPENPH_CONFIG || {}).clubsEnabled;

    grid.innerHTML = SECTIONS.filter((s) => clubsOn || s.id !== "sec-clubs").map((s, i) => {
      const l = s.label(t);
      return `
      <a class="cover ${s.soon ? "is-soon" : ""}" href="${s.href}" style="--cv:${s.color};--i:${i}">
        <span class="cover-en">${esc(s.en)}</span>
        <span class="cover-name">${esc(t(s.zh, s.en))}</span>
        <span class="cover-desc">${esc(t(s.desc[0], s.desc[1]))}</span>
        <span class="cover-foot">
          <span class="cover-label">${l.num !== "" ? `<b>${l.num}</b> ` : ""}${esc(l.unit)}</span>
          <span class="cover-open">${t("翻开", "Open")}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
        </span>
        ${s.soon ? `<span class="cover-ribbon" aria-hidden="true"></span>` : ""}
      </a>`;
    }).join("");
  }

  // Next few deadlines (shared + this visitor's own), linking to the DDL board
  function renderDeadlines() {
    const el = document.getElementById("home-ddl");
    if (!el) return;
    const P = window.OpenPHPlanner;
    const t = window.OpenPH.t;
    const board = "tools.html?tool=ddl#workbench";
    const head = `<div class="desk-head"><h2>${t("接下来的 DDL", "Coming up")}</h2><a href="${board}">${t("DDL 看板", "Deadline board")} →</a></div>`;
    const up = P ? P.upcoming(3) : [];
    if (!up.length) {
      el.innerHTML = head + `
        <a class="desk-empty" href="${board}">
          <span>${t("还没有记下的作业和考试。", "Nothing due yet.")}</span>
          <span class="desk-empty-cta">${t("记一条，倒计时会出现在这里 →", "Add one and the countdown shows up here →")}</span>
        </a>`;
      return;
    }
    const lang = window.OpenPH.state.lang;
    el.innerHTML = head + `
      <ul class="ddl-list">${up.map((d) => {
        const days = P.daysUntil(d.date);
        const name = [d.course ? P.courseName(d.course) : "", P.itemTitle(d, lang)].filter(Boolean).join(" · ");
        return `<li class="is-${P.urgency(days)}"><a href="${board}">
          <span class="ddl-days"><b>${days === 0 ? t("今天", "Today") : days}</b>${days === 0 ? "" : `<span>${t("天", days === 1 ? "day" : "days")}</span>`}</span>
          <span class="ddl-name">${P.esc(name)}</span>
        </a></li>`;
      }).join("")}</ul>`;
  }

  // Live tools that open straight into their workbench tab
  function renderTools() {
    const el = document.getElementById("home-tools");
    if (!el) return;
    const t = window.OpenPH.t;
    const lang = window.OpenPH.state.lang;
    const tools = window.OPENPH_DATA.tools.filter((x) => x.live && (x.workbenchTab || (x.href && x.href !== "study.html")));
    el.innerHTML = `
      <div class="desk-head"><h2>${t("直接打开", "Open a tool")}</h2><a href="tools.html">${t("全部工具", "All tools")} →</a></div>
      <ul class="tool-list">${tools.map((x) => {
        const href = x.workbenchTab ? `tools.html?tool=${x.workbenchTab}#workbench` : x.href;
        const c = window.OpenPH.coverRecipe(x.id);
        return `<li><a href="${href}">
          <span class="tool-tab" style="--tab:${c.c1};--tab2:${c.c2}" aria-hidden="true"></span>
          <span class="tool-name">${esc((x[lang] || x.zh).name)}</span>
          <svg class="tool-go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </a></li>`;
      }).join("")}</ul>`;
  }

  /* ---------- Opening a book: the cover swings open into a two-page spread (inside of the cover on
     the left, a blank page on the right), then the whole spread zooms uniformly to fill the screen and
     the section loads behind it. Only transform and opacity animate, so it runs on the compositor and
     stays smooth while the next page is being swapped in. Plain left clicks only; reduced motion skips it. ---------- */
  const OPEN_MS = 820;
  let opening = false;

  function openBook(cover, href) {
    opening = true;
    const r = cover.getBoundingClientRect();
    const w = r.width, h = r.height;
    const vw = window.innerWidth, vh = window.innerHeight;

    // The spread: left page = inside of the cover once it has swung over, right page = first blank page
    const root = document.createElement("div");
    root.className = "bk-open";
    root.style.cssText = `top:${r.top}px;left:${r.left - w}px;width:${2 * w}px;height:${h}px;--cv:${cover.style.getPropertyValue("--cv")}`;
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = `<div class="bk-right"><div class="bk-paper"></div></div>
      <div class="bk-cover"><div class="bk-back"><div class="bk-paper"></div></div></div>
      <div class="bk-fill"></div>`;
    const leaf = root.querySelector(".bk-cover");
    const front = cover.cloneNode(true);
    front.removeAttribute("href");
    front.removeAttribute("style");
    front.className = `${cover.className} bk-front`;
    leaf.prepend(front);
    document.body.appendChild(root);
    cover.style.visibility = "hidden";

    // Zoom target: the whole spread on landscape screens, just the right page on portrait ones.
    // Uniform scale ("cover" fit), so nothing stretches.
    const landscape = vw >= vh;
    const tw = landscape ? 2 * w : w;
    const cx = landscape ? r.left : r.left + w / 2;
    const s = Math.max(vw / tw, vh / h) * 1.1;
    const dx = vw / 2 - cx, dy = vh / 2 - (r.top + h / 2);
    root.style.transformOrigin = `${landscape ? w : 1.5 * w}px ${h / 2}px`;

    const opts = { duration: OPEN_MS, fill: "forwards" };
    leaf.animate([
      { transform: "rotateY(0deg)", easing: "cubic-bezier(0.45, 0.05, 0.2, 1)" },
      { transform: "rotateY(-180deg)", offset: 0.5 },
      { transform: "rotateY(-180deg)" }
    ], opts);
    const zoom = root.animate([
      { transform: "translate(0px, 0px) scale(1)" },
      { transform: "translate(0px, -6px) scale(1.015)", offset: 0.34, easing: "cubic-bezier(0.65, 0, 0.15, 1)" },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})` }
    ], opts).finished;
    root.querySelector(".bk-fill").animate([
      { opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1 }
    ], { ...opts, easing: "ease-in" });

    // Load the section once the page covers most of the screen, so the swap happens out of sight
    const loaded = new Promise((res) => setTimeout(res, OPEN_MS * 0.7))
      .then(() => window.OpenPH.navigateTo(href, true));

    let done = false;
    const finish = () => { if (done) return; done = true; root.remove(); opening = false; };
    Promise.all([zoom, loaded]).catch(() => {}).then(() => {
      root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" })
        .finished.then(finish, finish);
    });
    // Never leave the overlay covering the page, whatever happens to the animations
    setTimeout(finish, OPEN_MS + 2500);
  }

  function bindBooks() {
    const grid = document.getElementById("section-books");
    if (!grid || grid.dataset.bound) return;
    grid.dataset.bound = "1";
    grid.addEventListener("click", (e) => {
      const cover = e.target.closest(".cover");
      if (!cover || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      e.preventDefault();
      if (!opening) openBook(cover, cover.href);
    });
  }

  function bindSearch() {
    // Only <main> is swapped on pjax navigation, so bind here and reuse the header's palette button
    const btn = document.querySelector("[data-home-search]");
    if (!btn || btn.dataset.bound) return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", () => {
      const headerBtn = document.querySelector(".site-header [data-open-cmd]");
      if (headerBtn) headerBtn.click();
    });
  }

  function initHome() {
    if (!document.getElementById("section-books")) return;
    const render = () => { renderBooks(); renderDeadlines(); renderTools(); };
    window.OpenPH.setActiveRender(render);
    render();
    bindSearch();
    bindBooks();
    // Books rise in once per visit, not on every re-render (language switch etc.)
    const grid = document.getElementById("section-books");
    grid.classList.add("is-rising");
    setTimeout(() => grid.classList.remove("is-rising"), 1200);
  }

  window.OpenPH.registerPage("home", initHome);
})();
