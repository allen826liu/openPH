/* ==========================================================================
   OpenPH — personal Christmas trees (mytree.html)
     mytree.html          your own tree: plant it, share the link / QR code,
                          read the notes from 25 December, delete or report them
     mytree.html?t=<code> someone's tree: hang a note without signing in
   Notes stay sealed (wrapped ornaments) until 25 December; only the owner can
   read them. A visitor's own notes are remembered on their device.
   Backend: backend/pb_hooks/mytree.pb.js (my_trees, tree_letters).
   ========================================================================== */

(function () {
  "use strict";

  const t = (zh, en) => window.OpenPH.t(zh, en);
  const esc = (v) => window.OpenPH.esc(v);
  const $ = (id) => document.getElementById(id);
  const api = () => window.OpenPHApi;
  const ART = () => window.OpenPHTreeArt;

  const MAX_LEN = 100;
  const SENT_KEY = "openph_v2_letters"; // { [code]: [{ id, text, color, at }] } — notes this device hung
  const COLORS = [
    { id: "red", zh: "红", en: "Red" },
    { id: "gold", zh: "金", en: "Gold" },
    { id: "blue", zh: "蓝", en: "Blue" },
    { id: "coral", zh: "珊瑚", en: "Coral" },
    { id: "cream", zh: "奶白", en: "Cream" }
  ];

  let mode = "owner";      // owner | visit
  let code = "";           // ?t= of the tree being visited
  let state = "loading";   // loading | ready | error | missing
  let data = null;         // owner: /api/openph/mytree ; visit: /api/openph/trees/{code}
  let activeId = null;
  let color = "red";
  let bound = false;
  let busy = false;
  let loadToken = 0;

  /* ---------- Notes this device hung ---------- */
  function sentAll() {
    try { return JSON.parse(localStorage.getItem(SENT_KEY) || "{}") || {}; } catch { return {}; }
  }
  const sentFor = (c) => sentAll()[c] || [];
  function remember(c, item) {
    const all = sentAll();
    all[c] = [item].concat(all[c] || []).slice(0, 50);
    try { localStorage.setItem(SENT_KEY, JSON.stringify(all)); } catch { /* storage full or blocked */ }
  }

  /* ---------- Helpers ---------- */
  const shareUrl = () => `${location.origin}/mytree.html?t=${encodeURIComponent(data.tree.slug)}`;
  const day = (s) => String(s || "").slice(5, 10);
  const balls = () => (mode === "owner" ? (data && data.letters) || [] : (data && data.balls) || []);
  const revealed = () => !!(data && data.revealed);
  const sentIds = () => new Set(sentFor(code).map((x) => x.id));
  const letterOf = (id) => balls().find((x) => x.id === id);

  function qrSVG(text) {
    if (typeof window.qrcode !== "function") return "";
    const qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: t("分享二维码", "Share QR code") });
  }

  /* ---------- Tree ---------- */
  function renderTree() {
    const svg = $("tree-art");
    if (!svg) return;
    const { slots, ornament, paint } = ART();
    const mineSet = mode === "visit" ? sentIds() : new Set();
    const shown = balls().slice(-slots.length); // oldest first, so new ones don't move old ones
    paint(svg, shown.map((b, i) => ornament({
      id: b.id, color: b.color, x: slots[i][0], y: slots[i][1],
      label: t("一个彩球", "An ornament"),
      mine: mineSet.has(b.id),
      active: b.id === activeId,
      wrapped: !revealed()
    })).join(""));
  }

  /* ---------- Popover ---------- */
  function popHTML(id) {
    const b = letterOf(id);
    if (!b) return "";
    if (mode === "owner") {
      if (!revealed()) return `<p class="tree-pop-text">${t("还没到拆开的时候", "Not yet")}</p><div class="tree-pop-meta"><span>${t("12 月 25 日拆开", "Opens on 25 December")}</span></div>`;
      return `<p class="tree-pop-text">${esc(b.text)}</p>
        <div class="tree-pop-meta"><span>${esc(b.from_name || t("匿名", "Anonymous"))}</span><span>${esc(day(b.created))}</span></div>
        <div class="tree-pop-actions">${letterActions(b)}</div>`;
    }
    const mine = sentFor(code).find((x) => x.id === id);
    if (mine) return `<p class="tree-pop-text">${esc(mine.text)}</p><div class="tree-pop-meta"><span>${t("你挂的", "Yours")}</span><span>${t("只有你和树的主人能看到", "Only you and the owner can read it")}</span></div>`;
    return `<p class="tree-pop-text">${t("别人挂的一句话", "Someone's note")}</p><div class="tree-pop-meta"><span>${t("只有树的主人能看", "Only the owner can read it")}</span></div>`;
  }

  function showPop(id) {
    const pop = $("tree-pop");
    const g = document.querySelector(`#tree-art [data-note="${CSS.escape(id)}"]`);
    const html = popHTML(id);
    if (!g || !html) { hidePop(); return; }
    activeId = id;
    document.querySelectorAll("#tree-art .orn").forEach((o) => o.classList.toggle("is-active", o === g));
    pop.innerHTML = html;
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
    document.querySelectorAll("#mt-side [data-pick]").forEach((li) => li.classList.toggle("is-active", li.dataset.pick === id));
  }

  function hidePop() {
    activeId = null;
    const pop = $("tree-pop");
    if (pop) pop.hidden = true;
    document.querySelectorAll("#tree-art .orn.is-active, #mt-side .is-active").forEach((o) => o.classList.remove("is-active"));
  }

  function letterActions(b) {
    return `<button type="button" class="text-btn" data-del-letter="${esc(b.id)}">${t("删除", "Delete")}</button>` +
      (b.reported
        ? `<span class="mt-reported">${t("已举报", "Reported")}</span>`
        : `<button type="button" class="text-btn danger" data-report-letter="${esc(b.id)}">${t("举报", "Report")}</button>`);
  }

  /* ---------- Side column ---------- */
  const countLine = (n) => t(`已挂 ${n} 个彩球`, `${n} ornament${n === 1 ? "" : "s"}`);
  const revealLine = () => (revealed()
    ? t("已经拆开了，点彩球或下面的列表看留言。", "They're open. Tap an ornament or the list below.")
    : t("12 月 25 日拆开。在那之前，谁都只能看到有几个彩球。", "They open on 25 December. Until then everyone only sees how many there are."));

  function setHead(title, sub) {
    $("mt-title").textContent = title;
    $("mt-sub").textContent = sub || "";
    document.title = `${title} · OpenPH`;
  }

  // Where the tree is kept: this device only (not signed in) or the account (signed in)
  function saveNote(local, planted) {
    return local
      ? `<div class="mt-save is-local">
          <p>${planted
            ? t("这棵树只保存在这台设备的这个浏览器里，换设备、换浏览器或清除浏览器数据就看不到了。", "This tree is kept in this browser on this device only: another device, another browser or clearing browser data loses it.")
            : t("不登录也能种。树只保存在这台设备的这个浏览器里，换设备、换浏览器或清除浏览器数据就看不到了。", "No sign-in needed. The tree is kept in this browser on this device only: another device, another browser or clearing browser data loses it.")}</p>
          <p>${planted
            ? t("登录后会绑到你的账号上，换设备登录也能看。", "Sign in to move it onto your account and see it on any device.")
            : t("登录后，树跟着账号走，换设备登录也能看。", "Signed in, the tree follows your account to any device.")} <button type="button" class="link-btn" data-mt-login>${t("登录", "Sign in")}</button></p>
        </div>`
      : `<p class="mt-save">${t("已登录：树跟着账号走，换设备登录也能看。", "Signed in: the tree follows your account to any device.")}</p>`;
  }

  function plantFormHTML(user) {
    const name = user ? user.name : "";
    return `
        <p class="tree-count">${t("种一棵自己的树", "Plant your tree")}</p>
        <p class="tree-note">${t("种好以后会得到一个链接和二维码，发给朋友就行。朋友不用登录就能留言，内容只有你能看，12 月 25 日拆开。", "You'll get a link and a QR code to send to friends. They don't need to sign in; only you can read the notes, from 25 December.")}</p>
        <form class="mt-plant" id="mt-plant">
          <label class="tree-field-label" for="mt-plant-in">${t("给树起个名字（可不填）", "Name your tree (optional)")}</label>
          <input class="input-field" id="mt-plant-in" maxlength="20" autocomplete="off" placeholder="${esc(t(`${name || "我"}的圣诞树`, `${name || "My"}'s tree`))}">
          <div class="mt-actions"><button type="submit" class="btn btn-primary btn-sm" id="mt-plant-btn">${t("种下去", "Plant it")}</button></div>
        </form>
        ${saveNote(!user)}`;
  }

  function ownerSide() {
    const side = $("mt-side");
    const user = api() && api().currentUser();
    // No tree yet (signed in or not): the plant form comes first on phones, above the tree
    $("tree-stage").parentNode.classList.toggle("mt-plant-first", !user || !data.tree);
    if (!user && !data.tree) {
      setHead(t("我的圣诞树", "My Christmas tree"), t("种一棵自己的树，朋友扫码给你挂一句话", "Plant your own tree; friends scan to hang a note"));
      side.innerHTML = plantFormHTML(null) + `
        <p class="tree-note"><a href="tree.html">${t("先去看看大家的公共树 →", "See everyone's tree →")}</a></p>`;
      return;
    }
    if (!data.tree) {
      setHead(t("我的圣诞树", "My Christmas tree"), t("种一棵自己的树，朋友扫码给你挂一句话", "Plant your own tree; friends scan to hang a note"));
      if (!data.open) {
        side.innerHTML = `<p class="tree-count">${t("今年的活动已经结束", "Closed for this year")}</p><p class="tree-note">${t("明年 12 月再来种一棵吧。", "Come back next December.")}</p>`;
        return;
      }
      side.innerHTML = plantFormHTML(user);
      return;
    }

    const tr = data.tree;
    const list = data.letters || [];
    setHead(tr.title || t("我的圣诞树", "My Christmas tree"), t("把链接或二维码发给朋友，让他们来挂一句话", "Send the link or QR code to friends"));
    const url = shareUrl();
    const rows = revealed() ? list.slice().reverse() : [];
    side.innerHTML = `
      <div class="tree-side-head"><span class="tree-count">${countLine(list.length)}</span></div>
      <p class="tree-note">${revealLine()}</p>

      <div class="mt-share">
        <div class="mt-qr">${qrSVG(url)}</div>
        <div class="mt-share-main">
          <span class="tree-field-label">${t("分享链接", "Share link")}</span>
          <input class="input-field mt-link" id="mt-link" value="${esc(url)}" readonly>
          <div class="mt-actions">
            <button type="button" class="btn btn-primary btn-sm" data-mt-copy>${t("复制链接", "Copy link")}</button>
            ${navigator.share ? `<button type="button" class="btn btn-secondary btn-sm" data-mt-share>${t("分享", "Share")}</button>` : ""}
          </div>
          <p class="field-hint">${t("二维码可以截图发到朋友圈或群里。", "Screenshot the QR code to post it anywhere.")}</p>
        </div>
      </div>

      ${saveNote(tr.local, true)}

      <label class="aside-toggle mt-toggle">
        <input type="checkbox" id="mt-accept" ${tr.accepting ? "checked" : ""}>
        <span>${t("接收新留言（关掉后链接还能打开，但不能再挂）", "Accept new notes (the link still opens when this is off)")}</span>
      </label>

      ${revealed() ? `
        <h2 class="tree-list-title">${t("收到的留言", "Your notes")}</h2>
        <ol class="tree-list">${rows.length ? rows.map((b) => `
          <li class="tree-item" data-pick="${esc(b.id)}" tabindex="0">
            <span class="tree-dot orn-${esc(b.color)}" aria-hidden="true"></span>
            <div class="tree-item-main">
              <p class="tree-item-text">${esc(b.text)}</p>
              <div class="tree-pop-meta"><span>${esc(b.from_name || t("匿名", "Anonymous"))}</span><span>${esc(day(b.created))}</span></div>
            </div>
            <div class="tree-item-actions">${letterActions(b)}</div>
          </li>`).join("") : `<li class="tree-empty">${t("还没有人留言，把链接发出去吧。", "No notes yet. Send your link around.")}</li>`}</ol>
        <p class="field-hint">${t("举报后审核员会看到这条留言并处理；删除只是从你的树上拿掉。", "Reporting sends the note to moderators; deleting just takes it off your tree.")}</p>` : ""}

      <p class="tree-note mt-foot"><a href="tree.html">${t("大家的公共树 →", "Everyone's tree →")}</a></p>`;
  }

  function visitSide() {
    const side = $("mt-side");
    $("tree-stage").parentNode.classList.remove("mt-plant-first");
    if (state === "missing") {
      setHead(t("找不到这棵树", "Tree not found"), "");
      side.innerHTML = `<p class="tree-note">${t("链接可能不完整，找发给你的人再要一次吧。", "The link may be incomplete. Ask whoever sent it for it again.")}</p>
        <p class="tree-note"><a href="mytree.html">${t("种一棵自己的树 →", "Plant your own tree →")}</a></p>`;
      return;
    }
    const n = balls().length;
    setHead(data.title || t("一棵圣诞树", "A Christmas tree"), t("给树的主人挂一句话，不用登录", "Hang a note for the owner. No sign-in needed"));
    const canHang = data.open && data.accepting;
    const mine = sentFor(code);
    const ids = new Set(balls().map((b) => b.id));
    side.innerHTML = `
      <div class="tree-side-head">
        <span class="tree-count">${countLine(n)}</span>
        ${canHang ? `<button type="button" class="btn btn-primary btn-sm" data-mt-hang>${t("挂一句话", "Hang a note")}</button>` : ""}
      </div>
      <p class="tree-note">${!data.open ? t("今年的活动已经结束了。", "Closed for this year.")
        : !data.accepting ? t("树的主人暂时不收留言了。", "The owner isn't taking notes right now.")
        : t("只有树的主人能看到内容，12 月 25 日拆开。每人每天最多给这棵树挂 3 句。", "Only the owner can read them, from 25 December. Up to 3 a day per person.")}</p>
      ${mine.length ? `
        <h2 class="tree-list-title">${t("你挂的（只在这台设备上能看到）", "Yours (on this device only)")}</h2>
        <ol class="tree-list">${mine.map((m) => `
          <li class="tree-item${ids.has(m.id) ? "" : " is-removed"}"${ids.has(m.id) ? ` data-pick="${esc(m.id)}" tabindex="0"` : ""}>
            <span class="tree-dot orn-${esc(m.color)}" aria-hidden="true"></span>
            <div class="tree-item-main">
              <p class="tree-item-text">${esc(m.text)}</p>
              <div class="tree-pop-meta"><span>${esc(day(m.at))}</span>${ids.has(m.id) ? "" : `<span>${t("已被拿掉", "Taken down")}</span>`}</div>
            </div>
          </li>`).join("")}</ol>` : ""}
      <p class="tree-note mt-foot"><a href="mytree.html">${t("也种一棵自己的树 →", "Plant your own tree →")}</a></p>`;
  }

  function renderSide() {
    const side = $("mt-side");
    if (!side) return;
    if (state === "loading") { side.innerHTML = `<p class="tree-note">${t("正在把树搬出来…", "Bringing the tree out…")}</p>`; return; }
    if (state === "error") { side.innerHTML = `<p class="tree-note">${t("暂时连不上服务器，稍后再来看看。", "Can't reach the server right now. Check back later.")}</p>`; return; }
    if (mode === "owner") ownerSide();
    else visitSide();
  }

  function renderAll() {
    renderTree();
    renderSide();
    if (activeId && letterOf(activeId)) showPop(activeId);
    else hidePop();
  }

  /* ---------- Data ---------- */
  async function load() {
    const token = ++loadToken;
    if (!api()) { state = "error"; renderAll(); return; }
    try {
      if (mode === "visit") {
        const d = await api().treeByLink(code);
        if (token !== loadToken) return;
        if (d.mine) { mode = "owner"; history.replaceState(null, "", "mytree.html"); return load(); }
        data = d;
      } else {
        if (api().currentUser()) {
          // Signed in with a tree planted on this device before: move it onto the account
          const c = api().treeKey() ? await api().claimTree().catch(() => null) : null;
          if (c && c.claimed) window.OpenPH.showToast(t("这台设备上的树已经绑到你的账号了", "Your tree from this device is now on your account"));
          if (c && c.reason === "has_tree") window.OpenPH.showToast(t("这个账号已经有一棵树了；这台设备上种的那棵退出登录后还能看到", "This account already has a tree; the one planted on this device shows when you sign out"));
          data = await api().myTree();
        } else {
          data = api().treeKey() ? await api().myTree() : { tree: null };
        }
        if (token !== loadToken) return;
      }
      state = "ready";
    } catch (err) {
      if (token !== loadToken) return;
      state = err && err.status === 404 ? "missing" : "error";
      if (state === "missing") data = { balls: [] };
    }
    renderAll();
  }

  async function plant(e) {
    e.preventDefault();
    await plantNow($("mt-plant-in").value.trim());
  }

  async function plantNow(title) {
    if (busy) return;
    busy = true;
    if ($("mt-plant-btn")) $("mt-plant-btn").disabled = true;
    try {
      const r = await api().plantTree(title);
      window.OpenPH.track(r && r.key ? "tree:plant.local" : "tree:plant.account");
      window.OpenPH.showToast(t("种好了，把链接发给朋友吧", "Planted. Send your link to friends"));
      await load();
      // On phones the share link sits below the tree: bring it into view
      if (window.matchMedia("(max-width: 860px)").matches) $("mt-side").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      window.OpenPH.showToast(api().friendlyError(err));
      if ($("mt-plant-btn")) $("mt-plant-btn").disabled = false;
    } finally {
      busy = false;
    }
  }

  async function copyLink() {
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const el = $("mt-link");
      el.select();
      document.execCommand("copy");
    }
    window.OpenPH.showToast(t("链接已复制", "Link copied"));
  }

  async function setAccepting(on) {
    try {
      await api().updateMyTree({ accepting: on });
      data.tree.accepting = on;
      window.OpenPH.showToast(on ? t("已打开留言", "Notes on") : t("已暂停留言", "Notes paused"));
    } catch (err) {
      window.OpenPH.showToast(api().friendlyError(err));
      renderSide();
    }
  }

  async function deleteLetter(id) {
    if (!window.confirm(t("从你的树上删掉这句话？删掉后不能恢复。", "Delete this note from your tree? This can't be undone."))) return;
    try {
      await api().deleteLetter(id);
      window.OpenPH.showToast(t("已删除", "Deleted"));
      hidePop();
      load();
    } catch (err) {
      window.OpenPH.showToast(api().friendlyError(err));
    }
  }

  async function reportLetter(id) {
    if (!window.confirm(t("举报这句话？审核员会看到它的内容。", "Report this note? Moderators will see what it says."))) return;
    try {
      await api().reportLetter(id);
      const b = letterOf(id);
      if (b) b.reported = true;
      window.OpenPH.showToast(t("已举报，审核员会处理", "Reported. Moderators will take a look"));
      renderAll();
    } catch (err) {
      window.OpenPH.showToast(api().friendlyError(err));
    }
  }

  /* ---------- Hang form (visitors) ---------- */
  function renderColors() {
    $("mt-colors").innerHTML = COLORS.map((c) => `
      <button type="button" class="tree-swatch orn-${c.id}${c.id === color ? " active" : ""}" data-color="${c.id}" role="radio" aria-checked="${c.id === color}" aria-label="${esc(t(c.zh, c.en))}"></button>`).join("");
  }
  function formError(msg) {
    const el = $("mt-error");
    el.textContent = msg || "";
    el.hidden = !msg;
  }
  const updateCount = () => { $("mt-text-count").textContent = `${Array.from($("mt-text-in").value).length}/${MAX_LEN}`; };

  function openForm() {
    formError("");
    renderColors();
    updateCount();
    const modal = $("mt-modal");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    setTimeout(() => $("mt-text-in").focus(), 50);
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const text = $("mt-text-in").value.replace(/\s+/g, " ").trim();
    const from = $("mt-from-in").value.replace(/\s+/g, " ").trim();
    if (!text) { formError(t("写点什么再挂上去吧", "Write something first")); return; }
    if (Array.from(text).length > MAX_LEN) { formError(t(`最多 ${MAX_LEN} 个字`, `${MAX_LEN} characters at most`)); return; }
    busy = true;
    $("mt-submit").disabled = true;
    try {
      const rec = await api().hangLetter(code, { text, from_name: from, color });
      remember(code, { id: rec.id, text, color, at: new Date().toISOString() });
      window.OpenPH.track("tree:hang");
      window.OpenPH.closeModal("mt-modal");
      $("mt-text-in").value = "";
      window.OpenPH.showToast(t("挂上去了", "It's on the tree"));
      await load();
      showPop(rec.id);
    } catch (err) {
      formError(api().friendlyError(err));
    } finally {
      busy = false;
      $("mt-submit").disabled = false;
    }
  }

  /* ---------- Init ---------- */
  function bindPage() {
    const side = $("mt-side");
    side.addEventListener("click", (e) => {
      const el = e.target.closest("[data-mt-login], [data-mt-copy], [data-mt-share], [data-mt-hang], [data-del-letter], [data-report-letter], [data-pick]");
      if (!el) return;
      if (el.matches("[data-mt-login]")) window.OpenPH.openAuthModal(() => load());
      else if (el.matches("[data-mt-copy]")) copyLink();
      else if (el.matches("[data-mt-share]")) navigator.share({ title: data.tree.title || t("我的圣诞树", "My Christmas tree"), text: t("来我的圣诞树上挂一句话", "Hang a note on my Christmas tree"), url: shareUrl() }).catch(() => {});
      else if (el.matches("[data-mt-hang]")) openForm();
      else if (el.dataset.delLetter) deleteLetter(el.dataset.delLetter);
      else if (el.dataset.reportLetter) reportLetter(el.dataset.reportLetter);
      else if (el.dataset.pick) { e.stopPropagation(); $("tree-stage").scrollIntoView({ block: "nearest", behavior: "smooth" }); showPop(el.dataset.pick); }
    });
    side.addEventListener("submit", (e) => { if (e.target.id === "mt-plant") plant(e); });
    side.addEventListener("change", (e) => { if (e.target.id === "mt-accept") setAccepting(e.target.checked); });
    side.addEventListener("focusin", (e) => { if (e.target.id === "mt-link") e.target.select(); });

    $("mt-form").addEventListener("submit", submit);
    $("mt-text-in").addEventListener("input", () => { updateCount(); formError(""); });
    $("mt-colors").addEventListener("click", (e) => {
      const b = e.target.closest("[data-color]");
      if (!b) return;
      color = b.dataset.color;
      renderColors();
    });
    const modal = $("mt-modal");
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("[data-close-mt]")) window.OpenPH.closeModal("mt-modal");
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
    $("tree-pop").addEventListener("click", (e) => {
      e.stopPropagation();
      const el = e.target.closest("[data-del-letter], [data-report-letter]");
      if (!el) return;
      if (el.dataset.delLetter) deleteLetter(el.dataset.delLetter);
      else reportLetter(el.dataset.reportLetter);
    });
  }

  function bindGlobal() {
    if (bound) return;
    bound = true;
    document.addEventListener("click", (e) => {
      if (document.body.dataset.page !== "mytree") return;
      if (activeId && !e.target.closest("#tree-pop")) hidePop();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("tree-pop")) hidePop(); });
    window.addEventListener("resize", () => { if (activeId && $("tree-pop")) showPop(activeId); });
    document.addEventListener("openph:auth", () => { if (document.body.dataset.page === "mytree") { if (code) mode = "visit"; load(); } });
  }

  function init() {
    if (!$("tree-art")) return;
    code = (new URLSearchParams(location.search).get("t") || "").trim().toLowerCase();
    mode = /^[a-z0-9]{8,16}$/.test(code) ? "visit" : "owner";
    if (!/^[a-z0-9]{8,16}$/.test(code)) code = "";
    bindGlobal();
    bindPage();
    window.OpenPH.setActiveRender(renderAll);
    state = "loading";
    data = null;
    activeId = null;
    renderAll();
    load();
  }

  window.OpenPH.registerPage("mytree", init);
})();
