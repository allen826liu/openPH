/* ==========================================================================
   OpenPH v2.1 — Wish Board Controller (Clean & Restraint)
   ========================================================================== */

(function () {
  "use strict";

  let statusFilter = "all";
  let sortBy = "verified";

  const STATUS_META = {
    open: { cls: "s-open", zh: "待认领", en: "Open" },
    adopted: { cls: "s-adopted", zh: "已立项", en: "Adopted" },
    building: { cls: "s-building", zh: "开发中", en: "Building" },
    shipped: { cls: "s-shipped", zh: "已解决", en: "Shipped" }
  };

  const STAGES = ["open", "adopted", "building", "shipped"];

  function renderPipelineCounts(shownCount) {
    const all = window.OpenPH.getAllWishes();
    document.querySelectorAll("[data-status-count]").forEach((el) => {
      const st = el.dataset.statusCount;
      el.textContent = st === "all" ? all.length : all.filter((w) => w.status === st).length;
    });
    const countEl = document.getElementById("wish-result-count");
    if (countEl) {
      const t = window.OpenPH.t;
      countEl.textContent = t(`共 ${shownCount} 条`, `${shownCount} wish${shownCount === 1 ? "" : "es"}`);
    }
  }

  function progressHTML(status) {
    const reached = STAGES.indexOf(status);
    return `<span class="wish-progress" aria-hidden="true">${STAGES.map((_, i) => `<i class="${i <= reached ? "on" : ""}"></i>`).join("")}</span>`;
  }

  function renderBoard() {
    const listEl = document.getElementById("board-wish-list");
    if (!listEl) return;

    const lang = window.OpenPH.state.lang;
    const t = window.OpenPH.t;

    let items = window.OpenPH.getAllWishes().filter((w) => {
      return statusFilter === "all" || w.status === statusFilter;
    });

    if (sortBy === "verified") {
      items.sort((a, b) => window.OpenPH.getWishCounts(b).verified - window.OpenPH.getWishCounts(a).verified);
    } else if (sortBy === "total") {
      items.sort((a, b) => window.OpenPH.getWishCounts(b).total - window.OpenPH.getWishCounts(a).total);
    }

    renderPipelineCounts(items.length);

    if (!items.length) {
      listEl.innerHTML = `<div class="lib-empty"><p>${statusFilter === "all"
        ? t("许愿池还是空的。提交入口开放后，大家提的意见会显示在这里。", "The wishing well is empty. Once posting opens, everyone's ideas show up here.")
        : t("这一步暂时还没有意见。", "Nothing at this stage yet.")}</p></div>`;
      return;
    }

    listEl.innerHTML = items.map((w) => {
      const counts = window.OpenPH.getWishCounts(w);
      const st = STATUS_META[w.status] || STATUS_META.open;
      const btnCls = counts.userVote === "verified" ? "voted-verified" : (counts.userVote === "anon" ? "voted-anon" : "");
      const copy = w[lang];
      const toolHref = w.linkedToolTab ? `tools.html?tool=${w.linkedToolTab}#workbench` : (w.linkedTool || "");

      return `
        <article class="wish-item" id="${w.id}">
          <div class="vote-col">
            <button type="button" class="vote-btn ${btnCls}" data-vote="${w.id}" aria-pressed="${Boolean(counts.userVote)}" title="${t("总票数", "Total votes")}">
              <span style="font-size:10px;line-height:1">▲</span>
              <span class="vote-num">${counts.total}</span>
            </button>
            ${counts.verified > 0 ? `<span class="vote-split" title="${t("其中校内认证票", "Verified PH votes")}">${t(`认证 ${counts.verified}`, `${counts.verified} verified`)}</span>` : ""}
          </div>

          <div class="wish-body">
            <div class="wish-head-row">
              <h3 class="wish-title">${copy.title}</h3>
              ${toolHref ? `<a class="btn btn-primary btn-xs" href="${toolHref}">${t("打开工具 →", "Open tool →")}</a>` : ""}
            </div>
            <p class="wish-desc">${copy.desc}</p>
            ${copy.statusNote ? `<p class="wish-note"><span>${t("进展", "Progress")}</span>${copy.statusNote}</p>` : ""}
            <div class="wish-meta">
              <span class="wish-stage">${progressHTML(w.status)}<span class="status-dot ${st.cls}">${st[lang]}</span></span>
              <span>${w.grade}</span>
              <span>${w.time[lang]}</span>
            </div>
            ${counts.userVote === "anon" && (window.OPENPH_CONFIG || {}).authEnabled ? `
              <div class="upgrade-nudge">
                <span>${t("已支持 ·", "Supported ·")}</span>
                <button type="button" data-upgrade-auth>${t("登录升级为认证票", "Verify vote")}</button>
              </div>
            ` : ""}
          </div>
        </article>
      `;
    }).join("");

    listEl.querySelectorAll("[data-vote]").forEach((btn) => {
      btn.addEventListener("click", () => { if (window.OpenPH.toggleVote(btn.dataset.vote) && window.OpenPH.state.votes[btn.dataset.vote]) window.OpenPH.track("board:vote"); });
    });
    listEl.querySelectorAll("[data-upgrade-auth]").forEach((btn) => {
      btn.addEventListener("click", () => window.OpenPH.openAuthModal());
    });
  }

  function openSubmitWishModal() {
    const cfg = window.OPENPH_CONFIG || {};
    if (!cfg.wishesBackend) {
      // Wishes aren't stored on the server yet: an in-site post would only live in this browser,
      // so send people to the external form (if any) instead of a local-only mock.
      if (cfg.submitWishUrl) window.open(cfg.submitWishUrl, "_blank", "noopener");
      return;
    }
    if (!window.OpenPH.state.user) {
      window.OpenPH.showToast(window.OpenPH.t("提交需先登录 PH 学校邮箱", "Sign in with PH email to submit"));
      window.OpenPH.openAuthModal(openSubmitWishModal);
      return;
    }
    const modal = document.getElementById("submit-wish-modal");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.getElementById("wish-title-in").focus();
  }

  function initBoard() {
    if (!document.getElementById("board-wish-list")) return;
    statusFilter = "all";
    sortBy = "verified";

    document.getElementById("wish-status-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      statusFilter = btn.dataset.status;
      document.querySelectorAll("#wish-status-tabs button").forEach((b) => b.classList.toggle("active", b === btn));
      renderBoard();
    });

    document.getElementById("wish-sort").addEventListener("change", (e) => {
      sortBy = e.target.value;
      renderBoard();
    });

    const submitBtn = document.getElementById("btn-submit-wish");
    const subCfg = window.OPENPH_CONFIG || {};
    if (!subCfg.wishesBackend && !subCfg.submitWishUrl) {
      submitBtn.hidden = true;
      const closed = document.getElementById("wish-closed-note");
      if (closed) closed.hidden = false;
    }
    submitBtn.addEventListener("click", openSubmitWishModal);

    const modal = document.getElementById("submit-wish-modal");
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("[data-close-wish]")) {
        window.OpenPH.closeModal("submit-wish-modal");
      }
    });

    document.getElementById("submit-wish-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const title = document.getElementById("wish-title-in").value.trim();
      const category = document.getElementById("wish-cat-in").value;
      const desc = document.getElementById("wish-desc-in").value.trim();
      const u = window.OpenPH.state.user;
      if (!title || !desc) return;

      const nextNum = 30 + window.OpenPH.state.customWishes.length;
      const id = `W-0${nextNum}`;
      window.OpenPH.saveCustomWish({
        id,
        status: "open",
        category,
        grade: u.grade,
        time: { zh: "刚刚", en: "Just now" },
        verifiedVotes: 0,
        anonVotes: 0,
        zh: { title, desc, statusNote: "待认领" },
        en: { title, desc, statusNote: "Open" }
      });

      e.target.reset();
      window.OpenPH.closeModal("submit-wish-modal");
      statusFilter = "all";
      document.querySelectorAll("#wish-status-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.status === "all"));
      window.OpenPH.showToast(window.OpenPH.t("已发布", "Posted"));
    });

    window.OpenPH.setActiveRender(renderBoard);
    renderBoard();
  }

  window.OpenPH.registerPage("board", initBoard);
})();
