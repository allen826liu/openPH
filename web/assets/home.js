/* ==========================================================================
   OpenPH — Home: the library entrance. One big book per section.
   To add a section later, append one entry to SECTIONS.
   ========================================================================== */

(function () {
  "use strict";

  const SECTIONS = [
    {
      id: "sec-study",
      href: "study.html",
      zh: "学习资料", en: "Study",
      coverEn: "Study",
      count: (t) => {
        const n = window.OpenPH.getAllResources().length;
        return t(`${n} 份资料`, `${n} resources`);
      }
    },
    {
      id: "sec-clubs",
      href: "clubs.html",
      zh: "社团", en: "Clubs",
      coverEn: "Clubs",
      soon: true,
      count: (t) => t("整理中", "In progress")
    },
    {
      id: "sec-tools",
      href: "tools.html",
      zh: "工具", en: "Tools",
      coverEn: "Tools",
      count: (t) => {
        const tools = window.OPENPH_DATA.tools;
        const live = tools.filter((x) => x.live).length;
        return t(`${tools.length} 件工具 · ${live} 件可用`, `${tools.length} tools · ${live} live`);
      }
    },
    {
      id: "sec-board",
      href: "board.html",
      zh: "意见", en: "Feedback",
      coverEn: "Wishes",
      count: (t) => {
        const n = window.OpenPH.getAllWishes().length;
        return t(`${n} 条意见`, `${n} wishes`);
      }
    }
  ];

  // Section names sit large on the cover, so dark inks get more weight
  function coverStyleStrong(id) {
    const ink = window.OpenPH.coverRecipe(id).ink;
    const strong = ink.startsWith("rgba(255") ? ink : "rgba(20,20,20,0.74)";
    return `${window.OpenPH.coverStyle(id)};--cover-ink:${strong}`;
  }

  function renderSections() {
    const grid = document.getElementById("section-books");
    if (!grid) return;
    const t = window.OpenPH.t;

    const clubsOn = (window.OPENPH_CONFIG || {}).clubsEnabled;
    grid.innerHTML = SECTIONS.filter((s) => clubsOn || s.id !== "sec-clubs").map((s) => `
      <a class="book section-book ${s.soon ? "is-soon" : ""}" href="${s.href}">
        <div class="book-cover" style="${coverStyleStrong(s.id)}">
          <span class="section-cover-name">${s.zh}</span>
          <span class="section-cover-en">${s.coverEn}</span>
          ${s.soon ? `<span class="book-ribbon">${t("即将上架", "SOON")}</span>` : ""}
        </div>
        <div class="book-title">${t(s.zh, s.en)}</div>
        <div class="book-foot">
          <span class="book-status">${s.count(t)}</span>
          <span class="book-open">${t("翻开", "Open")}</span>
        </div>
      </a>`).join("");
  }

  // Countdown strip: next few deadlines (shared + this visitor's own), linking to the DDL board
  function renderDeadlines() {
    const el = document.getElementById("home-ddl");
    const P = window.OpenPHPlanner;
    if (!el || !P) return;
    const t = window.OpenPH.t;
    const lang = window.OpenPH.state.lang;
    const up = P.upcoming(3);
    if (!up.length) {
      el.innerHTML = `<a class="home-ddl-empty" href="tools.html?tool=ddl#workbench">${t("期末倒计时和 DDL 看板：把作业和考试记下来 →", "Exam countdown & deadline board: keep track of what's due →")}</a>`;
      return;
    }
    el.innerHTML = `
      <a class="home-ddl-head" href="tools.html?tool=ddl#workbench">${t("接下来的 DDL", "Coming up")} →</a>
      <ul class="home-ddl-list">${up.map((d) => {
        const days = P.daysUntil(d.date);
        const name = [d.course ? P.courseName(d.course) : "", P.itemTitle(d, lang)].filter(Boolean).join(" · ");
        return `<li class="is-${P.urgency(days)}"><b>${days === 0 ? t("今天", "Today") : days}</b><span class="u">${days === 0 ? "" : t("天", days === 1 ? "day" : "days")}</span><span class="n">${P.esc(name)}</span></li>`;
      }).join("")}</ul>`;
  }

  function initHome() {
    if (!document.getElementById("section-books")) return;
    const render = () => { renderSections(); renderDeadlines(); };
    window.OpenPH.setActiveRender(render);
    render();
  }

  window.OpenPH.registerPage("home", initHome);
})();
