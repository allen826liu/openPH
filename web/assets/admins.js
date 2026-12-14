/* ==========================================================================
   openPH — Moderators (moderators only)
   Lists moderators and adds / removes them through /api/openph/moderators.
   The server checks everything: only moderators, never your own role.
   ========================================================================== */

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const O = () => window.OpenPH;
  const API = () => window.OpenPHApi;
  const t = (zh, en) => O().t(zh, en);
  const esc = (v) => O().esc(v);

  let data = null;
  let busy = false;

  function showGate(kind) {
    $("admins-body").hidden = kind !== null;
    $("admins-gate").hidden = kind === null;
    if (kind === null) return;
    const copy = {
      signin: [t("先登录审核员账号", "Sign in with a moderator account"), t("只有审核员能管理审核员。", "Only moderators can manage moderators."), true],
      denied: [t("只有审核员能进入", "Moderators only"), t("你的账号还不是审核员，需要的话请联系现有的审核员开通。", "Your account isn't a moderator. Ask an existing moderator to add you."), false],
      offline: [t("暂时连不上服务器", "Can't reach the server"), t("后端没有启动，或者网络断了。", "The backend isn't running, or the network is down."), false]
    }[kind];
    $("admins-gate-title").textContent = copy[0];
    $("admins-gate-text").textContent = copy[1];
    $("admins-gate-btn").hidden = !copy[2];
  }

  function say(text, bad) {
    const el = $("admins-msg");
    el.hidden = !text;
    el.textContent = text || "";
    el.classList.toggle("is-error", !!bad);
  }

  function when(s) {
    const d = new Date(String(s || "").replace(" ", "T"));
    if (isNaN(d)) return "";
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function avatar(u) {
    const api = API();
    if (u.avatar && api && api.pb) {
      const url = `${api.base}/api/files/users/${encodeURIComponent(u.id)}/${encodeURIComponent(u.avatar)}?thumb=100x100`;
      return `<img class="admins-ava" src="${esc(url)}" alt="">`;
    }
    return `<span class="admins-ava admins-ava-empty" aria-hidden="true">${esc((u.name || "?").slice(0, 1))}</span>`;
  }

  function render() {
    if (!data) return;
    const name = (u) => u.name || t("（没设昵称）", "(no name)");
    const rows = data.moderators.map((u) => `<li class="admins-item">
        ${avatar(u)}
        <span class="admins-who">
          <span class="admins-name"><a href="me.html?u=${encodeURIComponent(u.id)}">${esc(name(u))}</a>${u.me ? ` <em class="admins-me">${t("你", "You")}</em>` : ""}</span>
          <span class="admins-email">${esc(u.email)}</span>
        </span>
        ${u.me ? "" : `<button type="button" class="btn btn-secondary btn-sm" data-remove="${esc(u.id)}" data-name="${esc(name(u))}">${t("取消审核员", "Remove")}</button>`}
      </li>`).join("");
    const log = data.log.length
      ? `<section class="stats-section">
          <h2>${t("最近的变动", "Recent changes")}</h2>
          <ul class="admins-log">${data.log.map((l) => `<li>
            <span>${esc(when(l.created))}</span>
            ${esc(l.actor || t("（已注销）", "(deleted)"))} ${l.action === "add" ? t("把", "made") : t("取消了", "removed")}
            <b>${esc(l.target || t("（已注销）", "(deleted)"))}</b>${l.action === "add" ? t(" 设为审核员", " a moderator") : t(" 的审核员", " as moderator")}
          </li>`).join("")}</ul>
        </section>`
      : "";
    $("admins-list").innerHTML = `<section class="stats-section">
        <h2>${t(`现在的审核员（${data.moderators.length} 人）`, `Current moderators (${data.moderators.length})`)}</h2>
        <ul class="admins-items">${rows}</ul>
      </section>${log}`;
  }

  function load() {
    const api = API();
    if (!api) { showGate("offline"); return; }
    if (!api.currentUser()) { showGate("signin"); return; }
    if (!api.isModerator()) { showGate("denied"); return; }
    showGate(null);
    if (!data) $("admins-list").innerHTML = `<div class="lib-empty"><p>${t("加载中…", "Loading…")}</p></div>`;
    api.pb.send("/api/openph/moderators", { requestKey: null })
      .then((res) => { data = res; render(); })
      .catch((err) => {
        if (api.isOffline(err)) showGate("offline");
        else if (err && err.status === 403) showGate("denied");
        else $("admins-list").innerHTML = `<div class="lib-empty"><p>${esc(api.friendlyError(err))}</p></div>`;
      });
  }

  function setRole(target, role) {
    const api = API();
    if (busy || !api) return Promise.resolve(false);
    busy = true;
    say("");
    return api.pb.send("/api/openph/moderators", { method: "POST", body: { target, role }, requestKey: null })
      .then((u) => {
        const n = u.name || t("对方", "They");
        say(role === "moderator"
          ? t(`已把 ${n} 设为审核员。对方刷新页面后就能看到审核台。`, `${n} is now a moderator. They'll see the review desk after a refresh.`)
          : t(`已取消 ${n} 的审核员。`, `${n} is no longer a moderator.`));
        load();
        return true;
      })
      .catch((err) => { say(api.friendlyError(err), true); return false; })
      .finally(() => { busy = false; });
  }

  function init() {
    if (!$("admins-body")) return;
    $("admins-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("admins-target");
      const v = input.value.trim();
      if (!v) return;
      setRole(v, "moderator").then((ok) => { if (ok) input.value = ""; });
    });
    $("admins-list").addEventListener("click", (e) => {
      const b = e.target.closest("[data-remove]");
      if (!b) return;
      if (b.dataset.confirm !== "1") {
        // 点两次才生效，避免误点（不用浏览器弹窗）
        b.dataset.confirm = "1";
        b.textContent = t(`确定取消 ${b.dataset.name}？`, `Remove ${b.dataset.name}?`);
        b.classList.remove("btn-secondary"); b.classList.add("btn-danger");
        return;
      }
      setRole(b.dataset.remove, "user");
    });
    document.addEventListener("openph:update", render);
    document.addEventListener("openph:auth", () => { data = null; load(); });
    load();
  }

  window.OpenPH.registerPage("admins", init);
})();
