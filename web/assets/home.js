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

  /* ---------- New Year desk almanac: countdown 26–31 Dec, greeting 1–3 Jan (Asia/Shanghai), auto-hides 4 Jan ----------
     ?ny=countdown | newyear | off previews or hides it. */
  const SH_OFFSET = 8 * 3600 * 1000;
  let nyTimer = 0;
  let nyRenderedKey = "";

  function stopNewYearTimer() {
    if (nyTimer) { clearInterval(nyTimer); nyTimer = 0; }
  }

  function nyState() {
    const q = new URLSearchParams(window.location.search);
    const force = q.get("ny") || q.get("season") || "";
    if (force === "off") return null;
    const now = Date.now();
    const sh = new Date(now + SH_OFFSET);
    const y = sh.getUTCFullYear(), m = sh.getUTCMonth() + 1, day = sh.getUTCDate();
    if (force === "countdown") {
      const nextYear = m === 12 ? y + 1 : y + 1;
      const decTarget = Date.UTC(y, 11, 31, 16, 0, 0);
      const target = decTarget > now ? decTarget : now + (2 * 86400 + 15 * 3600 + 38 * 60 + 42) * 1000;
      return { mode: "countdown", year: nextYear, target };
    }
    if (force === "newyear") {
      return { mode: "newyear", year: m === 12 ? y + 1 : y, day: m === 1 && day <= 3 ? day : 1 };
    }
    if (m === 12 && day >= 26) {
      const target = Date.UTC(y, 11, 31, 16, 0, 0); // 1 Jan 00:00:00 Asia/Shanghai
      if (now < target) return { mode: "countdown", year: y + 1, target };
      return { mode: "newyear", year: y + 1, day: 1 };
    }
    if (m === 1 && day <= 3) {
      return { mode: "newyear", year: y, day };
    }
    return null;
  }

  function splitRemaining(target) {
    const sec = Math.max(0, Math.floor((target - Date.now()) / 1000));
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return { d: pad(d), h: pad(h), m: pad(m), s: pad(s) };
  }

  function nySealSvg(year) {
    return `<svg class="ny-seal" viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30" r="27" class="ny-seal-outer"/>
      <circle cx="30" cy="30" r="22.5" class="ny-seal-inner"/>
      <path d="M30 10.5 L31.2 13.8 L34.5 15 L31.2 16.2 L30 19.5 L28.8 16.2 L25.5 15 L28.8 13.8 Z" class="ny-seal-star"/>
      <text x="30" y="30" class="ny-seal-brand">OPENPH</text>
      <text x="30" y="42" class="ny-seal-year">${year}</text>
    </svg>`;
  }

  function tickNewYear() {
    const card = document.querySelector(".ny-card");
    if (!card || !document.getElementById("section-books")) {
      stopNewYearTimer();
      return;
    }
    const st = nyState();
    if (!st || st.mode !== "countdown") {
      renderSeason();
      return;
    }
    const parts = splitRemaining(st.target);
    ["d", "h", "m", "s"].forEach((k) => {
      const el = card.querySelector(`[data-ny-num="${k}"]`);
      if (!el || el.textContent === parts[k]) return;
      el.textContent = parts[k];
      const cell = el.closest(".ny-cell");
      if (cell) {
        cell.classList.remove("is-ticking");
        void cell.offsetWidth;
        cell.classList.add("is-ticking");
      }
    });
  }

  function renderSeason() {
    const hero = document.querySelector(".home-hero");
    if (!hero) { stopNewYearTimer(); return; }
    const oldTree = document.querySelector(".home-title-en .home-tree");
    if (oldTree) oldTree.remove();
    const st = nyState();
    let card = document.querySelector(".ny-card");
    if (!st) {
      stopNewYearTimer();
      nyRenderedKey = "";
      if (card) card.remove();
      return;
    }
    const t = window.OpenPH.t;
    const lang = document.documentElement.lang || "zh-CN";
    const key = `${st.mode}:${st.year}:${st.day || 0}:${lang}`;

    if (st.mode === "countdown") {
      const p = splitRemaining(st.target);
      const units = [
        { k: "d", v: p.d, l: t("天", "DAYS") },
        { k: "h", v: p.h, l: t("时", "HRS") },
        { k: "m", v: p.m, l: t("分", "MIN") },
        { k: "s", v: p.s, l: t("秒", "SEC"), accent: true }
      ];
      if (!card || nyRenderedKey !== key) {
        const html = `
          <div class="ny-inner">
            <div class="ny-copy">
              <h2 class="ny-title">${t(`距离 ${st.year} 年`, `Countdown to ${st.year}`)}</h2>
              <p class="ny-sub">${t("北京时间 1 月 1 日零点跨年", "Until midnight, 1 January · UTC+8")}</p>
            </div>
            <div class="ny-clock" role="timer" aria-label="${t(`${st.year} 新年倒计时`, `Countdown to ${st.year}`)}">
              ${units.map((u) => `
                <div class="ny-cell${u.accent ? " ny-cell-sec" : ""}">
                  <span class="ny-num" data-ny-num="${u.k}">${u.v}</span>
                  <span class="ny-unit">${u.l}</span>
                </div>`).join("")}
            </div>
            ${nySealSvg(st.year)}
          </div>`;
        if (card) card.innerHTML = html;
        else hero.insertAdjacentHTML("afterend", `<section class="ny-card" aria-live="off">${html}</section>`);
        nyRenderedKey = key;
      } else {
        tickNewYear();
      }
      if (!nyTimer) nyTimer = setInterval(tickNewYear, 1000);
      return;
    }

    stopNewYearTimer();
    const dStr = String(st.day || 1).padStart(2, "0");
    const dayTag = (st.day || 1) === 1 ? t("元旦", "JAN 1") : t("新岁", `JAN ${st.day}`);
    const html = `
      <div class="ny-inner ny-is-greeting">
        <div class="ny-copy">
          <h2 class="ny-title">${t(`${st.year} 新年快乐`, `Happy New Year ${st.year}`)}</h2>
          <p class="ny-sub">${t("新的一年，愿你翻开的每一页都有收获。", "Here’s to a good year ahead, one page at a time.")}</p>
        </div>
        <div class="ny-dateplate" aria-hidden="true">
          <span class="ny-date-num">01 · ${dStr}</span>
          <span class="ny-date-tag">${dayTag} · ${st.year}</span>
        </div>
        ${nySealSvg(st.year)}
      </div>`;
    if (card) card.innerHTML = html;
    else hero.insertAdjacentHTML("afterend", `<section class="ny-card">${html}</section>`);
    nyRenderedKey = key;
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
