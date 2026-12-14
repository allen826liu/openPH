/* ==========================================================================
   openPH — Usage stats (moderators only)
   Reads /api/openph/stats; the server refuses anyone who isn't a moderator.
   ========================================================================== */

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const O = () => window.OpenPH;
  const API = () => window.OpenPHApi;
  const t = (zh, en) => O().t(zh, en);
  const esc = (v) => O().esc(v);

  // 事件名 → 显示名。没列出的直接显示事件名。
  const LABELS = {
    "page:home": ["首页", "Home"],
    "page:study": ["资料页", "Study"],
    "page:tools": ["工具页", "Tools"],
    "page:clubs": ["社团页", "Clubs"],
    "page:board": ["意见页", "Feedback"],
    "page:impact": ["Impact 页", "Impact"],
    "page:me": ["我的借阅证", "Reader card"],
    "page:upload": ["上传页", "Upload"],
    "page:review": ["审核台", "Review desk"],
    "page:stats": ["统计页", "Stats"],
    "page:admins": ["管理审核员", "Moderators"],
    "page:other": ["其他页面（含 404）", "Other (incl. 404)"],
    "tool:gpa": ["GPA 计算", "GPA calculator"],
    "tool:gpa.copy": ["GPA · 复制结果", "GPA · copy result"],
    "tool:final": ["期末保分", "Final grade"],
    "tool:ap": ["AP 估分", "AP score"],
    "tool:ap.copy": ["AP · 复制结果", "AP · copy result"],
    "tool:ddl": ["DDL", "Deadlines"],
    "tool:mistakes": ["错题本", "Mistakes"],
    "study:view.roadmap": ["切到课程路线图", "Roadmap tab"],
    "study:view.library": ["切到资料库", "Resources tab"],
    "study:view.sheets": ["切到速查卡", "Cheat sheets tab"],
    "res:open": ["打开外链资源", "Opened an external link"],
    "material:view.pdf": ["在阅读器看 PDF", "Viewed a PDF"],
    "material:view.image": ["在阅读器看图片", "Viewed an image"],
    "material:view.link": ["在阅读器看链接", "Viewed a link"],
    "material:view.html": ["在阅读器看 HTML", "Viewed HTML"],
    "material:view.markdown": ["在阅读器看 Markdown", "Viewed Markdown"],
    "search:query": ["用了搜索", "Searched"],
    "search:empty": ["搜索没结果", "Search with no results"],
    "auth:code": ["发了登录验证码", "Requested a sign-in code"],
    "auth:login": ["登录成功", "Signed in"],
    "tree:plant.local": ["种了一棵个人树（没登录，存在本机）", "Planted a personal tree (no sign-in, this device)"],
    "tree:plant.account": ["种了一棵个人树（已登录）", "Planted a personal tree (signed in)"],
    "tree:hang": ["在个人树上留言", "Left a note on a personal tree"],
    "upload:submit": ["提交资料", "Submitted an upload"],
    "board:vote": ["许愿池投票", "Voted on a wish"],
    "board:post": ["提交意见", "Posted feedback"]
  };

  const GROUPS = [
    { id: "page", zh: "页面", en: "Pages", test: (k) => k.startsWith("page:") },
    { id: "tool", zh: "工具", en: "Tools", test: (k) => k.startsWith("tool:") },
    { id: "course", zh: "课程路线图：选了哪门课", en: "Roadmap: courses picked", test: (k) => k.startsWith("study:course.") },
    { id: "study", zh: "资料", en: "Study", test: (k) => /^(study|res|material):/.test(k) },
    { id: "other", zh: "其他", en: "Other", test: () => true }
  ];

  let days = 7;
  let data = null;

  function label(key) {
    const l = LABELS[key];
    if (l) return t(l[0], l[1]);
    if (key.startsWith("study:course.")) {
      const id = key.slice("study:course.".length);
      const c = ((window.OPENPH_STUDY || {}).courses || []).find((x) => String(x.id).toLowerCase() === id);
      return c ? c.name : id;
    }
    return key;
  }

  function showGate(kind) {
    $("stats-body").hidden = kind !== null;
    $("stats-range").hidden = kind !== null;
    $("stats-gate").hidden = kind === null;
    if (kind === null) return;
    const copy = {
      signin: [t("先登录审核员账号", "Sign in with a moderator account"), t("统计只给审核员看。", "Stats are for moderators only."), true],
      denied: [t("只有审核员能看", "Moderators only"), t("你的账号还不是审核员，需要的话请联系管理员开通。", "Your account isn't a moderator. Ask an admin if you need access."), false],
      offline: [t("暂时连不上服务器", "Can't reach the server"), t("后端没有启动，或者网络断了。", "The backend isn't running, or the network is down."), false]
    }[kind];
    $("stats-gate-title").textContent = copy[0];
    $("stats-gate-text").textContent = copy[1];
    $("stats-gate-btn").hidden = !copy[2];
  }

  function tableHTML(rows) {
    const max = Math.max(1, ...rows.map((r) => r.users));
    return `<div class="stats-table" role="table">
      <div class="stats-row stats-row-head" role="row">
        <span role="columnheader">${t("名称", "Name")}</span>
        <span role="columnheader" class="num">${t("人数", "People")}</span>
        <span role="columnheader" class="num">${t("次数", "Times")}</span>
      </div>
      ${rows.map((r) => `<div class="stats-row" role="row">
        <span role="cell" class="stats-name">
          <span class="stats-bar" style="width:${Math.round((r.users / max) * 100)}%" aria-hidden="true"></span>
          <span class="stats-label" title="${esc(r.key)}">${esc(label(r.key))}</span>
        </span>
        <span role="cell" class="num">${r.users}</span>
        <span role="cell" class="num">${r.hits}</span>
      </div>`).join("")}
    </div>`;
  }

  function dailyHTML(series) {
    if (series.length < 2) return "";
    const max = Math.max(1, ...series.map((d) => d.users));
    return `<section class="stats-section">
      <h2>${t("每天的人数", "People per day")}</h2>
      <div class="stats-daily">
        ${series.map((d) => `<div class="stats-day" title="${esc(d.day)}：${d.users} ${t("人", "people")}，${d.views} ${t("次页面浏览", "page views")}">
          <span class="stats-day-num">${d.users}</span>
          <span class="stats-day-bar" style="height:${Math.max(4, Math.round((d.users / max) * 100))}%"></span>
          <span class="stats-day-date">${esc(d.day.slice(5))}</span>
        </div>`).join("")}
      </div>
    </section>`;
  }

  // 个人圣诞树：服务端只给总数，不带树名、主人或留言内容
  function treesHTML(tr) {
    if (!tr) return "";
    const range = data.days === 1 ? t("今天", "today") : t(`这 ${data.days} 天`, `last ${data.days} days`);
    const kpi = (n, zh, en, add) => `<div class="stats-kpi"><span class="stats-kpi-num">${n}</span><span class="stats-kpi-label">${t(zh, en)}${add != null ? `<span class="stats-kpi-add">${range} +${add}</span>` : ""}</span></div>`;
    return `<section class="stats-section">
      <h2>${t("个人圣诞树", "Personal trees")}</h2>
      <div class="stats-kpis stats-kpis-sm">
        ${kpi(tr.trees, "棵树", "trees", tr.trees_new)}
        ${kpi(tr.letters, "条留言", "notes", tr.letters_new)}
        ${kpi(tr.with_letters, "棵收到过留言", "with notes")}
      </div>
      <p class="stats-note">${t("全部是累计数，不含已撤下的留言。", "Running totals; notes taken down are not counted.")}</p>
    </section>`;
  }

  function render() {
    const body = $("stats-body");
    if (!data) return;
    const views = data.events.filter((e) => e.key.startsWith("page:")).reduce((n, e) => n + e.hits, 0);
    if (!data.events.length) {
      body.innerHTML = `<div class="lib-empty"><p>${t("这段时间还没有记录。", "Nothing recorded in this period yet.")}</p></div>${treesHTML(data.trees)}${optOutHTML()}`;
      return;
    }
    const left = data.events.slice();
    const sections = GROUPS.map((g) => {
      const rows = [];
      for (let i = left.length - 1; i >= 0; i--) if (g.test(left[i].key)) rows.unshift(left.splice(i, 1)[0]);
      return rows.length ? `<section class="stats-section"><h2>${esc(t(g.zh, g.en))}</h2>${tableHTML(rows)}</section>` : "";
    }).join("");

    body.innerHTML = `
      <div class="stats-kpis">
        <div class="stats-kpi"><span class="stats-kpi-num">${data.users}</span><span class="stats-kpi-label">${t("人用过", "people")}</span></div>
        <div class="stats-kpi"><span class="stats-kpi-num">${views}</span><span class="stats-kpi-label">${t("次页面浏览", "page views")}</span></div>
        <p class="stats-range-note">${esc(data.from)} – ${esc(data.to)}</p>
      </div>
      ${dailyHTML(data.daily)}
      ${treesHTML(data.trees)}
      ${sections}
      <p class="stats-note stats-body-note">${t(
        "「人数」是这段时间里用过的不同浏览器数，同一个人换设备、换浏览器或清缓存会算成多个人，所以只能看趋势，不是准确人数。页面浏览要停留 3 秒或者有操作才记；爬虫、自动化浏览器和标记为团队的浏览器不计。工具一栏的「次数」是打开工具页后动手用过的次数（同一次打开只算一次）。",
        "“People” counts distinct browsers: one person on two devices counts twice, so read it as a trend. A page view counts after 3 seconds or an interaction; bots, automated browsers and browsers marked as team are skipped. For tools, “times” counts visits where the tool was actually used (once per visit)."
      )}</p>
      ${optOutHTML()}`;
  }

  // 团队成员自己的浏览器不计入统计（只存在这台设备的浏览器里）
  function optOutHTML() {
    const off = O().statsOptedOut();
    return `<div class="stats-optout">
      <p class="stats-note">${off
        ? t("这个浏览器已标记为团队成员，不计入统计。", "This browser is marked as team and isn't counted.")
        : t("这个浏览器目前会被计入统计。团队成员测试时请标记一下，免得把自己算进去。", "This browser is counted. Team members should mark theirs so testing doesn't inflate the numbers.")}</p>
      <button type="button" class="btn btn-secondary btn-sm" data-stats-optout>${off
        ? t("恢复计入", "Count this browser again")
        : t("这个浏览器不计入统计", "Don't count this browser")}</button>
      <p class="stats-note">${t(
        "不是审核员的团队成员：在任意页面地址后加 ?nostats=1 打开一次就行（?nostats=0 恢复）。",
        "Team members without moderator access: open any page once with ?nostats=1 (?nostats=0 to undo)."
      )}</p>
    </div>`;
  }

  function load() {
    const api = API();
    if (!api) { showGate("offline"); return; }
    if (!api.currentUser()) { showGate("signin"); return; }
    if (!api.isModerator()) { showGate("denied"); return; }
    showGate(null);
    $("stats-body").innerHTML = `<div class="lib-empty"><p>${t("加载中…", "Loading…")}</p></div>`;
    api.pb.send("/api/openph/stats", { query: { days }, requestKey: null })
      .then((res) => { data = res; render(); })
      .catch((err) => {
        if (api.isOffline(err)) showGate("offline");
        else if (err && err.status === 403) showGate("denied");
        else $("stats-body").innerHTML = `<div class="lib-empty"><p>${esc(api.friendlyError(err))}</p></div>`;
      });
  }

  function init() {
    if (!$("stats-body")) return;
    $("stats-range").addEventListener("click", (e) => {
      const b = e.target.closest("[data-days]");
      if (!b) return;
      days = Number(b.dataset.days);
      $("stats-range").querySelectorAll("[data-days]").forEach((x) => x.classList.toggle("active", x === b));
      O().syncSegmented($("stats-range"));
      load();
    });
    $("stats-body").addEventListener("click", (e) => {
      if (!e.target.closest("[data-stats-optout]")) return;
      O().setStatsOptOut(!O().statsOptedOut());
      render();
    });
    document.addEventListener("openph:update", render);
    document.addEventListener("openph:auth", load);
    load();
  }

  window.OpenPH.registerPage("stats", init);
})();
