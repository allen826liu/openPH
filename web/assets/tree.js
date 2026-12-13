/* ==========================================================================
   OpenPH — Christmas tree notes (tree.html)
   Each note is an ornament on the tree; the full list sits beside it.
   Backend: backend/pb_hooks/tree.pb.js (collection tree_notes).
   ========================================================================== */

(function () {
  "use strict";

  const t = (zh, en) => window.OpenPH.t(zh, en);
  const esc = (v) => window.OpenPH.esc(v);
  const $ = (id) => document.getElementById(id);
  const api = () => window.OpenPHApi;

  const MAX_LEN = 80;
  const COLORS = [
    { id: "red", zh: "红", en: "Red" },
    { id: "gold", zh: "金", en: "Gold" },
    { id: "blue", zh: "蓝", en: "Blue" },
    { id: "coral", zh: "珊瑚", en: "Coral" },
    { id: "cream", zh: "奶白", en: "Cream" }
  ];

  let notes = [];          // newest first; moderators also get removed ones
  let mine = new Set();
  let open = false;
  let state = "loading";   // loading | ready | error
  let activeId = null;
  let color = "red";
  let bound = false;
  let loadToken = 0;
  let submitting = false;

  const visible = () => notes.filter((n) => n.status === "visible");
  const isMod = () => !!(api() && api().isModerator());

  /* ---------- Tree drawing ----------
     Four overlapping tiers (apex y, hem y, half-width at the hem), drawn bottom-up so each tier's
     scalloped hem lies over the one below. Everything is inked with the same stroke as the home covers. */
  const CX = 200;
  const TIERS = [
    [36, 138, 72],
    [82, 222, 114],
    [146, 312, 150],
    [222, 398, 182]
  ];

  const f1 = (n) => Math.round(n * 10) / 10;

  // Half-width of the foliage at height y (widest tier covering that height)
  function halfWidth(y) {
    let w = 0;
    for (const [top, hem, hw] of TIERS) {
      if (y >= top && y <= hem) w = Math.max(w, (hw * (y - top)) / (hem - top));
    }
    return w;
  }

  // A small, stable pseudo-random number in [0, 1) for a string
  function hash01(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return ((h >>> 0) % 1000) / 1000;
  }

  // Ornament slots inside the foliage, in a fixed shuffled order so new notes spread over the tree
  const SLOTS = (function () {
    const pts = [];
    let row = 0;
    for (let y = 104; y <= 384; y += 28, row++) {
      const hw = halfWidth(y) - 20;
      if (hw <= 0) continue;
      const off = row % 2 ? 16 : 0;
      for (let x = CX - Math.floor((hw + off) / 32) * 32 + off; x <= CX + hw; x += 32) {
        if (Math.abs(x - CX) <= hw) pts.push([x, y]);
      }
    }
    let seed = 20261225;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = pts.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pts[i], pts[j]] = [pts[j], pts[i]];
    }
    return pts.slice(0, 60);
  })();

  function tierPath([top, hem, hw]) {
    const n = Math.max(3, Math.round((2 * hw) / 34));
    const step = (2 * hw) / n;
    // sides bow inwards a little, like branches drooping under their own weight
    let d = `M${CX} ${top} C${f1(CX + hw * 0.28)} ${f1(top + (hem - top) * 0.42)} ${f1(CX + hw * 0.72)} ${f1(hem - (hem - top) * 0.22)} ${f1(CX + hw + 6)} ${f1(hem + 3)}`;
    for (let i = 0; i < n; i++) {
      const x0 = CX + hw - i * step + (i === 0 ? 6 : 0);
      const x1 = CX + hw - (i + 1) * step - (i === n - 1 ? 6 : 0);
      const dip = i === 0 || i === n - 1 ? 7 : 10;
      d += ` Q${f1((x0 + x1) / 2)} ${f1(hem + dip + 4)} ${f1(x1)} ${f1(hem + (i === n - 1 ? 3 : 0))}`;
    }
    d += ` C${f1(CX - hw * 0.72)} ${f1(hem - (hem - top) * 0.22)} ${f1(CX - hw * 0.28)} ${f1(top + (hem - top) * 0.42)} ${CX} ${top} Z`;
    // needle ticks just above each scallop
    let ticks = "";
    for (let i = 0; i < n; i++) {
      const mx = CX + hw - (i + 0.5) * step;
      ticks += ` M${f1(mx - 5)} ${f1(hem - 3)} q5 4 10 0`;
    }
    return { body: d, ticks };
  }

  // Points along a quadratic curve, for the string of lights
  function quadPoints(p0, c, p1, count) {
    const out = [];
    for (let i = 1; i < count; i++) {
      const u = i / count;
      const x = (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * c[0] + u * u * p1[0];
      const y = (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * c[1] + u * u * p1[1];
      out.push([f1(x), f1(y)]);
    }
    return out;
  }

  const SCENERY = (function () {
    const tiers = TIERS.slice().reverse().map((tier, i) => {
      const { body, ticks } = tierPath(tier);
      return `<path class="tree-tier tier-${TIERS.length - 1 - i}" d="${body}"/><path class="tree-ticks" d="${ticks}"/>`;
    }).join("");

    // Lights: one sagging string across each of the lower three tiers
    const LIGHT_COLORS = ["gold", "red", "cream", "blue"];
    let lights = "";
    let k = 0;
    [[1, 0.42, 0.78], [2, 0.38, 0.8], [3, 0.4, 0.82]].forEach(([ti, a, b]) => {
      const [top, hem, hw] = TIERS[ti];
      const yA = top + (hem - top) * a;
      const yB = top + (hem - top) * b;
      const p0 = [CX - halfWidth(yA) + 8, yA];
      const p1 = [CX + halfWidth(yB) - 8, yB];
      const c = [CX - hw * 0.05, Math.max(yA, yB) + 26];
      lights += `<path class="tree-wire" d="M${f1(p0[0])} ${f1(p0[1])} Q${f1(c[0])} ${f1(c[1])} ${f1(p1[0])} ${f1(p1[1])}"/>`;
      quadPoints(p0, c, p1, 9).forEach(([x, y]) => {
        lights += `<circle class="tree-light light-${LIGHT_COLORS[k % 4]}" cx="${x}" cy="${y}" r="3.4" style="animation-delay:${(k * 0.37) % 2.6}s"/>`;
        k++;
      });
    });

    const sparkle = (x, y, r) => `<path class="tree-sparkle" d="M${x} ${y - r} L${x} ${y + r} M${x - r} ${y} L${x + r} ${y} M${f1(x - r * 0.55)} ${f1(y - r * 0.55)} L${f1(x + r * 0.55)} ${f1(y + r * 0.55)} M${f1(x - r * 0.55)} ${f1(y + r * 0.55)} L${f1(x + r * 0.55)} ${f1(y - r * 0.55)}"/>`;

    return `
      <g class="tree-sparkles">${sparkle(66, 92, 6)}${sparkle(338, 70, 5)}${sparkle(352, 196, 4)}${sparkle(44, 236, 4)}${sparkle(312, 128, 3)}</g>
      <line class="tree-ground" x1="24" y1="446" x2="376" y2="446"/>
      <rect class="tree-trunk" x="186" y="396" width="28" height="18"/>
      <g class="tree-pot">
        <path class="pot-body" d="M168 420 L232 420 L225 446 L175 446 Z"/>
        <rect class="pot-rim" x="162" y="408" width="76" height="13" rx="2"/>
      </g>
      <g class="tree-gift gift-a">
        <rect x="58" y="406" width="54" height="40" rx="2"/><rect class="gift-lid" x="54" y="398" width="62" height="12" rx="2"/>
        <path class="gift-ribbon" d="M85 398 V446"/><path class="gift-bow" d="M85 398 C74 384 66 394 85 398 C104 394 96 384 85 398 Z"/>
      </g>
      <g class="tree-gift gift-b">
        <rect x="112" y="424" width="34" height="22" rx="2"/><path class="gift-ribbon" d="M112 434 H146 M129 424 V446"/>
      </g>
      <g class="tree-gift gift-c">
        <rect x="282" y="414" width="48" height="32" rx="2"/><rect class="gift-lid" x="278" y="407" width="56" height="10" rx="2"/>
        <path class="gift-ribbon" d="M306 407 V446"/><path class="gift-bow" d="M306 407 C297 395 290 403 306 407 C322 403 315 395 306 407 Z"/>
      </g>
      ${tiers}
      <g class="tree-lights">${lights}</g>
      <g class="tree-top">
        <path class="star-rays" d="M200 4 V-2 M222 16 L228 12 M178 16 L172 12 M226 38 L232 40 M174 38 L168 40"/>
        <path class="tree-star" d="M200 9 L206.2 22.4 L220.8 24 L210 34 L213 48.4 L200 41.2 L187 48.4 L190 34 L179.2 24 L193.8 22.4 Z"/>
      </g>`;
  })();

  function noteLabel(n) {
    return `${n.text} — ${author(n)}`;
  }

  function ornamentHTML(n, x, y) {
    const c = COLORS.some((k) => k.id === n.color) ? n.color : "red";
    const h = hash01(n.id);
    const r = f1(9.5 + h * 2);           // a little size variety
    const drop = Math.round(8 + h * 8);   // hook length: some hang lower than others
    const by = y + drop - 8;              // ball centre
    const striped = h > 0.62;
    const own = mine.has(n.id);
    return `
      <g class="orn orn-${c}${own ? " is-mine" : ""}${n.id === activeId ? " is-active" : ""}" data-note="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(noteLabel(n))}" style="transform-origin:${x}px ${y - 10}px">
        <path class="orn-string" d="M${x} ${y - 10} V${f1(by - r - 3)}"/>
        <rect class="orn-cap" x="${f1(x - 3.5)}" y="${f1(by - r - 4)}" width="7" height="5" rx="1"/>
        ${own ? `<circle class="orn-ring" cx="${x}" cy="${by}" r="${f1(r + 4.5)}"/>` : ""}
        <circle class="orn-ball" cx="${x}" cy="${by}" r="${r}"/>
        ${striped ? `<path class="orn-band" d="M${f1(x - r + 1)} ${f1(by + 1)} Q${x} ${f1(by + 5)} ${f1(x + r - 1)} ${f1(by + 1)}"/>` : ""}
        <path class="orn-shine" d="M${f1(x - r * 0.55)} ${f1(by - r * 0.1)} A${f1(r * 0.6)} ${f1(r * 0.6)} 0 0 1 ${f1(x - r * 0.05)} ${f1(by - r * 0.62)}"/>
      </g>`;
  }

  function renderTree() {
    const svg = $("tree-art");
    if (!svg) return;
    // Oldest of the shown notes takes the first slot, so a new note adds a ball without moving the others
    const shown = visible().slice(0, SLOTS.length).reverse();
    svg.innerHTML = SCENERY + `<g class="tree-ornaments">${shown.map((n, i) => ornamentHTML(n, SLOTS[i][0], SLOTS[i][1])).join("")}</g>`;
  }

  /* ---------- Popover ---------- */
  function author(n) {
    if (n.anonymous) return t("匿名", "Anonymous");
    return n.display_name || t("PH 同学", "A PH student");
  }
  const day = (s) => String(s || "").slice(5, 10);

  function actionsHTML(n) {
    const out = [];
    if (mine.has(n.id)) out.push(`<button type="button" class="text-btn" data-del-note="${esc(n.id)}">${t("删除", "Delete")}</button>`);
    if (isMod()) {
      out.push(n.status === "removed"
        ? `<button type="button" class="text-btn" data-mod-note="${esc(n.id)}" data-to="visible">${t("恢复", "Restore")}</button>`
        : `<button type="button" class="text-btn danger" data-mod-note="${esc(n.id)}" data-to="removed">${t("撤下", "Remove")}</button>`);
    }
    return out.join("");
  }

  function showPop(id) {
    const pop = $("tree-pop");
    const n = notes.find((x) => x.id === id);
    const g = document.querySelector(`#tree-art [data-note="${CSS.escape(id)}"]`);
    if (!n || !g) { hidePop(); return; }
    activeId = id;
    document.querySelectorAll("#tree-art .orn").forEach((o) => o.classList.toggle("is-active", o === g));
    const acts = actionsHTML(n);
    pop.innerHTML = `
      <p class="tree-pop-text"></p>
      <div class="tree-pop-meta"><span>${esc(author(n))}</span><span>${esc(day(n.created))}</span></div>
      ${acts ? `<div class="tree-pop-actions">${acts}</div>` : ""}`;
    pop.querySelector(".tree-pop-text").textContent = n.text;
    pop.hidden = false;
    const stage = $("tree-stage").getBoundingClientRect();
    const b = g.querySelector(".orn-ball").getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    let left = b.left - stage.left + b.width / 2 - w / 2;
    left = Math.max(4, Math.min(stage.width - w - 4, left));
    let top = b.top - stage.top - h - 10;
    if (top < 4) top = b.bottom - stage.top + 10;
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
    document.querySelectorAll("#tree-list [data-pick]").forEach((li) => li.classList.toggle("is-active", li.dataset.pick === id));
  }

  function hidePop() {
    activeId = null;
    const pop = $("tree-pop");
    if (pop) pop.hidden = true;
    document.querySelectorAll("#tree-art .orn.is-active, #tree-list .is-active").forEach((o) => o.classList.remove("is-active"));
  }

  /* ---------- Side column ---------- */
  function renderSide() {
    const count = visible().length;
    $("tree-count").textContent = state === "ready" ? t(`已挂 ${count} 句`, `${count} note${count === 1 ? "" : "s"} hung`) : "";
    const btn = $("btn-hang");
    btn.hidden = !open || state !== "ready";
    btn.style.display = btn.hidden ? "none" : "";

    const noteEl = $("tree-state-note");
    if (state === "loading") noteEl.textContent = t("正在把树搬出来…", "Bringing the tree out…");
    else if (state === "error") noteEl.textContent = t("暂时连不上服务器，稍后再来看看。", "Can't reach the server right now. Check back later.");
    else if (!open) noteEl.textContent = t("今年的留言已经结束，树会一直留在这里。", "This year's notes are closed. The tree stays up for you to read.");
    else if (count > SLOTS.length) noteEl.textContent = t(`树上挂着最新的 ${SLOTS.length} 句，全部留言在下面。`, `The tree shows the newest ${SLOTS.length}; every note is listed below.`);
    else noteEl.textContent = t("登录后就能挂，每人每天 3 句，开放到 1 月 1 日。", "Sign in to hang one. Up to 3 a day, open until 1 January.");

    const list = $("tree-list");
    const rows = isMod() ? notes : visible();
    if (state !== "ready") { list.innerHTML = ""; return; }
    if (!rows.length) {
      list.innerHTML = `<li class="tree-empty">${open ? t("树上还空着，挂第一句吧。", "The tree is bare. Hang the first note.") : t("今年没有人留言。", "Nobody left a note this year.")}</li>`;
      return;
    }
    const onTree = new Set(visible().slice(0, SLOTS.length).map((n) => n.id));
    list.innerHTML = rows.map((n) => {
      const removed = n.status === "removed";
      const acts = actionsHTML(n);
      return `
        <li class="tree-item${removed ? " is-removed" : ""}"${onTree.has(n.id) ? ` data-pick="${esc(n.id)}" tabindex="0"` : ""}>
          <span class="tree-dot orn-${esc(n.color)}" aria-hidden="true"></span>
          <div class="tree-item-main">
            <p class="tree-item-text">${esc(n.text)}</p>
            <div class="tree-pop-meta"><span>${esc(author(n))}</span><span>${esc(day(n.created))}</span>${removed ? `<span class="tree-removed">${t("已撤下", "Removed")}</span>` : ""}${mine.has(n.id) ? `<span>${t("我挂的", "Yours")}</span>` : ""}</div>
          </div>
          ${acts ? `<div class="tree-item-actions">${acts}</div>` : ""}
        </li>`;
    }).join("");
  }

  function renderAll() {
    renderTree();
    renderSide();
    if (activeId && visible().some((n) => n.id === activeId)) showPop(activeId);
    else hidePop();
  }

  /* ---------- Data ---------- */
  async function load() {
    const token = ++loadToken;
    if (!api()) { state = "error"; renderAll(); return; }
    try {
      const [rows, me] = await Promise.all([api().treeList(), api().treeMine()]);
      if (token !== loadToken) return;
      notes = rows;
      mine = new Set(me.ids);
      open = me.open;
      state = "ready";
    } catch {
      if (token !== loadToken) return;
      state = "error";
    }
    renderAll();
  }

  async function removeNote(id) {
    const n = notes.find((x) => x.id === id);
    if (!n || !window.confirm(t("删掉这句留言？删掉后不能恢复。", "Delete this note? This can't be undone."))) return;
    try {
      await api().treeDelete(id);
      window.OpenPH.showToast(t("已删除", "Deleted"));
      hidePop();
      load();
    } catch (err) {
      window.OpenPH.showToast(api().friendlyError(err));
    }
  }

  async function moderate(id, to) {
    try {
      await api().treeModerate(id, to);
      window.OpenPH.showToast(to === "removed" ? t("已撤下", "Removed") : t("已恢复", "Restored"));
      hidePop();
      load();
    } catch (err) {
      window.OpenPH.showToast(api().friendlyError(err));
    }
  }

  /* ---------- Form ---------- */
  function renderColors() {
    $("tree-colors").innerHTML = COLORS.map((c) => `
      <button type="button" class="tree-swatch orn-${c.id}${c.id === color ? " active" : ""}" data-color="${c.id}" role="radio" aria-checked="${c.id === color}" aria-label="${esc(t(c.zh, c.en))}"></button>`).join("");
  }

  function showFormError(msg) {
    const el = $("tree-error");
    el.textContent = msg || "";
    el.hidden = !msg;
  }

  function updateCount() {
    $("tree-text-count").textContent = `${Array.from($("tree-text-in").value).length}/${MAX_LEN}`;
  }

  function openForm() {
    if (!api() || !api().currentUser()) {
      window.OpenPH.openAuthModal(openForm);
      return;
    }
    showFormError("");
    renderColors();
    updateCount();
    const modal = $("tree-modal");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    setTimeout(() => $("tree-text-in").focus(), 50);
  }

  async function submit(e) {
    e.preventDefault();
    if (submitting) return;
    const text = $("tree-text-in").value.replace(/\s+/g, " ").trim();
    if (!text) { showFormError(t("写点什么再挂上去吧", "Write something first")); return; }
    if (Array.from(text).length > MAX_LEN) { showFormError(t(`最多 ${MAX_LEN} 个字`, `${MAX_LEN} characters at most`)); return; }
    submitting = true;
    $("tree-submit").disabled = true;
    try {
      const rec = await api().treeCreate({ text, color, anonymous: $("tree-anon-in").checked });
      window.OpenPH.closeModal("tree-modal");
      $("tree-text-in").value = "";
      window.OpenPH.showToast(t("挂上去了", "It's on the tree"));
      await load();
      if (rec && rec.id) showPop(rec.id);
    } catch (err) {
      showFormError(api().friendlyError(err));
    } finally {
      submitting = false;
      $("tree-submit").disabled = false;
    }
  }

  /* ---------- Init ---------- */
  // Page elements are new after every pjax swap, so these bind on each visit
  function bindPage() {
    $("btn-hang").addEventListener("click", openForm);
    $("tree-form").addEventListener("submit", submit);
    $("tree-text-in").addEventListener("input", () => { updateCount(); showFormError(""); });
    $("tree-colors").addEventListener("click", (e) => {
      const b = e.target.closest("[data-color]");
      if (!b) return;
      color = b.dataset.color;
      renderColors();
    });
    const modal = $("tree-modal");
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("[data-close-tree]")) window.OpenPH.closeModal("tree-modal");
    });

    const pick = (id) => (activeId === id ? hidePop() : showPop(id));
    $("tree-art").addEventListener("click", (e) => {
      const g = e.target.closest("[data-note]");
      if (g) { e.stopPropagation(); pick(g.dataset.note); }
    });
    $("tree-art").addEventListener("keydown", (e) => {
      const g = e.target.closest("[data-note]");
      if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(g.dataset.note); }
    });
    $("tree-list").addEventListener("click", (e) => {
      const act = e.target.closest("[data-del-note], [data-mod-note]");
      if (act) {
        if (act.dataset.delNote) removeNote(act.dataset.delNote);
        else moderate(act.dataset.modNote, act.dataset.to);
        return;
      }
      const li = e.target.closest("[data-pick]");
      if (li) {
        $("tree-stage").scrollIntoView({ block: "nearest", behavior: "smooth" });
        showPop(li.dataset.pick);
      }
    });
    $("tree-list").addEventListener("keydown", (e) => {
      const li = e.target.closest("[data-pick]");
      if (li && e.key === "Enter") showPop(li.dataset.pick);
    });
    $("tree-pop").addEventListener("click", (e) => {
      e.stopPropagation();
      const act = e.target.closest("[data-del-note], [data-mod-note]");
      if (!act) return;
      if (act.dataset.delNote) removeNote(act.dataset.delNote);
      else moderate(act.dataset.modNote, act.dataset.to);
    });
  }

  // Document-level listeners: once per full page load
  function bindGlobal() {
    if (bound) return;
    bound = true;
    document.addEventListener("click", (e) => {
      if (document.body.dataset.page !== "tree") return;
      if (activeId && !e.target.closest("#tree-pop, #tree-list")) hidePop();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("tree-pop")) hidePop(); });
    window.addEventListener("resize", () => { if (activeId && $("tree-pop")) showPop(activeId); });

    document.addEventListener("openph:auth", () => { if (document.body.dataset.page === "tree") load(); });
  }

  function init() {
    if (!$("tree-art")) return;
    bindGlobal();
    bindPage();
    window.OpenPH.setActiveRender(renderAll);
    state = "loading";
    activeId = null;
    renderAll();
    load();
  }

  window.OpenPH.registerPage("tree", init);
})();
