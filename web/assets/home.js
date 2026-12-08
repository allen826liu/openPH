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
      descZh: "学长讲义和国内能打开的好外链", descEn: "Upperclassmen guides & links that open in China",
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
      descZh: "社团介绍、招新与活动", descEn: "Club profiles, recruiting & events",
      soon: true,
      count: (t) => t("整理中", "In progress")
    },
    {
      id: "sec-tools",
      href: "tools.html",
      zh: "工具", en: "Tools",
      coverEn: "Tools",
      descZh: "算分、选课、复习的小工具", descEn: "Grades, schedules & revision tools",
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
      descZh: "许愿池：提出不顺手的事，大家投票", descEn: "Wishing well: raise a pain point, vote it up",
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

    grid.innerHTML = SECTIONS.map((s) => `
      <a class="book section-book ${s.soon ? "is-soon" : ""}" href="${s.href}">
        <div class="book-cover" style="${coverStyleStrong(s.id)}">
          <span class="section-cover-name">${s.zh}</span>
          <span class="section-cover-en">${s.coverEn}</span>
          ${s.soon ? `<span class="book-ribbon">${t("即将上架", "SOON")}</span>` : ""}
        </div>
        <div class="book-title">${t(s.zh, s.en)}</div>
        <div class="section-desc">${t(s.descZh, s.descEn)}</div>
        <div class="book-foot">
          <span class="book-status">${s.count(t)}</span>
          <span class="book-open">${t("翻开", "Open")}</span>
        </div>
      </a>`).join("");
  }

  function initHome() {
    if (!document.getElementById("section-books")) return;
    window.OpenPH.setActiveRender(renderSections);
    renderSections();
  }

  window.OpenPH.registerPage("home", initHome);
})();
