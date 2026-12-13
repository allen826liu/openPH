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
    const esc = window.OpenPH.esc;
    const backend = window.OpenPH.wishesBackend();
    const st0 = window.OpenPH.state.wishes;
    if (backend && (st0 === null || st0 === "error")) {
      renderPipelineCounts(0);
      listEl.innerHTML = `<div class="lib-empty"><p>${st0 === null
        ? t("加载中…", "Loading…")
        : t("暂时连不上服务器，稍后刷新再试。", "Can't reach the server right now. Refresh in a bit.")}</p></div>`;
      return;
    }
    const isMod = backend && window.OpenPHApi && window.OpenPHApi.isModerator();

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
        ? (backend
          ? t("还没有人提意见。有不顺手的事，来提第一条吧。", "No feedback yet. Got something that bugs you? Post the first one.")
          : t("许愿池还是空的。提交入口开放后，大家提的意见会显示在这里。", "The wishing well is empty. Once posting opens, everyone's ideas show up here."))
        : t("这一步暂时还没有意见。", "Nothing at this stage yet.")}</p></div>`;
      return;
    }

    listEl.innerHTML = items.map((w) => {
      const counts = window.OpenPH.getWishCounts(w);
      const st = STATUS_META[w.status] || STATUS_META.open;
      const btnCls = counts.userVote === "verified" ? "voted-verified" : (counts.userVote === "anon" ? "voted-anon" : "");
      const copy = w[lang];
      const grade = Array.isArray(w.grade) ? w.grade[lang === "en" ? 1 : 0] : w.grade;
      const toolHref = w.linkedToolTab ? `tools.html?tool=${w.linkedToolTab}#workbench` : (w.linkedTool || "");

      return `
        <article class="wish-item" id="${esc(w.id)}">
          <div class="vote-col">
            <button type="button" class="vote-btn ${btnCls}" data-vote="${esc(w.id)}" aria-pressed="${Boolean(counts.userVote)}" title="${t("总票数", "Total votes")}">
              <span style="font-size:10px;line-height:1">▲</span>
              <span class="vote-num">${counts.total}</span>
            </button>
            ${counts.verified > 0 ? `<span class="vote-split" title="${t("其中校内认证票", "Verified PH votes")}">${t(`认证 ${counts.verified}`, `${counts.verified} verified`)}</span>` : ""}
          </div>

          <div class="wish-body">
            <div class="wish-head-row">
              <h3 class="wish-title">${esc(copy.title)}</h3>
              ${toolHref ? `<a class="btn btn-primary btn-xs" href="${toolHref}">${t("打开工具 →", "Open tool →")}</a>` : ""}
            </div>
            <p class="wish-desc">${esc(copy.desc)}</p>
            ${copy.statusNote ? `<p class="wish-note"><span>${t("进展", "Progress")}</span>${esc(copy.statusNote)}</p>` : ""}
            <div class="wish-meta">
              <span class="wish-stage">${progressHTML(w.status)}<span class="status-dot ${st.cls}">${st[lang]}</span></span>
              ${grade ? `<span>${esc(grade)}</span>` : ""}
              <span>${esc(w.time[lang])}</span>
            </div>
            ${counts.userVote === "anon" && (window.OPENPH_CONFIG || {}).authEnabled ? `
              <div class="upgrade-nudge">
                <span>${t("已支持 ·", "Supported ·")}</span>
                <button type="button" data-upgrade-auth>${t("登录升级为认证票", "Verify vote")}</button>
              </div>
            ` : ""}
            ${isMod ? `
              <div class="wish-mod">
                <span>${t("审核员", "Moderator")}</span>
                <select class="select-clean" data-wish-status="${esc(w.id)}" aria-label="${t("进展", "Stage")}">
                  ${STAGES.map((s) => `<option value="${s}"${s === w.status ? " selected" : ""}>${STATUS_META[s][lang]}</option>`).join("")}
                </select>
                <button type="button" class="btn btn-ghost btn-xs" data-wish-note="${esc(w.id)}">${t("写进展", "Edit note")}</button>
                <button type="button" class="btn btn-ghost btn-xs" data-wish-remove="${esc(w.id)}">${t("撤下", "Take down")}</button>
              </div>
            ` : ""}
          </div>
        </article>
      `;
    }).join("");

    listEl.querySelectorAll("[data-vote]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.vote;
        if (window.OpenPH.toggleVote(id) && !backend && window.OpenPH.state.votes[id]) window.OpenPH.track("board:vote");
      });
    });
    if (isMod) bindModeration(listEl);
    listEl.querySelectorAll("[data-upgrade-auth]").forEach((btn) => {
      btn.addEventListener("click", () => window.OpenPH.openAuthModal());
    });
  }

  /* ---------- Moderators: stage, progress note, take down ---------- */
  function moderate(id, data, okMsg) {
    const t = window.OpenPH.t;
    return window.OpenPHApi.wishModerate(id, data)
      .then((rec) => {
        window.OpenPH.replaceWishRecord(rec);
        window.OpenPH.showToast(okMsg);
        return rec;
      })
      .catch((err) => {
        window.OpenPH.showToast(window.OpenPHApi.friendlyError(err));
        window.OpenPH.loadWishes(true);
      });
  }

  function bindModeration(listEl) {
    const t = window.OpenPH.t;
    const find = (id) => window.OpenPH.getAllWishes().find((w) => w.id === id);
    listEl.querySelectorAll("[data-wish-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        moderate(sel.dataset.wishStatus, { status: sel.value }, t("进展已更新", "Stage updated"));
      });
    });
    listEl.querySelectorAll("[data-wish-note]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const w = find(btn.dataset.wishNote);
        if (!w) return;
        const note = window.prompt(t("进展说明（例如：已交给 CS 社，下周上线）。留空就不显示。", "Progress note (leave empty to hide):"), w.zh.statusNote || "");
        if (note === null) return;
        moderate(w.id, { status_note: note.trim().slice(0, 200) }, t("进展说明已保存", "Note saved"));
      });
    });
    listEl.querySelectorAll("[data-wish-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const w = find(btn.dataset.wishRemove);
        if (!w) return;
        if (!window.confirm(t(`撤下「${w.zh.title}」？\n撤下后所有人都看不到它，票数保留。`, `Take down "${w.zh.title}"? Nobody will see it; votes are kept.`))) return;
        const prev = w.status;
        moderate(w.id, { status: "removed" }, t("已撤下", "Taken down")).then((rec) => {
          if (!rec) return;
          window.OpenPH.showToast(t("已撤下", "Taken down"), {
            action: {
              label: t("撤销", "Undo"),
              onClick: () => window.OpenPHApi.wishModerate(w.id, { status: prev })
                .then(() => window.OpenPH.loadWishes(true))
                .then(() => window.OpenPH.showToast(t("已恢复", "Restored")))
                .catch((err) => window.OpenPH.showToast(window.OpenPHApi.friendlyError(err)))
            }
          });
        });
      });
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
      window.OpenPH.showToast(window.OpenPH.t("提意见需要先登录", "Sign in to post"));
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
      const t = window.OpenPH.t;

      if (window.OpenPH.wishesBackend()) {
        const form = e.target;
        const btn = form.querySelector('button[type="submit"]');
        if (btn.disabled) return;
        btn.disabled = true;
        window.OpenPHApi.wishCreate({ title, desc, category })
          .then((rec) => {
            window.OpenPH.addWishRecord(rec);
            window.OpenPH.track("board:post");
            form.reset();
            window.OpenPH.closeModal("submit-wish-modal");
            statusFilter = "all";
            document.querySelectorAll("#wish-status-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.status === "all"));
            window.OpenPH.showToast(t("已发布，你自动投了一票", "Posted — your vote is counted"));
          })
          .catch((err) => window.OpenPH.showToast(window.OpenPHApi.friendlyError(err)))
          .then(() => { btn.disabled = false; });
        return;
      }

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
