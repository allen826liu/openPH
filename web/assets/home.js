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
        // Built-in guides plus uploads that passed review (fetched once per visit)
        const n = window.OpenPH.getAllResources().length + (backendCount || 0);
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

  let backendCount = null;

  /* ---------- Christmas tree entry: shown 1 Dec – 1 Jan (Asia/Shanghai), same window as the tree board ----------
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

  // A small inked tree, same line weight and palette as tree.html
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

  // Postage stamp with a perforated (scalloped) edge, built once
  const STAMP = (function () {
    const w = 52, h = 62, r = 2.3, step = 6.5;
    const edge = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.round(len / step);
      const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
      let d = "";
      for (let i = 1; i < n; i++) {
        const cx = x0 + (x1 - x0) * i / n, cy = y0 + (y1 - y0) * i / n;
        d += `L${(cx - ux * r).toFixed(2)} ${(cy - uy * r).toFixed(2)} A${r} ${r} 0 0 0 ${(cx + ux * r).toFixed(2)} ${(cy + uy * r).toFixed(2)} `;
      }
      return d + `L${x1} ${y1} `;
    };
    const d = "M0 0 " + edge(0, 0, w, 0) + edge(w, 0, w, h) + edge(w, h, 0, h) + edge(0, h, 0, 0) + "Z";
    return `<svg class="season-stamp" viewBox="-1 -1 ${w + 2} ${h + 2}" aria-hidden="true">
      <path d="${d}" class="stamp-paper"/>
      <rect x="5" y="5" width="${w - 10}" height="${h - 10}" class="stamp-field"/>
      <path d="M26 15 L36 33 H16 Z" class="stamp-tree"/>
      <path d="M26 24 L39 43 H13 Z" class="stamp-tree"/>
      <rect x="23.5" y="43" width="5" height="4" class="stamp-trunk"/>
      <path d="M26 9.5 L27.3 12.3 L30.3 12.6 L28 14.6 L28.7 17.6 L26 16 L23.3 17.6 L24 14.6 L21.7 12.6 L24.7 12.3 Z" class="stamp-star"/>
      <circle cx="22" cy="30" r="1.6" class="stamp-ball b1"/><circle cx="30" cy="37" r="1.6" class="stamp-ball b2"/><circle cx="27.5" cy="26" r="1.3" class="stamp-ball b3"/>
      <text x="26" y="${h - 8}" class="stamp-text">OpenPH</text>
    </svg>`;
  })();

  const POSTMARK = `<svg class="season-postmark" viewBox="0 0 96 56" aria-hidden="true">
      <path d="M0 18 q6 -4 12 0 t12 0 t12 0 M0 28 q6 -4 12 0 t12 0 t12 0 M0 38 q6 -4 12 0 t12 0 t12 0"/>
      <circle cx="68" cy="28" r="22"/><circle cx="68" cy="28" r="17.5"/>
      <text x="68" y="25.5">PH</text><text x="68" y="35" class="pm-date">12 · 25</text>
    </svg>`;

  function renderSeason() {
    const s = season();
    const title = document.querySelector(".home-title-en");
    const hero = document.querySelector(".home-hero");
    if (!title || !hero) return;
    const tree = title.querySelector(".home-tree");
    const card = document.querySelector(".season-card");
    if (!s) { if (tree) tree.remove(); if (card) card.remove(); return; }
    const t = window.OpenPH.t;
    if (!tree) title.insertAdjacentHTML("beforeend", `<a class="home-tree" href="mytree.html">${MINI_TREE}</a>`);
    title.querySelector(".home-tree").setAttribute("aria-label", t("种一棵自己的圣诞树", "Plant your own Christmas tree"));
    const xmas = s === "xmas";
    const html = `
      <div class="season-paper">
        ${STAMP}${POSTMARK}
        <div class="season-greet">
          <p class="season-hi">${xmas ? t("圣诞快乐", "Merry Christmas") : t("新年快乐", "Happy New Year")}</p>
          <p class="season-to">${t(`${xmas ? "Merry Christmas" : "Happy New Year"} <span class="season-sep">·</span> `, "")}<span class="season-msg">${t("寄给你和你的朋友们", "to you and your friends")}</span></p>
        </div>
        <div class="season-body">
        <div class="season-actions">
          <a class="season-plant" href="mytree.html">${t("种一棵自己的树", "Plant your own tree")}<span aria-hidden="true">→</span></a>
          <a class="season-public" href="tree.html">${t("去大家的树上挂一句", "Hang a note on everyone's tree")}</a>
        </div>
        <p class="season-sub">${xmas
          ? t("朋友扫码给你留言，不用登录，12 月 25 日拆开", "Friends scan to leave you notes, no sign-in. Opens on 25 December")
          : t("朋友扫码给你留言，不用登录，开放到 1 月 1 日", "Friends scan to leave you notes, no sign-in. Open until 1 January")}</p>
        </div>
      </div>`;
    if (card) card.innerHTML = html;
    else hero.insertAdjacentHTML("afterend", `<div class="season-card">${html}</div>`);
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function renderBooks() {
    const grid = document.getElementById("section-books");
    if (!grid) return;
    const t = window.OpenPH.t;
    const clubsOn = (window.OPENPH_CONFIG || {}).clubsEnabled;

    grid.innerHTML = SECTIONS.filter((s) => clubsOn || s.id !== "sec-clubs").map((s, i) => {
      const l = s.label(t);
      return `
      <a class="cover ${s.soon ? "is-soon" : ""}" data-sec="${s.id}" href="${s.href}" style="--cv:${s.color};--i:${i}">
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
        // Title first so it survives truncation on phones; course and date go on a smaller second line
        const name = P.itemTitle(d, lang);
        const meta = [d.date.slice(5).replace("-", "/") + (d.time ? ` ${d.time}` : ""), d.course ? P.courseName(d.course) : ""].filter(Boolean).join(" · ");
        return `<li class="is-${P.urgency(days)}"><a href="${board}">
          <span class="ddl-days"><b>${days === 0 ? t("今天", "Today") : days}</b>${days === 0 ? "" : `<span>${t("天", days === 1 ? "day" : "days")}</span>`}</span>
          <span class="ddl-name">${P.esc(name)}<small class="ddl-meta">${P.esc(meta)}</small></span>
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

  /* ---------- Opening a book
     1. The rest of the home page fades away and the section starts loading behind the scenes.
     2. The cover swings open into a two-page spread; the section's own heading appears printed on the
        right page, placed so that when the spread has zoomed to fill the screen it sits exactly on
        the real heading.
     3. The paper fades, the heading stays put, and the rest of the section rises in around it.
     Only transform and opacity animate (compositor-only, so it stays smooth while the page swaps).
     Plain left clicks only; reduced motion skips it. ---------- */
  const OPEN_MS = 820;
  let opening = false;

  const wait = (ms) => new Promise((res) => setTimeout(res, ms));

  // An exact copy of the real heading: every computed property, then only its box is moved into place
  function headingGhost(h1, H) {
    const ghost = h1.cloneNode(true);
    const copy = (from, to) => {
      const cs = getComputedStyle(from);
      for (let i = 0; i < cs.length; i++) to.style.setProperty(cs[i], cs.getPropertyValue(cs[i]));
      [...from.children].forEach((c, i) => to.children[i] && copy(c, to.children[i]));
    };
    copy(h1, ghost);
    ghost.removeAttribute("id");
    ghost.className = "bk-ghost";
    Object.assign(ghost.style, {
      position: "absolute", left: `${H.left}px`, top: `${H.top}px`, right: "auto", bottom: "auto",
      width: `${H.width}px`, height: `${H.height}px`, margin: "0", whiteSpace: "nowrap",
      transform: "none", opacity: "1", animation: "none", transition: "none", visibility: "visible"
    });
    return ghost;
  }

  /* The first screen of the new page as a printed sketch, in viewport coordinates: boxes, borders and
     colour blocks as they are, every line of text as a bar in its own colour. The heading is left out
     (it is printed for real by headingGhost). */
  function sketchPage(skip) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const frag = document.createDocumentFragment();
    const range = document.createRange();
    const canvas = getComputedStyle(document.body).backgroundColor;
    let count = 0;
    const clear = (c) => !c || c === "transparent" || /^rgba\(.*,\s*0\)$/.test(c);
    const visible = (b) => b.width > 1 && b.height > 1 && b.bottom > 0 && b.top < vh && b.right > 0 && b.left < vw;
    const put = (b, css) => {
      if (count++ > 900) return;
      const d = document.createElement("div");
      d.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;${css}`;
      frag.appendChild(d);
    };
    const side = (cs, k) => {
      const wd = parseFloat(cs[`border${k}Width`]);
      return wd > 0 && cs[`border${k}Style`] !== "none" && !clear(cs[`border${k}Color`])
        ? `border-${k.toLowerCase()}:${wd}px ${cs[`border${k}Style`]} ${cs[`border${k}Color`]};` : "";
    };
    const walk = (el) => {
      if (count > 900 || el === skip || el.classList?.contains("bk-open")) return;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      // main and the footer are only hidden for the duration of the animation
      if (+cs.opacity < 0.05 && el.tagName !== "MAIN" && !el.classList.contains("site-footer")) return;
      const b = el.getBoundingClientRect();
      if (b.top >= vh) return;
      if (visible(b) && el !== document.body) {
        const tag = el.tagName;
        if (tag === "IMG" || tag === "svg" || tag === "CANVAS" || tag === "VIDEO" || tag === "IFRAME") {
          put(b, `background:${cs.color};opacity:0.16;border-radius:${cs.borderRadius};`);
          return;
        }
        const borders = side(cs, "Top") + side(cs, "Right") + side(cs, "Bottom") + side(cs, "Left");
        const bg = clear(cs.backgroundColor) || cs.backgroundColor === canvas ? "" : `background-color:${cs.backgroundColor};`;
        const img = /gradient/.test(cs.backgroundImage) ? `background-image:${cs.backgroundImage};` : "";
        const shadow = cs.boxShadow !== "none" ? `box-shadow:${cs.boxShadow};` : "";
        if (borders || bg || img || shadow) put(b, `${borders}${bg}${img}${shadow}border-radius:${cs.borderRadius};`);
      }
      for (const node of el.childNodes) {
        if (node.nodeType === 1) walk(node);
        else if (node.nodeType === 3 && node.data.trim()) {
          range.selectNodeContents(node);
          for (const line of range.getClientRects()) {
            if (!visible(line)) continue;
            const t = Math.min(Math.max(line.height * 0.46, 3), 22);
            put({ left: line.left, top: line.top + (line.height - t) / 2, width: line.width, height: t },
              `background:${cs.color};opacity:0.28;border-radius:2px;`);
          }
        }
      }
    };
    walk(document.body);
    return frag;
  }

  // Bring the section in where the sketch was: each block fades in place, one after another.
  // The heading is never faded: it takes over from the printed one in a single frame.
  function revealSection(main, h1) {
    const vh = window.innerHeight;
    const ease = "cubic-bezier(0.33, 0, 0.2, 1)";
    const fadeIn = (el, delay) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay, easing: ease, fill: "backwards" });
    // Fade everything in el except the heading and the elements that contain it
    const fadeAround = (el, delay) => {
      for (const c of el.children) {
        if (c === h1) continue;
        if (c.contains(h1)) fadeAround(c, delay); else fadeIn(c, delay);
      }
    };
    const blocks = [...main.querySelectorAll(".wrap > *")]
      .filter((el, _, all) => !all.some((o) => o !== el && o.contains(el)))
      .filter((el) => { const b = el.getBoundingClientRect(); return b.height > 0 && b.top < vh; });
    blocks.forEach((el, i) => {
      const delay = 60 + i * 60;
      if (h1 && el.contains(h1)) fadeAround(el, delay); else fadeIn(el, delay);
    });
    return 60 + blocks.length * 60 + 420;
  }

  function openBook(cover, href) {
    opening = true;
    const t0 = performance.now();
    const html = document.documentElement;
    const r = cover.getBoundingClientRect();
    const w = r.width, h = r.height;
    const vw = window.innerWidth, vh = window.innerHeight;

    // The spread: left page = inside of the cover once it has swung over, right page = first page
    const root = document.createElement("div");
    root.className = "bk-open";
    root.style.cssText = `top:${r.top}px;left:${r.left - w}px;width:${2 * w}px;height:${h}px;--cv:${cover.style.getPropertyValue("--cv")}`;
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = `<div class="bk-spread"><div class="bk-right"><div class="bk-paper"></div></div>
      <div class="bk-cover"><div class="bk-back"><div class="bk-paper"></div></div></div>
      <div class="bk-fill"></div></div>`;
    const leaf = root.querySelector(".bk-cover");
    const front = cover.cloneNode(true);
    front.removeAttribute("href");
    front.removeAttribute("style");
    front.className = `${cover.className} bk-front`;
    leaf.prepend(front);
    document.body.appendChild(root);
    cover.style.visibility = "hidden";
    html.classList.add("bk-holding");

    // Zoom target: the whole spread on landscape screens, just the right page on portrait ones.
    // Uniform scale ("cover" fit), so nothing stretches.
    const landscape = vw >= vh;
    const ox = landscape ? w : 1.5 * w, oy = h / 2;
    const s = Math.max(vw / (landscape ? 2 * w : w), vh / h) * 1.1;
    const dx = vw / 2 - (r.left - w + ox), dy = vh / 2 - (r.top + oy);
    root.style.transformOrigin = `${ox}px ${oy}px`;

    const opts = { duration: OPEN_MS, fill: "forwards" };
    leaf.animate([
      { transform: "rotateY(0deg)", easing: "cubic-bezier(0.45, 0.05, 0.2, 1)" },
      { transform: "rotateY(-180deg)", offset: 0.5 },
      { transform: "rotateY(-180deg)" }
    ], opts);
    const zoomed = root.animate([
      { transform: "translate(0px, 0px) scale(1)" },
      { transform: "translate(0px, -6px) scale(1.015)", offset: 0.34, easing: "cubic-bezier(0.65, 0, 0.15, 1)" },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})` }
    ], opts).finished;
    root.querySelector(".bk-fill").animate([
      { opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1 }
    ], { ...opts, easing: "ease-in" });

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      root.remove();
      html.classList.remove("bk-holding");
      opening = false;
    };
    // Never leave the overlay covering the page, whatever happens to the animations or the network
    setTimeout(finish, OPEN_MS + 4500);

    // Load the section straight away; it stays hidden (bk-holding) until the reveal
    const loaded = window.OpenPH.navigateTo(href, true).then(() => {
      // navigateTo scrolls to the top smoothly; jump there now so the page is measured where it ends up
      window.scrollTo({ top: 0, behavior: "instant" });
      const h1 = document.querySelector("main .page-head h1");
      const H = h1 && h1.getBoundingClientRect();
      // Two layers covering the viewport, placed by the inverse of the final zoom so that their contents
      // land exactly on the real page: the sketch (fades into the page) and the heading (stays until the end)
      const qx = ox + (-(r.left - w + ox) - dx) / s;
      const qy = oy + (-(r.top + oy) - dy) / s;
      const layer = (cls) => {
        const el = document.createElement("div");
        el.className = `bk-print ${cls}`;
        el.style.cssText = `left:${qx}px;top:${qy}px;width:${vw}px;height:${vh}px;transform:scale(${1 / s})`;
        root.appendChild(el);
        return el;
      };
      const sketch = layer("bk-sketch");
      sketch.appendChild(sketchPage(h1));
      const ink = layer("bk-ink");
      if (H && H.bottom > 0 && H.top < vh) ink.appendChild(headingGhost(h1, H));
      // Print them once the cover has swung clear of the right page
      const delay = Math.max(0, 360 - (performance.now() - t0));
      const show = (el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay, easing: "ease-out", fill: "both" }).finished;
      return Promise.all([show(sketch), show(ink)]).then(() => ({ h1, sketch, ink }));
    });

    Promise.all([zoomed, loaded]).then(async ([, { h1, sketch, ink }]) => {
      if (done) return;
      const main = document.querySelector("main");
      const footer = document.querySelector(".site-footer");
      main.classList.remove("page-entering", "page-leaving");
      // One frame swap: the page appears at full opacity (no transition), the paper (now exactly the page
      // colour) and the printed heading go, and the real heading is already in the same spot
      [main, footer].forEach((el) => el && (el.style.transition = "none"));
      html.classList.remove("bk-holding");
      const revealMs = revealSection(main, h1);
      root.querySelector(".bk-spread").remove();
      ink.remove();
      requestAnimationFrame(() => requestAnimationFrame(() => [main, footer].forEach((el) => el && (el.style.transition = ""))));
      // The sketch dissolves into the real text underneath it
      const ms = Math.min(revealMs, 700);
      await Promise.all([
        sketch.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" }).finished,
        wait(ms)
      ]);
      finish();
    }).catch(finish);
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
    const render = () => { renderSeason(); renderBooks(); renderDeadlines(); renderTools(); };
    window.OpenPH.setActiveRender(render);
    render();
    bindSearch();
    bindBooks();
    // Books rise in once per visit, not on every re-render (language switch etc.)
    const grid = document.getElementById("section-books");
    grid.classList.add("is-rising");
    setTimeout(() => grid.classList.remove("is-rising"), 1200);
    if (window.OpenPHApi && backendCount === null) {
      window.OpenPHApi.approvedCount().then((n) => {
        backendCount = n;
        const label = document.querySelector('[data-sec="sec-study"] .cover-label');
        if (!label) return;
        const sec = SECTIONS.find((x) => x.id === "sec-study");
        const l = sec.label(window.OpenPH.t);
        label.innerHTML = `<b>${l.num}</b> ${esc(l.unit)}`;
      }).catch(() => {});
    }
  }

  window.OpenPH.registerPage("home", initHome);
})();
