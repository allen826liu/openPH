/* ==========================================================================
   OpenPH — Reader card (me.html)
   me.html = my own profile · me.html?u=<userId> = someone else's
   ========================================================================== */

(function () {
  "use strict";

  const O = () => window.OpenPH;
  const t = (zh, en) => window.OpenPH.t(zh, en);
  const esc = (v) => window.OpenPH.esc(v);
  const $ = (id) => document.getElementById(id);

  const KIND = {
    pdf: { zh: "PDF", en: "PDF" },
    image: { zh: "图片", en: "Image" },
    link: { zh: "链接", en: "Link" },
    html: { zh: "交互 HTML", en: "Interactive HTML" },
    markdown: { zh: "Markdown", en: "Markdown" }
  };
  const STAMP = {
    approved: { cls: "stamp-approved", zh: "已上架", en: "LIVE" },
    pending: { cls: "stamp-pending", zh: "审核中", en: "IN REVIEW" },
    rejected: { cls: "stamp-rejected", zh: "未通过", en: "REJECTED" },
    removed: { cls: "stamp-removed", zh: "已撤下", en: "REMOVED" }
  };
  const GRADE = {
    teacher: { zh: "老师", en: "Teacher" },
    alumni: { zh: "校友", en: "Alumni" },
    other: { zh: "其他", en: "Other" }
  };

  let profileUser = null;     // the user shown on the card
  let isSelf = false;
  let items = [];             // materials shown (already scoped to self / approved)
  let loadError = "";
  let statusFilter = "all";
  let loaded = false;
  let loadToken = 0;
  let bound = false;
  let privItems = [];         // own private files
  let privState = "idle";     // idle | loading | ready | error
  let privUsage = null;
  let privToken = 0;

  function show(el, on) {
    if (!el) return;
    el.hidden = !on;
    el.style.display = on ? "" : "none";
  }

  function setCover(el, id) {
    O().coverStyle(id).split(";").forEach((decl) => {
      const i = decl.indexOf(":");
      if (i > 0) el.style.setProperty(decl.slice(0, i).trim(), decl.slice(i + 1).trim());
    });
  }

  function fillAvatar(el, user, size) {
    setCover(el, user.id || "anon");
    const url = window.OpenPHApi && user.avatar ? window.OpenPHApi.avatarUrl(user, size === "xl" ? "" : "100x100") : "";
    if (url) {
      el.innerHTML = `<img src="${esc(url)}" alt="">`;
    } else {
      el.textContent = (Array.from(O().displayName(user))[0] || "?").toUpperCase();
    }
  }

  const dateOnly = (s) => String(s || "").slice(0, 10);

  // A stable 4-digit number from the account's creation time
  function cardNo(user) {
    const ts = Date.parse(String(user.created || "").replace(" ", "T")) || 0;
    return "No. " + String(Math.floor(ts / 60000) % 10000).padStart(4, "0");
  }

  /* ---------- Rendering ---------- */
  function renderCard() {
    const u = profileUser;
    fillAvatar($("me-avatar"), u, "xl");
    $("me-name").textContent = O().displayName(u);
    $("me-card-no").textContent = cardNo(u);

    const tags = [];
    if (u.campus) tags.push(`<span class="tag tag-brand">${t("校内认证", "Verified PH")}</span>`);
    if (u.grade) {
      const g = GRADE[u.grade];
      tags.push(`<span class="tag tag-neutral">${esc(g ? t(g.zh, g.en) : u.grade)}</span>`);
    }
    $("me-tags").innerHTML = tags.join("");

    const bio = $("me-bio");
    if (u.bio) {
      bio.textContent = u.bio;
      bio.classList.remove("is-empty");
    } else {
      bio.textContent = isSelf
        ? t("还没写介绍，点「编辑资料」添一句。", "No bio yet — add one with “Edit profile”.")
        : t("这位读者还没写介绍。", "This reader hasn't written a bio yet.");
      bio.classList.add("is-empty");
    }

    $("me-joined").textContent = dateOnly(u.created) || "—";
    const last = items.length ? dateOnly(items[0].created) : "—";
    $("me-last").textContent = last;

    show($("me-actions"), isSelf);
    show($("me-status-tabs"), isSelf);
  }

  function renderStats() {
    const approved = items.filter((m) => m.status === "approved");
    const pending = items.filter((m) => m.status === "pending");
    const views = approved.reduce((sum, m) => sum + (Number(m.views) || 0), 0);
    const total = isSelf ? items.filter((m) => m.status !== "removed").length : approved.length;
    const set = (k, v) => {
      const el = document.querySelector(`[data-stat="${k}"]`);
      if (el) el.textContent = v;
    };
    set("total", total);
    set("approved", approved.length);
    set("pending", isSelf ? pending.length : "—");
    set("views", views);
  }

  function rowHTML(m) {
    const kind = KIND[m.kind] || KIND.pdf;
    const st = STAMP[m.status] || STAMP.pending;
    const curr = m.curriculum === "general" || m.curriculum === "通用" ? t("通用", "General") : m.curriculum;
    const cover = esc((m.subject || kind.zh).slice(0, 2));
    const title = m.status === "approved"
      ? `<a class="history-title" href="study.html?open=${encodeURIComponent(m.id)}">${esc(m.title)}</a>`
      : `<span class="history-title">${esc(m.title)}</span>`;
    const meta = [
      `<span>${esc(curr)}${m.subject ? " · " + esc(m.subject) : ""}</span>`,
      `<span>${esc(t(kind.zh, kind.en))}</span>`,
      `<span>${esc(dateOnly(m.created))}</span>`
    ];
    if (m.status === "approved") meta.push(`<span>${esc(t(`${m.views || 0} 次翻阅`, `${m.views || 0} views`))}</span>`);
    const note = m.status === "rejected" && m.reject_reason
      ? `<div class="history-note"><span>${t("未通过：", "Rejected: ")}</span>${esc(m.reject_reason)}</div>`
      : "";
    const canRemove = isSelf && (m.status === "approved" || m.status === "pending");
    return `
      <div class="history-row">
        <span class="mini-cover" style="${O().coverStyle(m.id)}" aria-hidden="true">${cover}</span>
        <div class="history-main">
          ${title}
          <div class="history-meta">${meta.join("")}</div>
          ${note}
        </div>
        <div class="history-side">
          <span class="stamp ${st.cls}">${esc(t(st.zh, st.en))}</span>
          ${canRemove ? `<button type="button" class="text-btn" data-remove="${esc(m.id)}">${t("撤下", "Withdraw")}</button>` : ""}
        </div>
      </div>`;
  }

  function renderHistory() {
    const wrap = $("me-history");
    if (!wrap) return;
    if (loadError) {
      wrap.innerHTML = `<div class="history-empty">${esc(loadError)}</div>`;
      return;
    }
    if (!loaded) {
      wrap.innerHTML = `<div class="history-empty">${t("翻找中…", "Looking it up…")}</div>`;
      return;
    }
    const list = isSelf && statusFilter !== "all" ? items.filter((m) => m.status === statusFilter) : items;
    if (!list.length) {
      const msg = !isSelf
        ? t("这位读者还没有上架的资料。", "Nothing shelved by this reader yet.")
        : items.length
          ? t("这一类里还没有资料。", "Nothing in this status.")
          : t("还没有上传过资料。", "You haven't uploaded anything yet.");
      wrap.innerHTML = `<div class="history-empty">${msg}</div>`;
      return;
    }
    wrap.innerHTML = list.map(rowHTML).join("");
  }

  /* ---------- Private files ---------- */
  const MB = 1024 * 1024;
  const fmtSize = (n) => (n >= MB ? (n / MB).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");

  function privRowHTML(m) {
    const kind = KIND[m.kind] || KIND.pdf;
    const meta = [];
    if (m.subject) meta.push(`<span>${esc(m.subject)}</span>`);
    meta.push(`<span>${esc(t(kind.zh, kind.en))}</span>`);
    if (m.size) meta.push(`<span>${esc(fmtSize(m.size))}</span>`);
    meta.push(`<span>${esc(dateOnly(m.created))}</span>`);
    const cover = esc((m.subject || kind.zh).slice(0, 2));
    return `
      <div class="history-row">
        <span class="mini-cover" style="${O().coverStyle(m.id)}" aria-hidden="true">${cover}</span>
        <div class="history-main">
          <button type="button" class="history-title" data-open-private="${esc(m.id)}">${esc(m.title)}</button>
          <div class="history-meta">${meta.join("")}</div>
        </div>
        <div class="history-side">
          <button type="button" class="text-btn" data-delete-private="${esc(m.id)}">${t("删除", "Delete")}</button>
        </div>
      </div>`;
  }

  function renderPrivate() {
    const sec = $("me-private");
    if (!sec) return;
    show(sec, isSelf && !!profileUser);
    if (!isSelf) return;
    const usage = $("me-private-usage");
    usage.textContent = privUsage
      ? t(`已用 ${privUsage.used ? fmtSize(privUsage.used) : "0 MB"} / ${Math.round(privUsage.quota / MB)} MB`, `${privUsage.used ? fmtSize(privUsage.used) : "0 MB"} of ${Math.round(privUsage.quota / MB)} MB used`)
      : "";
    const list = $("me-private-list");
    if (privState === "loading" || privState === "idle") {
      list.innerHTML = `<div class="history-empty">${t("翻找中…", "Looking it up…")}</div>`;
    } else if (privState === "error") {
      list.innerHTML = `<div class="history-empty">${t("私密资料暂时加载不出来，请稍后再试。", "Couldn't load your private files. Please try again later.")}</div>`;
    } else if (!privItems.length) {
      list.innerHTML = `<div class="history-empty">${t("还没有私密资料。上传时选「只有我自己」就会存到这里。", "No private files yet. Choose “Only me” when uploading.")}</div>`;
    } else {
      list.innerHTML = privItems.map(privRowHTML).join("");
    }
  }

  async function loadPrivate() {
    const token = ++privToken;
    privState = "loading";
    renderPrivate();
    try {
      const [rows, usage] = await Promise.all([window.OpenPHApi.privateList(), window.OpenPHApi.privateUsage()]);
      if (token !== privToken) return;
      privItems = rows;
      privUsage = usage;
      privState = "ready";
    } catch {
      if (token !== privToken) return;
      privState = "error";
    }
    renderPrivate();
    if (window.location.hash === "#private") $("me-private").scrollIntoView({ block: "start" });
  }

  async function openPrivate(id) {
    const m = privItems.find((x) => x.id === id);
    if (!m || !window.OpenPHViewer) return;
    const kind = KIND[m.kind] ? m.kind : "pdf";
    const base = {
      title: m.title,
      tags: [t("私密", "Private"), m.subject].concat((Array.isArray(m.tags) ? m.tags : []).map(window.OpenPH.tagLabel)),
      meta: `<span>${esc(t("只有你能看到", "Only you can see this"))}</span><span>${esc(dateOnly(m.created))}</span>`
    };
    const api = window.OpenPHApi;
    if (kind === "link") {
      window.OpenPHViewer.open(Object.assign(base, { kind: "link", url: m.url, newTab: /^https?:\/\//i.test(m.url || "") ? m.url : "" }));
    } else if (kind === "markdown") {
      window.OpenPHViewer.open(Object.assign(base, { kind: "markdown", loadText: () => api.privateText(m) }));
    } else if (kind === "html") {
      window.OpenPHViewer.open(Object.assign(base, { kind: "html", loadHtml: () => api.privateText(m) }));
    } else {
      // pdf / image: download with this account's file token, show from a local blob: URL
      let src;
      try {
        src = await api.privateBlobUrl(m);
      } catch (err) {
        O().showToast(t("打不开这个文件，请稍后再试", "Couldn't open this file. Please try again."));
        return;
      }
      window.OpenPHViewer.open(Object.assign(base, {
        kind, src, newTab: src,
        onClose: () => setTimeout(() => URL.revokeObjectURL(src), 1000)
      }));
    }
  }

  async function deletePrivate(id) {
    const m = privItems.find((x) => x.id === id);
    if (!m) return;
    if (!window.confirm(t(`删除「${m.title}」？删除后无法恢复。`, `Delete “${m.title}”? This can't be undone.`))) return;
    try {
      await window.OpenPHApi.deletePrivate(id);
      O().showToast(t("已删除", "Deleted"));
      loadPrivate();
    } catch (err) {
      O().showToast(window.OpenPHApi.friendlyError(err));
    }
  }

  function renderAll() {
    if (!profileUser) return;
    renderCard();
    renderStats();
    renderHistory();
    renderPrivate();
  }

  /* ---------- Loading ---------- */
  function resetCard() {
    $("me-name").textContent = "";
    $("me-tags").innerHTML = "";
    $("me-bio").textContent = "";
    $("me-avatar").textContent = "";
    $("me-card-no").textContent = "No. ····";
    $("me-joined").textContent = "—";
    $("me-last").textContent = "—";
    document.querySelectorAll("[data-stat]").forEach((el) => { el.textContent = "—"; });
  }

  async function load() {
    const token = ++loadToken;
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get("u");
    const me = window.OpenPHApi ? window.OpenPHApi.currentUser() : null;

    loaded = false;
    loadError = "";
    profileUser = null;
    items = [];
    statusFilter = "all";
    document.querySelectorAll("#me-status-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.status === "all"));

    isSelf = !targetId || (me && targetId === me.id);
    privItems = [];
    privUsage = null;
    privState = "idle";
    privToken++;
    show($("me-private"), false);

    if (!targetId && !me) {
      show($("me-gate"), true);
      show($("me-profile"), false);
      return;
    }
    show($("me-gate"), false);
    show($("me-profile"), true);
    resetCard();
    renderHistory();

    if (!window.OpenPHApi) {
      loadError = t("暂时连不上服务器", "Can't reach the server right now");
      renderHistory();
      return;
    }

    try {
      if (isSelf) {
        profileUser = me;
        renderCard();
        loadPrivate();
        items = await window.OpenPHApi.myMaterials();
      } else {
        profileUser = await window.OpenPHApi.getUser(targetId);
        renderCard();
        items = await window.OpenPHApi.userMaterials(targetId);
      }
      if (token !== loadToken) return;
      loaded = true;
    } catch (err) {
      if (token !== loadToken) return;
      const offline = window.OpenPHApi.isOffline(err);
      loadError = err && err.status === 404 && !isSelf
        ? t("找不到这位读者。", "Reader not found.")
        : offline ? t("暂时连不上服务器", "Can't reach the server right now") : window.OpenPHApi.friendlyError(err);
      if (!profileUser) show($("me-profile"), false);
      if (!profileUser) {
        const gate = $("me-gate");
        gate.querySelector("h2").textContent = loadError;
        gate.querySelector("p").textContent = "";
        gate.querySelector("button").style.display = "none";
        show(gate, true);
        return;
      }
    }
    renderAll();
  }

  /* ---------- Withdraw ---------- */
  async function onRemove(id) {
    const m = items.find((x) => x.id === id);
    if (!m) return;
    if (!window.confirm(t(`确定撤下「${m.title}」吗？撤下后别人就看不到了。`, `Withdraw “${m.title}”? Others won't be able to see it anymore.`))) return;
    try {
      await window.OpenPHApi.removeMaterial(id);
      O().showToast(t("已撤下", "Withdrawn"));
      items = await window.OpenPHApi.myMaterials();
      renderAll();
    } catch (err) {
      O().showToast(window.OpenPHApi.friendlyError(err));
    }
  }

  /* ---------- Edit profile ---------- */
  function updateCounts() {
    document.querySelectorAll("[data-count-for]").forEach((el) => {
      const input = $(el.dataset.countFor);
      if (input) el.textContent = `${input.value.length}/${input.maxLength}`;
    });
  }

  function profileModal(open) {
    const modal = $("profile-modal");
    modal.classList.toggle("open", open);
    modal.setAttribute("aria-hidden", String(!open));
  }

  function openProfileModal() {
    const u = profileUser;
    if (!u || !isSelf) return;
    $("pf-name-in").value = u.name || "";
    $("pf-grade-in").value = u.grade || "";
    $("pf-bio-in").value = u.bio || "";
    $("pf-avatar-in").value = "";
    const prev = $("pf-avatar-preview");
    prev.innerHTML = "";
    fillAvatar(prev, u, "xl");
    const err = $("pf-error");
    err.hidden = true;
    err.textContent = "";
    updateCounts();
    profileModal(true);
    setTimeout(() => $("pf-name-in").focus(), 30);
  }

  async function submitProfile(e) {
    e.preventDefault();
    const err = $("pf-error");
    const showErr = (msg) => { err.textContent = msg; err.hidden = !msg; };
    const name = $("pf-name-in").value.trim();
    if (!name) { showErr(t("昵称不能为空", "Please enter a name")); return; }
    const fd = new FormData();
    fd.append("name", name);
    fd.append("grade", $("pf-grade-in").value);
    fd.append("bio", $("pf-bio-in").value.trim());
    const file = $("pf-avatar-in").files[0];
    if (file) fd.append("avatar", file);

    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    showErr("");
    try {
      const rec = await window.OpenPHApi.updateProfile(fd);
      profileUser = window.OpenPHApi.currentUser() || rec;
      profileModal(false);
      O().showToast(t("已保存", "Saved"));
      renderAll();
    } catch (ex) {
      showErr(window.OpenPHApi.friendlyError(ex));
    } finally {
      btn.disabled = false;
    }
  }

  function onAvatarPicked() {
    const input = $("pf-avatar-in");
    const file = input.files[0];
    const err = $("pf-error");
    err.hidden = true;
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      err.textContent = t("头像只能是 JPG、PNG 或 WebP 图片", "Avatar must be a JPG, PNG or WebP image");
      err.hidden = false;
      input.value = "";
      return;
    }
    if (file.size > 1024 * 1024) {
      err.textContent = t("头像不能超过 1 MB", "Avatar must be 1 MB or smaller");
      err.hidden = false;
      input.value = "";
      return;
    }
    const prev = $("pf-avatar-preview");
    const url = URL.createObjectURL(file);
    prev.innerHTML = `<img src="${esc(url)}" alt="">`;
  }

  /* ---------- Init ---------- */
  function bind() {
    if (bound) return;
    bound = true;

    $("me-status-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-status]");
      if (!btn) return;
      statusFilter = btn.dataset.status;
      document.querySelectorAll("#me-status-tabs button").forEach((b) => b.classList.toggle("active", b === btn));
      renderHistory();
    });

    $("me-history").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove]");
      if (btn) onRemove(btn.dataset.remove);
    });

    $("me-private-list").addEventListener("click", (e) => {
      const open = e.target.closest("[data-open-private]");
      if (open) { openPrivate(open.dataset.openPrivate); return; }
      const del = e.target.closest("[data-delete-private]");
      if (del) deletePrivate(del.dataset.deletePrivate);
    });

    $("btn-edit-profile").addEventListener("click", openProfileModal);
    $("profile-form").addEventListener("submit", submitProfile);
    $("pf-avatar-in").addEventListener("change", onAvatarPicked);

    const modal = $("profile-modal");
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("[data-close-profile]")) profileModal(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") profileModal(false);
    });

    ["pf-name-in", "pf-bio-in"].forEach((id) => $(id).addEventListener("input", updateCounts));

    // Language switch: re-render from what we already have
    document.addEventListener("openph:update", () => { if (loaded) renderAll(); });
    // Login / logout: reload everything
    document.addEventListener("openph:auth", () => load());
  }

  function init() {
    if (!$("me-profile")) return;
    bind();
    load();
  }

  window.OpenPH.registerPage("me", init);
})();
