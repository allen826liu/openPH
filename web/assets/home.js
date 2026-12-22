/* ==========================================================================
   OpenPH — Home: search, one yellow entrance per section, upcoming deadlines,
   tools you can open straight away, and the feedback board.
   To add a section later, append one entry to SECTIONS.
   ========================================================================== */

(function () {
  "use strict";

  const DDL_BOARD = "tools.html?tool=ddl#workbench";

  const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const ICON = {
    book: svg(`<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>`),
    people: svg(`<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14a6.5 6.5 0 0 1 3.5 6"/>`),
    grid: svg(`<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>`),
    speech: svg(`<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/>`),
    calculator: svg(`<rect x="4" y="2.5" width="16" height="19" rx="3"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16.5h.01M12 16.5h.01M16 16.5h.01"/>`),
    target: svg(`<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>`),
    chart: svg(`<path d="M4 20h16"/><path d="M7 16v-4M12 16V5M17 16V9"/>`),
    calendar: svg(`<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 10h18M8 2.5v4M16 2.5v4"/>`),
    pencil: svg(`<path d="M4 20l1-4.5L16.5 4a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.5 19 4 20z"/><path d="M14.5 6l3.5 3.5"/>`),
    gamepad: svg(`<rect x="2.5" y="6.5" width="19" height="12" rx="6"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M17.5 14h.01"/>`),
    plus: svg(`<path d="M12 5v14M5 12h14"/>`),
    up: svg(`<path d="M12 19V5M6 11l6-6 6 6"/>`),
    out: svg(`<path d="M7 17L17 7M8 7h9v9"/>`)
  };

  const SECTIONS = [
    {
      id: "study",
      href: "study.html",
      icon: ICON.book,
      zh: "学习资料", en: "Study",
      desc: ["考前手册、讲义和公式速查卡", "Exam briefs, notes and formula cards"],
      meta: (t) => {
        // Built-in guides plus uploads that passed review (fetched once per visit)
        const n = window.OpenPH.getAllResources().length + (backendCount || 0);
        return t(`${n} 份`, `${n} ${n === 1 ? "item" : "items"}`);
      }
    },
    {
      id: "clubs",
      href: "clubs.html",
      icon: ICON.people,
      zh: "社团", en: "Clubs",
      desc: ["社团介绍和招新信息，正在整理", "Club profiles and recruiting info, being collected"],
      meta: (t) => t("整理中", "Soon")
    },
    {
      id: "tools",
      href: "tools.html",
      icon: ICON.grid,
      zh: "工具", en: "Tools",
      desc: ["算分、DDL 看板、错题本", "Grades, deadlines, mistake log"],
      meta: (t) => {
        const n = window.OPENPH_DATA.tools.filter((x) => x.live).length;
        return t(`${n} 个能用`, `${n} live`);
      }
    },
    {
      id: "board",
      href: "board.html",
      icon: ICON.speech,
      zh: "意见", en: "Feedback",
      desc: ["说出不方便的事，给想法投票", "Say what's inconvenient, vote on ideas"],
      meta: (t) => {
        const n = window.OpenPH.getAllWishes().length;
        return n ? t(`${n} 条`, `${n} ${n === 1 ? "post" : "posts"}`) : t("说一句", "Say it");
      }
    }
  ];

  const TOOL_ICON = {
    "gpa-planner": ICON.calculator,
    "final-target": ICON.target,
    "ap-estimator": ICON.chart,
    "ddl-board": ICON.calendar,
    "mistake-log": ICON.pencil
  };

  let backendCount = null;

  /* ---------- Christmas card: shown 1 Dec – 1 Jan (Asia/Shanghai), same window as the tree board ----------
     ?season=xmas | newyear | off previews or hides it. */
  function season() {
    const force = new URLSearchParams(window.location.search).get("season");
    if (force === "xmas" || force === "newyear") return force;
    if (force === "off") return "";
    const d = new Date(Date.now() + 8 * 3600 * 1000); // Shanghai wall clock, read with UTC getters
    const m = d.getUTCMonth() + 1, day = d.getUTCDate();
    if (m === 12 && day <= 25) return "xmas";
    if ((m === 12 && day >= 26) || (m === 1 && day === 1)) return "newyear";
    return "";
  }

  // A small tree in the same style as tree.html
  const MINI_TREE = `<svg viewBox="0 -4 60 80" aria-hidden="true">
    <path d="M10 70 L50 70 L47 76 L13 76 Z" fill="var(--xm-pot)" stroke="var(--xm-ink)" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="25.5" y="62" width="9" height="8" fill="var(--xm-trunk)" stroke="var(--xm-ink)" stroke-width="1.6"/>
    <path d="M30 26 C35 38 45 50 57 62 Q51.5 67 46 63 Q41 67 36 63 Q30 67 24 63 Q19 67 14 63 Q8.5 67 3 62 C15 50 25 38 30 26 Z" fill="var(--xm-g3)" stroke="var(--xm-ink)" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M30 14 C34 24 41 34 50 44 Q45 49 40 45 Q35 49 30 45 Q25 49 20 45 Q15 49 10 44 C19 34 26 24 30 14 Z" fill="var(--xm-g2)" stroke="var(--xm-ink)" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M30 4 C33 12 37 19 42 26 Q38 30 34 27 Q30 30 26 27 Q22 30 18 26 C23 19 27 12 30 4 Z" fill="var(--xm-g0)" stroke="var(--xm-ink)" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M14 52 Q30 60 47 50" fill="none" stroke="var(--xm-ink)" stroke-width="0.9" opacity="0.55"/>
    <path d="M18 33 Q30 39 42 31" fill="none" stroke="var(--xm-ink)" stroke-width="0.9" opacity="0.55"/>
    <g stroke="var(--xm-ink)" stroke-width="1"><circle class="mini-light" cx="20" cy="55" r="2.2" fill="var(--xm-gold)"/><circle class="mini-light" cx="30" cy="57.5" r="2.2" fill="var(--xm-red)"/><circle class="mini-light" cx="40" cy="54.5" r="2.2" fill="var(--xm-cream)"/><circle class="mini-light" cx="24" cy="35.6" r="1.9" fill="var(--xm-cream)"/><circle class="mini-light" cx="35" cy="35.4" r="1.9" fill="var(--xm-gold)"/></g>
    <g stroke="var(--xm-ink)" stroke-width="1.2"><circle cx="24" cy="36" r="3" fill="var(--xm-red)"/><circle cx="37" cy="40" r="3" fill="var(--xm-blue)"/><circle cx="31" cy="21" r="2.6" fill="var(--xm-gold)"/></g>
    <g class="mini-rays" stroke="var(--xm-gold)" stroke-width="1.4" stroke-linecap="round"><path d="M30 -9 V-6.5"/><path d="M39.5 -4 L37.6 -2.6"/><path d="M20.5 -4 L22.4 -2.6"/><path d="M41.5 5 H39"/><path d="M18.5 5 H21"/></g>
    <path class="mini-star" d="M30 -2.5 L31.9 1.6 L36.4 2.1 L33 5.1 L34 9.6 L30 7.3 L26 9.6 L27 5.1 L23.6 2.1 L28.1 1.6 Z" fill="var(--xm-gold)" stroke="var(--xm-ink)" stroke-width="1.2" stroke-linejoin="round"/>
  </svg>`;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function setHTML(id, html) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }

  function sectionHead(title, lead, href, more) {
    return `
      <div class="sec-head">
        <div class="sec-group"><h2 class="sec-title">${esc(title)}</h2><p class="sec-lead">${esc(lead)}</p></div>
        <a class="more-link" href="${href}">${esc(more)}</a>
      </div>`;
  }

  function renderSeason() {
    const s = season();
    if (!s) return setHTML("home-season", "");
    const t = window.OpenPH.t;
    const xmas = s === "xmas";
    setHTML("home-season", `
      <div class="season-card">
        ${MINI_TREE}
        <div class="season-text">
          <b>${xmas ? t("圣诞快乐，种一棵自己的树", "Merry Christmas. Plant your own tree") : t("新年快乐，种一棵自己的树", "Happy New Year. Plant your own tree")}</b>
          <span>${xmas
            ? t("朋友扫码给你留言，不用登录，12 月 25 日拆开", "Friends scan to leave you notes, no sign-in. Opens on 25 December")
            : t("朋友扫码给你留言，不用登录，开放到 1 月 1 日", "Friends scan to leave you notes, no sign-in. Open until 1 January")}</span>
        </div>
        <div class="season-actions">
          <a class="btn btn-primary" href="mytree.html">${t("种一棵树", "Plant a tree")}</a>
          <a class="btn btn-secondary" href="tree.html">${t("去大家的树", "Everyone's tree")}</a>
        </div>
      </div>`);
  }

  function renderEntries() {
    const t = window.OpenPH.t;
    const clubsOn = (window.OPENPH_CONFIG || {}).clubsEnabled;
    setHTML("home-entries", SECTIONS.filter((s) => clubsOn || s.id !== "clubs").map((s) => `
      <a class="entry" href="${s.href}">
        <span class="entry-top">${s.icon}<span class="entry-meta" data-entry-meta="${s.id}">${esc(s.meta(t))}</span></span>
        <span>
          <span class="entry-name">${esc(t(s.zh, s.en))}</span>
          <span class="entry-desc">${esc(t(s.desc[0], s.desc[1]))}</span>
        </span>
      </a>`).join(""));
  }

  // Today's date and how many deadlines are ahead
  function renderToday() {
    const el = document.getElementById("home-today");
    if (!el) return;
    const t = window.OpenPH.t;
    const P = window.OpenPHPlanner;
    const n = P ? P.upcoming().length : 0;
    const now = new Date();
    const date = now.toLocaleDateString(t("zh-CN", "en-US"), { month: t("long", "short"), day: "numeric", weekday: "short" });
    const due = n ? t(`还有 ${n} 个 DDL`, `${n} ${n === 1 ? "deadline" : "deadlines"} ahead`) : t("没有待办的 DDL", "No deadlines ahead");
    el.innerHTML = `<span class="dot" aria-hidden="true"></span><span>${esc(date)} · ${due}</span>`;
    el.hidden = false;
  }

  // Next few deadlines (shared + this visitor's own), linking to the DDL board
  function renderDeadlines() {
    const P = window.OpenPHPlanner;
    const { t, state } = window.OpenPH;
    const head = sectionHead(t("快到期的 DDL", "Coming up"), t("作业和考试，按日期排好", "Assignments and exams, by date"), DDL_BOARD, t("打开 DDL 看板", "Open the board"));
    const up = P ? P.upcoming(3) : [];
    if (!up.length) {
      setHTML("home-due", head + `
        <div class="due-grid">
          <a class="due-card due-empty" href="${DDL_BOARD}">
            <span class="due-date">${ICON.plus}</span>
            <span class="due-body">
              <span class="due-title">${t("记下第一个 DDL", "Add your first deadline")}</span>
              <span class="due-meta">${t("写上名字和日期，这里就会开始倒计时。只存在你自己的浏览器里。", "Give it a name and a date and the countdown starts here. It stays in your own browser.")}</span>
            </span>
          </a>
        </div>`);
      return;
    }
    setHTML("home-due", head + `
      <div class="due-grid">${up.map((d) => {
        const days = P.daysUntil(d.date);
        const [y, m, day] = d.date.split("-").map(Number);
        const weekday = new Date(y, m - 1, day).toLocaleDateString(t("zh-CN", "en-US"), { weekday: "short" });
        const meta = [d.course ? P.courseName(d.course) : "", d.time || ""].filter(Boolean).join(" · ");
        const left = days === 0 ? t("就是今天", "Today") : days === 1 ? t("明天", "Tomorrow") : t(`还有 ${days} 天`, `${days} days left`);
        return `
        <a class="due-card is-${P.urgency(days)}" href="${DDL_BOARD}">
          <span class="due-date"><b>${m}/${day}</b><span>${esc(weekday)}</span></span>
          <span class="due-body">
            <span class="due-title">${esc(P.itemTitle(d, state.lang))}</span>
            ${meta ? `<span class="due-meta">${esc(meta)}</span>` : ""}
            <span class="due-left">${left}</span>
          </span>
        </a>`;
      }).join("")}</div>`);
  }

  // Live tools open straight into their workbench tab
  function renderTools() {
    const { t, state } = window.OpenPH;
    const cards = window.OPENPH_DATA.tools.filter((x) => x.live && x.workbenchTab).map((x) => {
      const copy = x[state.lang] || x.zh;
      return { href: `tools.html?tool=${x.workbenchTab}#workbench`, icon: TOOL_ICON[x.id] || ICON.grid, style: window.OpenPH.coverStyle(x.id), name: copy.name, desc: copy.desc };
    });
    cards.push({
      href: "games.html", icon: ICON.gamepad, style: "--cover:var(--pastel-pink)",
      name: t("课间小憩", "Break room"),
      desc: t("2048、扫雷、五子棋、国际象棋，课间玩一局", "2048, Minesweeper, Gomoku and chess for the ten minutes between classes")
    });
    setHTML("home-tools", sectionHead(t("好用的小工具", "Handy tools"), t("点开就能用，不用登录", "Open and use, no sign-in"), "tools.html", t("看全部工具", "All tools")) + `
      <div class="tool-cards">${cards.map((c) => `
        <a class="tool-card" href="${c.href}" style="${c.style}">
          <span class="tool-card-top">${c.icon}${ICON.out}</span>
          <span><h3>${esc(c.name)}</h3><p>${esc(c.desc)}</p></span>
        </a>`).join("")}</div>`);
  }

  // The notice board: post one, then the ideas with the most votes
  function renderNotice() {
    const { t, state, getAllWishes } = window.OpenPH;
    const votes = (w) => (w.verifiedVotes || 0) + (w.anonVotes || 0);
    const top = [...getAllWishes()].sort((a, b) => votes(b) - votes(a)).slice(0, 2).map((w) => ({
      icon: ICON.up, title: (w[state.lang] || w.zh).title, note: t(`${votes(w)} 票`, `${votes(w)} ${votes(w) === 1 ? "vote" : "votes"}`)
    }));
    const fallback = [
      { icon: ICON.up, title: t("给别人的想法投票", "Vote on someone's idea"), note: t("票多的先做", "Most votes go first") },
      { icon: ICON.speech, title: t("看看处理到哪一步", "See where things stand"), note: t("每条都写着进度", "Every post shows its progress") }
    ];
    const items = [
      { icon: ICON.plus, title: t("提一条意见", "Post an idea"), note: t("哪里不方便，直接说", "Say what's inconvenient"), pink: true },
      ...top, ...fallback.slice(top.length)
    ];
    setHTML("home-notice", sectionHead(t("意见箱", "Feedback box"), t("写下来，让大家投票", "Write it down and let people vote"), "board.html", t("看全部意见", "All feedback")) + `
      <div class="notice-strip">
        <a class="notice-board" href="board.html"><p>${t("哪里不方便？<br>写下来，贴在这里", "Something annoying?<br>Pin it here")}</p></a>
        <div class="notice-list">${items.map((i) => `
          <a class="notice-item" href="board.html">
            <span class="notice-icon ${i.pink ? "is-pink" : ""}">${i.icon}</span>
            <span><b>${esc(i.title)}</b><small>${esc(i.note)}</small></span>
          </a>`).join("")}</div>
      </div>`);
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
    if (!document.getElementById("home-entries")) return;
    const render = () => { renderToday(); renderEntries(); renderSeason(); renderDeadlines(); renderTools(); renderNotice(); };
    window.OpenPH.setActiveRender(render);
    render();
    bindSearch();
    if (window.OpenPHApi && backendCount === null) {
      window.OpenPHApi.approvedCount().then((n) => {
        backendCount = n;
        const meta = document.querySelector('[data-entry-meta="study"]');
        if (meta) meta.textContent = SECTIONS[0].meta(window.OpenPH.t);
      }).catch(() => {});
    }
  }

  window.OpenPH.registerPage("home", initHome);
})();
