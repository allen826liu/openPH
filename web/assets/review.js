/* ==========================================================================
   openPH — Review desk (moderators only)
   Pending uploads with one-click approve / reject, preview in the reader window.
   The server enforces who may change status; this page only hides the UI.
   ========================================================================== */

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const O = () => window.OpenPH;
  const API = () => window.OpenPHApi;
  const t = (zh, en) => O().t(zh, en);
  const esc = (v) => O().esc(v);

  const KIND = {
    pdf: { zh: "PDF", en: "PDF" },
    image: { zh: "图片", en: "Image" },
    link: { zh: "链接", en: "Link" },
    html: { zh: "交互 HTML", en: "Interactive HTML" },
    markdown: { zh: "Markdown", en: "Markdown" }
  };
  const QUICK_REASONS = [
    ["和已有资料重复", "Duplicate of an existing item"],
    ["可能有版权问题", "Possible copyright issue"],
    ["信息不全，请补充标题或简介", "Missing title or summary"],
    ["和学习无关", "Not study-related"]
  ];

  let tab = "pending";
  let pending = [];
  let reviewed = [];
  const done = new Map();      // id -> "approved" | "rejected" (handled this visit, kept on screen)
  const busy = new Set();
  let rejectOpen = null;       // id whose reject form is open
  let loaded = false;

  function ago(iso) {
    if (!iso) return "";
    const d = new Date(String(iso).replace(" ", "T"));
    const mins = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
    if (mins < 1) return t("刚刚", "just now");
    if (mins < 60) return t(`${mins} 分钟前`, `${mins} min ago`);
    const h = Math.round(mins / 60);
    if (h < 24) return t(`${h} 小时前`, `${h} h ago`);
    const days = Math.round(h / 24);
    if (days < 30) return t(`${days} 天前`, `${days} d ago`);
    return d.toISOString().slice(0, 10);
  }

  function authorOf(m) {
    const a = (m.expand && m.expand.author) || {};
    return { id: a.id || m.author, name: a.name || t("未设昵称", "No name"), campus: !!a.campus };
  }

  function currOf(m) {
    if (!m.curriculum) return "";
    return m.curriculum === "通用" || m.curriculum === "general" ? t("通用", "General") : m.curriculum;
  }

  function tagsOf(m) {
    return (Array.isArray(m.tags) ? m.tags : []).map(window.OpenPH.tagLabel);
  }

  /* ---------- Gate ---------- */
  function showGate(kind) {
    const gate = $("review-gate");
    $("review-desk").hidden = kind !== null;
    $("review-tally").hidden = kind !== null;
    gate.hidden = kind === null;
    if (kind === null) return;
    const copy = {
      signin: [t("先登录审核员账号", "Sign in with a moderator account"), t("登录后这里会列出等待审核的资料。", "Pending uploads will be listed here once you sign in."), true],
      denied: [t("只有审核员能进入", "Moderators only"), t("你的账号还不是审核员，需要的话请联系管理员开通。", "Your account isn't a moderator. Ask an admin if you need access."), false],
      offline: [t("暂时连不上服务器", "Can't reach the server"), t("后端没有启动，或者网络断了。", "The backend isn't running, or the network is down."), false]
    }[kind];
    $("review-gate-title").textContent = copy[0];
    $("review-gate-text").textContent = copy[1];
    $("review-gate-btn").hidden = !copy[2];
  }

  /* ---------- Rendering ---------- */
  function counts() {
    const waiting = pending.filter((m) => !done.has(m.id)).length;
    $("review-pending-num").textContent = waiting;
    const c = document.querySelector('[data-count="pending"]');
    if (c) c.textContent = waiting ? waiting : "";
    O().refreshReviewBadge();
  }

  function pendingCard(m) {
    const kind = KIND[m.kind] || KIND.pdf;
    const a = authorOf(m);
    const state = done.get(m.id);
    const isBusy = busy.has(m.id);
    const meta = [
      `<span class="review-kind">${esc(t(kind.zh, kind.en))}</span>`,
      currOf(m) ? `<span>${esc(currOf(m))}${m.subject ? " · " + esc(m.subject) : ""}</span>` : "",
      `<span><a href="me.html?u=${encodeURIComponent(a.id)}">${esc(a.name)}</a> <em class="${a.campus ? "is-campus" : "is-outside"}">${a.campus ? t("校内", "PH") : t("校外邮箱", "Outside email")}</em></span>`,
      `<span>${esc(ago(m.created))}</span>`
    ].filter(Boolean).join("");
    const tags = tagsOf(m).map((tg) => `<span class="tag tag-neutral">${esc(tg)}</span>`).join("");

    let side;
    if (state) {
      side = `
        <div class="review-done">
          <span class="stamp ${state === "approved" ? "stamp-approved" : "stamp-rejected"}">${state === "approved" ? t("已通过", "APPROVED") : t("已驳回", "REJECTED")}</span>
          <button type="button" class="text-btn" data-undo="${esc(m.id)}" ${isBusy ? "disabled" : ""}>${t("撤销", "Undo")}</button>
        </div>`;
    } else {
      side = `
        <button type="button" class="btn-approve" data-approve="${esc(m.id)}" ${isBusy ? "disabled" : ""}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
          <span>${t("通过", "Approve")}</span>
        </button>
        <button type="button" class="btn-reject" data-reject="${esc(m.id)}" ${isBusy ? "disabled" : ""}>${t("驳回", "Reject")}</button>`;
    }

    const rejectForm = rejectOpen === m.id && !state ? `
      <div class="review-reject">
        <label for="reject-${esc(m.id)}">${t("驳回理由（上传者能看到）", "Reason (the uploader will see this)")}</label>
        <div class="reason-chips">${QUICK_REASONS.map(([zh, en]) => `<button type="button" class="chip" data-reason="${esc(t(zh, en))}">${esc(t(zh, en))}</button>`).join("")}</div>
        <textarea class="textarea-field" id="reject-${esc(m.id)}" maxlength="500" rows="2" placeholder="${esc(t("写一句原因，方便对方修改后重新上传", "One line so they can fix it and resubmit"))}"></textarea>
        <div class="review-reject-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-reject-cancel>${t("取消", "Cancel")}</button>
          <button type="button" class="btn btn-sm btn-danger" data-reject-confirm="${esc(m.id)}" ${isBusy ? "disabled" : ""}>${t("确认驳回", "Reject")}</button>
        </div>
      </div>` : "";

    return `
      <article class="review-item ${state ? "is-done" : ""}" data-id="${esc(m.id)}">
        <button type="button" class="review-cover mini-cover" style="${O().coverStyle(m.id)}" data-preview="${esc(m.id)}" aria-label="${esc(t("预览", "Preview"))}">${esc(t(kind.zh, kind.en))}</button>
        <div class="review-main">
          <button type="button" class="review-title" data-preview="${esc(m.id)}">${esc(m.title)}</button>
          <div class="review-meta">${meta}</div>
          ${m.summary ? `<p class="review-summary">${esc(m.summary)}</p>` : ""}
          ${m.kind === "link" && m.url ? `<p class="review-url">${esc(m.url)}</p>` : ""}
          ${tags ? `<div class="review-tags">${tags}</div>` : ""}
          <button type="button" class="text-btn review-open" data-preview="${esc(m.id)}">${t("打开预览", "Open preview")} →</button>
        </div>
        <div class="review-side">${side}</div>
        ${rejectForm}
      </article>`;
  }

  function reviewedRow(m) {
    const kind = KIND[m.kind] || KIND.pdf;
    const a = authorOf(m);
    const rv = (m.expand && m.expand.reviewed_by) || {};
    const ok = m.status === "approved";
    return `
      <article class="review-item review-row" data-id="${esc(m.id)}">
        <span class="review-cover mini-cover" style="${O().coverStyle(m.id)}" aria-hidden="true">${esc(t(kind.zh, kind.en))}</span>
        <div class="review-main">
          <button type="button" class="review-title" data-preview="${esc(m.id)}">${esc(m.title)}</button>
          <div class="review-meta">
            <span>${esc(a.name)}</span>
            <span>${t("审核人", "by")} ${esc(rv.name || "—")}</span>
            <span>${esc(ago(m.reviewed_at))}</span>
          </div>
          ${!ok && m.reject_reason ? `<p class="review-summary">${t("理由：", "Reason: ")}${esc(m.reject_reason)}</p>` : ""}
        </div>
        <div class="review-side">
          <div class="review-done">
            <span class="stamp ${ok ? "stamp-approved" : "stamp-rejected"}">${ok ? t("已通过", "APPROVED") : t("已驳回", "REJECTED")}</span>
            <button type="button" class="text-btn" data-reopen="${esc(m.id)}" ${busy.has(m.id) ? "disabled" : ""}>${t("退回待审核", "Back to queue")}</button>
          </div>
        </div>
      </article>`;
  }

  function render() {
    if (!loaded) return;
    counts();
    document.querySelectorAll("#review-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    if (O().syncSegmented) O().syncSegmented($("review-tabs"), false);
    const list = $("review-list");
    if (tab === "pending") {
      list.innerHTML = pending.length
        ? pending.map(pendingCard).join("")
        : `<div class="lib-empty"><p>${t("没有待审核的资料。", "Nothing waiting for review.")}</p></div>`;
      if (rejectOpen) {
        const ta = $(`reject-${rejectOpen}`);
        if (ta && document.activeElement !== ta) ta.focus();
      }
    } else {
      list.innerHTML = reviewed.length
        ? reviewed.map(reviewedRow).join("")
        : `<div class="lib-empty"><p>${t("还没有处理过的资料。", "Nothing reviewed yet.")}</p></div>`;
    }
  }

  /* ---------- Actions ---------- */
  function find(id) {
    return pending.find((m) => m.id === id) || reviewed.find((m) => m.id === id);
  }

  function setStatus(id, status, reason) {
    if (busy.has(id)) return Promise.resolve(false);
    busy.add(id);
    render();
    return API().reviewMaterial(id, status, reason)
      .then((rec) => {
        const m = find(id);
        if (m) Object.assign(m, { status: rec.status, reject_reason: rec.reject_reason, reviewed_at: rec.reviewed_at });
        return true;
      })
      .catch((err) => { O().showToast(API().friendlyError(err)); return false; })
      .finally(() => { busy.delete(id); });
  }

  function approve(id) {
    return setStatus(id, "approved").then((ok) => {
      if (!ok) return render();
      done.set(id, "approved");
      if (rejectOpen === id) rejectOpen = null;
      O().showToast(t("已通过，资料已上架", "Approved — it's live now"));
      render();
    });
  }

  function reject(id) {
    const ta = $(`reject-${id}`);
    const reason = ta ? ta.value.trim() : "";
    if (!reason) {
      O().showToast(t("写一句驳回理由", "Add a short reason"));
      if (ta) ta.focus();
      return;
    }
    setStatus(id, "rejected", reason).then((ok) => {
      if (!ok) return render();
      done.set(id, "rejected");
      rejectOpen = null;
      O().showToast(t("已驳回", "Rejected"));
      render();
    });
  }

  function undo(id) {
    setStatus(id, "pending").then((ok) => {
      if (ok) done.delete(id);
      render();
    });
  }

  function reopen(id) {
    setStatus(id, "pending").then((ok) => {
      if (ok) {
        done.delete(id);
        const m = reviewed.find((x) => x.id === id);
        reviewed = reviewed.filter((x) => x.id !== id);
        if (m && !pending.some((x) => x.id === id)) pending.push(m);
        O().showToast(t("已退回待审核", "Moved back to the queue"));
      }
      render();
    });
  }

  function preview(id) {
    const m = find(id);
    if (!m || !window.OpenPHViewer) return;
    const api = API();
    const kind = KIND[m.kind] || KIND.pdf;
    const a = authorOf(m);
    const fileUrl = api.fileUrl(m);
    const o = {
      title: m.title,
      tags: [t(kind.zh, kind.en), currOf(m), m.subject].concat(tagsOf(m)),
      meta: `<a href="me.html?u=${encodeURIComponent(a.id)}">${esc(a.name)}</a><span>${esc(ago(m.created))}</span>${m.summary ? `<span class="viewer-note" title="${esc(m.summary)}">${esc(m.summary)}</span>` : ""}`,
      kind: m.kind
    };
    if (m.kind === "pdf" || m.kind === "image") Object.assign(o, { src: fileUrl, newTab: fileUrl });
    else if (m.kind === "link") Object.assign(o, { url: m.url, newTab: /^https?:\/\//i.test(m.url || "") ? m.url : "" });
    else if (m.kind === "html") o.loadHtml = () => fetch(fileUrl).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); });
    else if (m.kind === "markdown") o.loadText = () => fetch(fileUrl).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); });

    const waiting = m.status === "pending" && !done.has(m.id);
    o.actions = waiting ? [
      { label: t("驳回", "Reject"), cls: "btn btn-sm btn-reject-sm", onClick: () => {
        window.OpenPHViewer.close();
        tab = "pending";
        rejectOpen = id;
        render();
        const card = document.querySelector(`.review-item[data-id="${CSS.escape(id)}"]`);
        if (card) card.scrollIntoView({ block: "center", behavior: "smooth" });
      } },
      { label: `✓ ${t("通过", "Approve")}`, cls: "btn btn-sm btn-approve-sm", onClick: () => {
        window.OpenPHViewer.close();
        approve(id);
      } }
    ] : [];
    window.OpenPHViewer.open(o);
  }

  /* ---------- Load ---------- */
  function load() {
    const api = API();
    if (!api) { showGate("offline"); return; }
    const me = api.currentUser();
    if (!me) { showGate("signin"); return; }
    if (!api.isModerator()) { showGate("denied"); return; }
    showGate(null);
    $("review-list").innerHTML = `<div class="lib-empty"><p>${t("加载中…", "Loading…")}</p></div>`;
    Promise.all([api.listPending(), api.listReviewed()])
      .then(([p, r]) => {
        pending = p;
        reviewed = r;
        done.clear();
        loaded = true;
        render();
      })
      .catch((err) => {
        if (api.isOffline(err)) showGate("offline");
        else $("review-list").innerHTML = `<div class="lib-empty"><p>${esc(api.friendlyError(err))}</p></div>`;
      });
  }

  function bind() {
    $("review-tabs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-tab]");
      if (!b) return;
      tab = b.dataset.tab;
      if (tab === "done") {
        // Show this visit's decisions at the top of "recently reviewed"
        API().listReviewed().then((r) => { reviewed = r; render(); }).catch(() => {});
      }
      render();
    });
    $("review-refresh").addEventListener("click", load);

    $("review-list").addEventListener("click", (e) => {
      const el = (sel) => e.target.closest(sel);
      let x;
      if ((x = el("[data-approve]"))) return approve(x.dataset.approve);
      if ((x = el("[data-reject]"))) { rejectOpen = rejectOpen === x.dataset.reject ? null : x.dataset.reject; return render(); }
      if ((x = el("[data-reject-cancel]"))) { rejectOpen = null; return render(); }
      if ((x = el("[data-reject-confirm]"))) return reject(x.dataset.rejectConfirm);
      if ((x = el("[data-reason]"))) {
        const ta = x.closest(".review-reject").querySelector("textarea");
        ta.value = x.dataset.reason;
        ta.focus();
        return;
      }
      if ((x = el("[data-undo]"))) return undo(x.dataset.undo);
      if ((x = el("[data-reopen]"))) return reopen(x.dataset.reopen);
      if ((x = el("[data-preview]"))) return preview(x.dataset.preview);
    });

    document.addEventListener("openph:update", () => { if (loaded) render(); });
    document.addEventListener("openph:auth", () => { loaded = false; load(); });
  }

  function init() {
    if (!$("review-list")) return;
    bind();
    load();
  }

  window.OpenPH.registerPage("review", init);
})();
