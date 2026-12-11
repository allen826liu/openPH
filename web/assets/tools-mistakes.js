/* ==========================================================================
   OpenPH — Mistake log (#7)
   Text only (no photos, to stay well under localStorage limits).
   Review on day 1, 3 and 7 after logging; three good reviews = mastered.
   ========================================================================== */

(function () {
  "use strict";

  const P = window.OpenPHPlanner;
  const esc = P.esc;
  const GAPS = [1, 3, 7]; // days from logging for review 1, 2, 3
  const MAX_ITEMS = 500;
  let view = "due";

  const REASONS = [
    ["concept", "概念没懂", "Concept"],
    ["calc", "计算失误", "Calculation"],
    ["read", "审题不清", "Misread"],
    ["memory", "没记住", "Forgot"],
    ["time", "时间不够", "Ran out of time"],
    ["other", "其他", "Other"]
  ];
  function reasonLabel(k, t) {
    const r = REASONS.find((x) => x[0] === k);
    return r ? t(r[1], r[2]) : t("其他", "Other");
  }

  function items() { return P.load(P.KEYS.mistakes, []); }
  function saveItems(list) { return P.save(P.KEYS.mistakes, list); }

  // stage = number of good reviews so far (0..3); next = date of the next review.
  // Intervals follow GAPS (day 1, 3, 7) counted from the day each review actually happened,
  // so a late review does not make the next one due immediately.
  function dueDate(m) {
    if ((m.stage || 0) >= GAPS.length) return null;
    return P.parseISO(m.next) ? m.next : P.addDaysISO(m.created, GAPS[m.stage || 0]);
  }
  function nextAfterGood(stage) {
    // stage is the new count of good reviews (1 or 2)
    return P.addDaysISO(P.todayISO(), GAPS[stage] - GAPS[stage - 1]);
  }
  function isDue(m) { const d = dueDate(m); return d !== null && P.daysUntil(d) <= 0; }

  function unitOptions(courseId, t, selected) {
    const c = P.course(courseId);
    if (!c) return `<option value="">${t("不分 Unit", "No unit")}</option>`;
    return `<option value="">${t("不分 Unit", "No unit")}</option>` +
      c.units.map((u) => `<option value="${u.n}" ${String(selected) === String(u.n) ? "selected" : ""}>Unit ${u.n} · ${esc(u.title)}</option>`).join("");
  }

  function itemHTML(m, t) {
    const c = P.course(m.course);
    const unit = c && m.unit ? c.units.find((u) => String(u.n) === String(m.unit)) : null;
    const due = dueDate(m);
    const days = due ? P.daysUntil(due) : null;
    const status = due === null ? t("已掌握", "Mastered")
      : days <= 0 ? t("今天复习", "Review today")
      : days === 1 ? t("明天复习", "Review tomorrow") : t(`${days} 天后复习`, `Review in ${days} days`);
    const ref = m.ref ? (P.safeUrl(m.ref) && /^https?:/i.test(m.ref)
      ? `<a href="${esc(P.safeUrl(m.ref))}" target="_blank" rel="noopener noreferrer">${t("题目链接 ↗", "Question link ↗")}</a>`
      : `<span>${esc(m.ref)}</span>`) : "";
    // Due items get the review buttons; not-yet-due ones can be reviewed early from the same place
    const actions = due === null ? "" : `
        <div class="pl-item-actions">
          ${days > 0 ? `<span class="pl-sub pl-early">${t("想提前自测？", "Test yourself early?")}</span>` : ""}
          <button type="button" class="btn ${days <= 0 ? "btn-primary" : "btn-ghost"} btn-xs" data-mk-ok="${esc(m.id)}">${t("会了", "Got it")}</button>
          <button type="button" class="btn btn-ghost btn-xs" data-mk-again="${esc(m.id)}">${t("还不会", "Still stuck")}</button>
        </div>`;
    return `
      <li class="pl-item pl-mistake ${due === null ? "is-done" : days <= 0 ? "is-urgent" : ""}">
        <div class="pl-item-main">
          <div class="pl-item-title">${esc(m.note)}</div>
          <div class="pl-item-meta">
            ${c ? `<span class="tag tag-neutral">${esc(c.name)}${unit ? ` · U${unit.n}` : ""}</span>` : ""}
            <span class="tag tag-neutral">${reasonLabel(m.reason, t)}</span>
            ${ref}
            <span>${t("记于", "Logged")} ${esc(m.created)} · ${t(`复习 ${Math.min(m.stage || 0, 3)}/3`, `${Math.min(m.stage || 0, 3)}/3 reviews`)}</span>
          </div>
          ${actions}
        </div>
        <span class="pl-when">${status}</span>
        <button type="button" class="pl-del" data-mk-del="${esc(m.id)}" aria-label="${t("删除", "Delete")}">×</button>
      </li>`;
  }

  function renderMistakes() {
    const panel = document.getElementById("panel-mistakes");
    if (!panel) return;
    const t = window.OpenPH.t;

    const courseSel = document.getElementById("mk-course");
    const unitSel = document.getElementById("mk-unit");
    const reasonSel = document.getElementById("mk-reason");
    const keepCourse = courseSel.value;
    const keepUnit = unitSel.value;
    const keepReason = reasonSel.value || "concept";
    courseSel.innerHTML = `<option value="">${t("其他课程", "Other course")}</option>` +
      P.courses().map((c) => `<option value="${esc(c.id)}" ${keepCourse === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("");
    unitSel.innerHTML = unitOptions(courseSel.value, t, keepUnit);
    reasonSel.innerHTML = REASONS.map(([k, zh, en]) => `<option value="${k}" ${k === keepReason ? "selected" : ""}>${t(zh, en)}</option>`).join("");

    const all = items();
    const due = all.filter(isDue);
    const mastered = all.filter((m) => dueDate(m) === null);
    document.getElementById("mk-due-num").textContent = due.length;
    document.getElementById("mk-total-tag").textContent = t(`共 ${all.length} 道 · 已掌握 ${mastered.length}`, `${all.length} logged · ${mastered.length} mastered`);
    const adv = document.getElementById("mk-advice");
    if (!all.length) {
      adv.className = "advice-box";
      adv.textContent = t("还没有错题。做完作业或小测，把错的那道记一句话。", "No mistakes logged yet. After homework or a quiz, log the one you got wrong.");
    } else if (!due.length) {
      const pending = all.filter((m) => dueDate(m) !== null);
      const next = pending.map(dueDate).sort()[0];
      const nextCount = pending.filter((m) => dueDate(m) === next).length;
      adv.className = pending.length ? "advice-box" : "advice-box reached";
      adv.textContent = !pending.length
        ? t("全部错题都已掌握。", "Every logged mistake is mastered.")
        : t(`今天没有到期的。${P.relLabel(P.daysUntil(next), t)}有 ${nextCount} 道要复习；想提前自测可以在「全部」里点「会了 / 还不会」。`,
            `Nothing due today. ${nextCount} due ${P.daysUntil(next) === 1 ? "tomorrow" : P.relLabel(P.daysUntil(next), t).toLowerCase()}. To test yourself early, open “All” and mark an item.`);
    } else {
      // Most common reason among due items
      const counts = Object.create(null);
      due.forEach((m) => { counts[m.reason] = (counts[m.reason] || 0) + 1; });
      const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
      adv.className = "advice-box";
      adv.textContent = t(`今天有 ${due.length} 道要复习，其中「${reasonLabel(top, t)}」最多。`, `${due.length} due today, mostly “${reasonLabel(top, t)}”.`);
    }

    const list = document.getElementById("mk-list");
    const shown = view === "due" ? due : view === "done" ? mastered : all.slice().reverse();
    list.innerHTML = shown.length ? shown.map((m) => itemHTML(m, t)).join("") : `<li class="pl-empty">${
      view === "due" ? t("今天没有要复习的错题。", "Nothing due today.")
      : view === "done" ? t("还没有掌握的错题。复习满 3 次就会出现在这里。", "Nothing mastered yet. Items land here after 3 good reviews.")
      : t("还没有错题。", "No mistakes logged yet.")}</li>`;
    document.querySelectorAll("#mk-view button").forEach((b) => b.classList.toggle("active", b.dataset.mkView === view));
    const seg = document.getElementById("mk-view");
    if (seg && window.OpenPH.syncSegmented) window.OpenPH.syncSegmented(seg, true);
  }

  function update(id, fn) {
    const list = items();
    const m = list.find((x) => x.id === id);
    if (!m) return;
    fn(m);
    saveItems(list);
    renderMistakes();
  }

  function initMistakes() {
    const panel = document.getElementById("panel-mistakes");
    if (!panel) return;
    view = "due";
    const t = window.OpenPH.t;

    document.getElementById("mk-course").addEventListener("change", (e) => {
      document.getElementById("mk-unit").innerHTML = unitOptions(e.target.value, t, "");
    });

    document.getElementById("mk-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const note = document.getElementById("mk-note").value.trim().slice(0, 300);
      if (!note) return;
      const list = items();
      if (list.length >= MAX_ITEMS) {
        window.OpenPH.showToast(t("错题太多了，先删掉一些已掌握的吧", "Too many items — delete some mastered ones first"));
        return;
      }
      const today = P.todayISO();
      list.push({
        id: P.uid("mk"),
        course: document.getElementById("mk-course").value,
        unit: document.getElementById("mk-unit").value,
        reason: document.getElementById("mk-reason").value,
        ref: document.getElementById("mk-ref").value.trim().slice(0, 200),
        note,
        created: today,
        next: P.addDaysISO(today, GAPS[0]),
        stage: 0
      });
      if (!saveItems(list)) {
        window.OpenPH.showToast(t("保存失败：浏览器不允许本地存储", "Couldn't save: local storage is blocked"));
        return;
      }
      document.getElementById("mk-note").value = "";
      document.getElementById("mk-ref").value = "";
      renderMistakes();
      window.OpenPH.showToast(t("已记下，明天提醒你复习", "Logged. It'll be due tomorrow."));
    });

    document.getElementById("mk-view").addEventListener("click", (e) => {
      const b = e.target.closest("[data-mk-view]");
      if (!b) return;
      view = b.dataset.mkView;
      renderMistakes();
    });

    document.getElementById("mk-list").addEventListener("click", (e) => {
      const ok = e.target.closest("[data-mk-ok]");
      const again = e.target.closest("[data-mk-again]");
      const del = e.target.closest("[data-mk-del]");
      if (ok) update(ok.dataset.mkOk, (m) => {
        m.stage = Math.min(GAPS.length, (m.stage || 0) + 1);
        m.next = m.stage < GAPS.length ? nextAfterGood(m.stage) : "";
      });
      else if (again) update(again.dataset.mkAgain, (m) => { m.stage = 0; m.next = P.addDaysISO(P.todayISO(), GAPS[0]); });
      else if (del) {
        const before = items();
        const idx = before.findIndex((x) => x.id === del.dataset.mkDel);
        if (idx < 0) return;
        const gone = before[idx];
        saveItems(before.filter((x) => x.id !== gone.id));
        renderMistakes();
        window.OpenPH.showToast(t("已删除这道错题", "Mistake deleted"), {
          action: { label: t("撤销", "Undo"), onClick: () => {
            const now = items();
            if (!now.some((x) => x.id === gone.id)) { now.splice(Math.min(idx, now.length), 0, gone); saveItems(now); }
            renderMistakes();
          } }
        });
      }
    });

    document.getElementById("mk-export-btn").addEventListener("click", () => P.exportBackup("mistakes"));
    document.getElementById("mk-import-btn").addEventListener("click", async () => {
      const text = await P.pickFile();
      if (text === null) return;
      const n = P.importBackup("mistakes", text);
      window.OpenPH.showToast(n === -2 ? t("保存失败：浏览器存储已满或被禁用", "Couldn't save: storage is full or blocked") : n < 0 ? t("这不是 OpenPH 的错题备份文件", "That isn't an OpenPH mistake backup") : t(`已导入 ${n} 道`, `Imported ${n}`));
      renderMistakes();
    });
  }

  window.OpenPHTools = Object.assign(window.OpenPHTools || {}, { initMistakes, renderMistakes });
})();
