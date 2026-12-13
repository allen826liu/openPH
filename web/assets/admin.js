/* ==========================================================================
   openPH — Accounts (admins only)
   Lists every account with email, role and upload count. Admins can change
   someone's role (user / moderator / admin) or delete an account.
   The server refuses anyone who isn't an admin, and refuses changes to
   your own account; this page only mirrors those rules in the UI.
   ========================================================================== */

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const O = () => window.OpenPH;
  const API = () => window.OpenPHApi;
  const t = (zh, en) => O().t(zh, en);
  const esc = (v) => O().esc(v);

  const ROLES = [
    ["user", "普通用户", "Member"],
    ["moderator", "审核员", "Moderator"],
    ["admin", "超级管理员", "Admin"]
  ];
  const roleLabel = (r) => {
    const x = ROLES.find((y) => y[0] === r) || ROLES[0];
    return t(x[1], x[2]);
  };

  let users = [];
  let me = "";
  let query = "";
  let filter = "all";
  const busy = new Set();

  function day(iso) {
    return String(iso || "").slice(0, 10);
  }

  function showGate(kind) {
    $("admin-desk").hidden = kind !== null;
    $("admin-tally").hidden = kind !== null;
    $("admin-gate").hidden = kind === null;
    if (kind === null) return;
    const copy = {
      signin: [t("先登录超级管理员账号", "Sign in with an admin account"), t("账号管理只给超级管理员用。", "Account management is for admins only."), true],
      denied: [t("只有超级管理员能进入", "Admins only"), t("你的账号还不是超级管理员，需要的话请联系现有的超级管理员开通。", "Your account isn't an admin. Ask an existing admin if you need access."), false],
      offline: [t("暂时连不上服务器", "Can't reach the server"), t("后端没有启动，或者网络断了。", "The backend isn't running, or the network is down."), false]
    }[kind];
    $("admin-gate-title").textContent = copy[0];
    $("admin-gate-text").textContent = copy[1];
    $("admin-gate-btn").hidden = !copy[2];
  }

  function visible() {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === "staff" && u.role === "user") return false;
      if (!q) return true;
      return `${u.email} ${u.name}`.toLowerCase().includes(q);
    });
  }

  function rowHTML(u) {
    const self = u.id === me;
    const lock = self || busy.has(u.id);
    const badges = [
      self ? `<span class="tag tag-brand">${t("你", "You")}</span>` : "",
      u.role !== "user" ? `<span class="tag admin-role-tag admin-role-${esc(u.role)}">${esc(roleLabel(u.role))}</span>` : "",
      u.campus ? `<span class="tag tag-neutral">${t("校内认证", "Verified PH")}</span>` : ""
    ].join("");
    return `
      <div class="admin-row" data-id="${esc(u.id)}">
        <div class="admin-who">
          <div class="admin-name"><strong>${esc(u.name || t("未设昵称", "No name"))}</strong>${badges}</div>
          <div class="admin-email">${esc(u.email)}</div>
          <div class="admin-meta">${t(`${day(u.created)} 注册 · 上传 ${u.uploads} 份`, `Joined ${day(u.created)} · ${u.uploads} upload${u.uploads === 1 ? "" : "s"}`)}</div>
        </div>
        <div class="admin-actions">
          <select class="select-clean admin-role" data-role-select aria-label="${esc(t("身份", "Role"))}" ${lock ? "disabled" : ""}
            title="${esc(self ? t("不能修改自己的身份", "You can't change your own role") : "")}">
            ${ROLES.map(([v, zh, en]) => `<option value="${v}" ${u.role === v ? "selected" : ""}>${esc(t(zh, en))}</option>`).join("")}
          </select>
          <button type="button" class="text-btn admin-delete" data-delete ${lock ? "disabled" : ""}>${t("删除账号", "Delete")}</button>
        </div>
      </div>`;
  }

  function render() {
    if (!$("admin-list")) return;
    $("admin-total").textContent = users.length;
    const list = visible();
    $("admin-list").innerHTML = list.length
      ? list.map(rowHTML).join("")
      : `<div class="lib-empty"><p>${t("没有符合条件的账号。", "No matching accounts.")}</p></div>`;
  }

  function setRole(id, role, select) {
    const u = users.find((x) => x.id === id);
    if (!u || u.role === role) return;
    const prev = u.role;
    busy.add(id);
    render();
    API().adminSetRole(id, role)
      .then((res) => {
        u.role = res.role;
        O().showToast(t(`已把 ${u.name || u.email} 设为${roleLabel(u.role)}`, `${u.name || u.email} is now ${roleLabel(u.role)}`));
      })
      .catch((err) => {
        u.role = prev;
        O().showToast(API().friendlyError(err));
      })
      .finally(() => { busy.delete(id); render(); });
  }

  function remove(id) {
    const u = users.find((x) => x.id === id);
    if (!u) return;
    const ok = window.confirm(t(
      `确定删除 ${u.email}？\n\n他上传的 ${u.uploads} 份资料和私密资料会一起删掉，不能恢复。`,
      `Delete ${u.email}?\n\nTheir ${u.uploads} upload(s) and private files are deleted too. This can't be undone.`
    ));
    if (!ok) return;
    busy.add(id);
    render();
    API().adminDeleteUser(id)
      .then(() => {
        users = users.filter((x) => x.id !== id);
        O().showToast(t(`已删除 ${u.email}`, `Deleted ${u.email}`));
      })
      .catch((err) => O().showToast(API().friendlyError(err)))
      .finally(() => { busy.delete(id); render(); });
  }

  function load() {
    const api = API();
    if (!api) { showGate("offline"); return; }
    if (!api.currentUser()) { showGate("signin"); return; }
    if (!api.isAdmin()) { showGate("denied"); return; }
    showGate(null);
    $("admin-list").innerHTML = `<div class="lib-empty"><p>${t("加载中…", "Loading…")}</p></div>`;
    api.adminUsers()
      .then((res) => {
        me = res.me;
        users = Array.isArray(res.items) ? res.items : [];
        render();
      })
      .catch((err) => {
        if (api.isOffline(err)) showGate("offline");
        else if (err && err.status === 403) showGate("denied");
        else $("admin-list").innerHTML = `<div class="lib-empty"><p>${esc(api.friendlyError(err))}</p></div>`;
      });
  }

  function init() {
    if (!$("admin-list")) return;
    $("admin-search").addEventListener("input", (e) => { query = e.target.value; render(); });
    $("admin-filter").addEventListener("click", (e) => {
      const b = e.target.closest("[data-role]");
      if (!b) return;
      filter = b.dataset.role;
      $("admin-filter").querySelectorAll("[data-role]").forEach((x) => x.classList.toggle("active", x === b));
      if (O().syncSegmented) O().syncSegmented($("admin-filter"));
      render();
    });
    $("admin-list").addEventListener("change", (e) => {
      const sel = e.target.closest("[data-role-select]");
      if (!sel) return;
      setRole(sel.closest(".admin-row").dataset.id, sel.value, sel);
    });
    $("admin-list").addEventListener("click", (e) => {
      const del = e.target.closest("[data-delete]");
      if (!del || del.disabled) return;
      remove(del.closest(".admin-row").dataset.id);
    });
    document.addEventListener("openph:update", render);
    document.addEventListener("openph:auth", load);
    load();
  }

  window.OpenPH.registerPage("admin", init);
})();
