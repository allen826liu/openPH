/* ==========================================================================
   OpenPH — Clubs: directory not stocked yet. Empty state + "want" vote.
   When club data arrives, render it in renderList().
   ========================================================================== */

(function () {
  "use strict";

  const WANT_ID = "club-directory";
  let category = "all";

  function renderList() {
    const list = document.getElementById("club-list");
    if (!list) return;
    const t = window.OpenPH.t;
    const wanted = window.OpenPH.state.nudges.includes(WANT_ID);
    const count = wanted ? 1 : 0;

    document.getElementById("club-result-count").textContent = t("共 0 个社团", "0 clubs");
    list.innerHTML = `
      <div class="lib-empty club-empty">
        <div class="club-empty-cover book-cover" style="${window.OpenPH.coverStyle("sec-clubs")}">
          <span class="book-ribbon">${t("即将上架", "SOON")}</span>
        </div>
        <h2 class="club-empty-title">${t("社团目录即将上架", "The club directory is coming soon")}</h2>
        <p>${t("我们正在收集各社团的介绍和招新信息。", "We're collecting profiles and recruiting info from every club.")}</p>
        <button type="button" class="tool-pill nudge-btn ${wanted ? "nudged" : ""}" id="club-want-btn" aria-pressed="${wanted}">
          ${t("想要", "Want")} ▲ ${count}
        </button>
      </div>`;

    document.getElementById("club-want-btn").addEventListener("click", () => window.OpenPH.toggleNudge(WANT_ID));
  }

  function initClubs() {
    if (!document.getElementById("club-list")) return;
    category = "all";

    document.querySelectorAll("[data-club-cat]").forEach((chip) => {
      chip.addEventListener("click", () => {
        category = chip.dataset.clubCat;
        document.querySelectorAll("[data-club-cat]").forEach((c) => c.classList.toggle("active", c === chip));
        renderList();
      });
    });
    document.getElementById("club-search-input").addEventListener("input", renderList);
    document.getElementById("btn-submit-club").addEventListener("click", () => {
      window.OpenPH.showToast(window.OpenPH.t("社团信息提交即将开放", "Club submissions open soon"));
    });

    window.OpenPH.setActiveRender(renderList);
    renderList();
  }

  window.OpenPH.registerPage("clubs", initClubs);
})();
