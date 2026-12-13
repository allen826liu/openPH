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

  /* ---------- Tree drawing ---------- */
  // Silhouette: four tiers, each a trapezoid (top y, bottom y, half-width at top and bottom), centred on x = 200
  const TIERS = [
    [40, 120, 0, 62],
    [120, 210, 40, 100],
    [210, 310, 72, 140],
    [310, 410, 106, 172]
  ];
  const CX = 200;

  function halfWidth(y) {
    for (const [y0, y1, w0, w1] of TIERS) {
      if (y >= y0 && y <= y1) return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
    }
    return 0;
  }

  // Ornament slots inside the silhouette, in a fixed shuffled order so new notes spread over the tree
  const SLOTS = (function () {
    const pts = [];
    let row = 0;
    for (let y = 92; y <= 396; y += 30, row++) {
      const hw = halfWidth(y) - 16;
      if (hw <= 0) continue;
      const off = row % 2 ? 17 : 0;
      for (let x = CX - Math.floor((hw + off) / 34) * 34 + off; x <= CX + hw; x += 34) {
        if (Math.abs(x - CX) <= hw) pts.push([x, y]);
      }
    }
    let seed = 20261225;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = pts.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pts[i], pts[j]] = [pts[j], pts[i]];
    }
    return pts;
  })();

  // Outline of the four tiers: down the right side, then back up the left
  function silhouette() {
    const right = [[CX, TIERS[0][0]]];
    TIERS.forEach(([, y1, , w1], i) => {
      right.push([CX + w1, y1]);
      if (i < TIERS.length - 1) right.push([CX + TIERS[i + 1][2], y1]);
    });
    const left = right.slice(1).reverse().map(([x, y]) => [2 * CX - x, y]);
    return right.concat(left).map((p) => p.join(",")).join(" ");
  }

  function noteLabel(n) {
    return `${n.text} — ${author(n)}`;
  }

  function renderTree() {
    const svg = $("tree-art");
    if (!svg) return;
    // Oldest of the shown notes takes the first slot, so a new note adds a ball without moving the others
    const shown = visible().slice(0, SLOTS.length).reverse();
    const ornaments = shown.map((n, i) => {
      const [x, y] = SLOTS[i];
      const c = COLORS.some((k) => k.id === n.color) ? n.color : "red";
      return `
        <g class="orn orn-${c}${mine.has(n.id) ? " is-mine" : ""}${n.id === activeId ? " is-active" : ""}" data-note="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(noteLabel(n))}">
          <line class="orn-string" x1="${x}" y1="${y - 17}" x2="${x}" y2="${y - 11}"/>
          <rect class="orn-cap" x="${x - 3.5}" y="${y - 13}" width="7" height="4" rx="1"/>
          ${mine.has(n.id) ? `<circle class="orn-ring" cx="${x}" cy="${y}" r="14.5"/>` : ""}
          <circle class="orn-ball" cx="${x}" cy="${y}" r="10"/>
          <path class="orn-shine" d="M${x - 5} ${y - 2} a6 6 0 0 1 4 -5"/>
        </g>`;
    }).join("");
    svg.innerHTML = `
      <line class="tree-ground" x1="40" y1="444" x2="360" y2="444"/>
      <rect class="tree-trunk" x="182" y="408" width="36" height="36" rx="2"/>
      <polygon class="tree-body" points="${silhouette()}"/>
      <path class="tree-star" d="M200 12 L205.9 24.4 L219 25.8 L209.2 34.6 L212 47.6 L200 40.8 L188 47.6 L190.8 34.6 L181 25.8 L194.1 24.4 Z"/>
      ${ornaments}`;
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
