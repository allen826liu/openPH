/* ==========================================================================
   OpenPH — DDL board (#2 #3)
   Public deadlines come from OPENPH_STUDY.deadlines (class reps → admin → repo).
   Personal deadlines, course subscriptions and "done" marks stay in localStorage.
   ========================================================================== */

(function () {
  "use strict";

  const P = window.OpenPHPlanner;
  const esc = P.esc;
  let showDone = false;

  const TYPES = [
    ["final", "期末考", "Final"],
    ["test", "月考 / 小测", "Test"],
    ["quiz", "Quiz", "Quiz"],
    ["homework", "作业", "Homework"],
    ["project", "项目 / Lab", "Project / lab"],
    ["ap", "AP 考试", "AP exam"],
    ["other", "其他", "Other"]
  ];
  function typeLabel(k, t) {
    const row = TYPES.find((x) => x[0] === k);
    return row ? t(row[1], row[2]) : t("其他", "Other");
  }

  function courseOptions(t, selected) {
    return `<option value="">${t("不限课程", "No course")}</option>` +
      P.courses().map((c) => `<option value="${esc(c.id)}" ${selected === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  }

  function renderCountdown(t) {
    const el = document.getElementById("ddl-countdown");
    if (!el) return;
    const lang = window.OpenPH.state.lang;
    const up = P.upcoming(50);
    // Prefer the next big exam; otherwise the very next item
    const exam = up.find((d) => d.type === "final" || d.type === "ap") || up[0];
    if (!exam) {
      el.innerHTML = `<p class="pl-empty">${t("还没有即将到来的 DDL。公共考试时间会在课代表提交后出现在这里；你也可以先在下面加自己的。", "No upcoming deadlines yet. Shared exam dates appear here once class reps submit them; you can add your own below.")}</p>`;
      return;
    }
    const days = P.daysUntil(exam.date);
    el.innerHTML = `
      <div class="pl-count-num">${days === 0 ? t("今天", "Today") : days}</div>
      <div class="pl-count-text">
        <span class="pl-count-unit">${days === 0 ? "" : t("天后", days === 1 ? "day left" : "days left")}</span>
        <b>${esc([exam.course ? P.courseName(exam.course) : "", P.itemTitle(exam, lang)].filter(Boolean).join(" · "))}</b>
        <span>${esc(exam.date)}${exam.time ? " " + esc(exam.time) : ""} · ${typeLabel(exam.type, t)}${exam.isPublic ? " · " + t("公共", "Shared") : ""}</span>
      </div>`;
  }

  function itemHTML(d, t, lang) {
    const days = P.daysUntil(d.date);
    const urg = d.done ? "done" : P.urgency(days);
    const course = d.course ? `<span class="tag tag-neutral">${esc(P.courseName(d.course))}</span>` : "";
    const pub = d.isPublic ? `<span class="tag tag-brand">${t("公共", "Shared")}</span>` : "";
    const meta = [
      esc(d.date) + (d.time ? " " + esc(d.time) : ""),
      typeLabel(d.type, t),
      d.isPublic && d.scope ? esc(d.scope[lang] || d.scope.zh || "") : ""
    ].filter(Boolean).join(" · ");
    return `
      <li class="pl-item is-${urg}">
        <button type="button" class="pl-check ${d.done ? "on" : ""}" data-ddl-done="${esc(d.id)}" data-public="${d.isPublic ? 1 : 0}" aria-pressed="${d.done ? "true" : "false"}" aria-label="${t("标记完成", "Mark done")}">${d.done ? "✓" : ""}</button>
        <div class="pl-item-main">
          <div class="pl-item-title">${esc(P.itemTitle(d, lang))} ${course}${pub}</div>
          <div class="pl-item-meta">${meta}</div>
        </div>
        <span class="pl-when">${d.done ? t("已完成", "Done") : P.relLabel(days, t)}</span>
        ${d.isPublic ? "" : `<button type="button" class="pl-del" data-ddl-del="${esc(d.id)}" aria-label="${t("删除", "Delete")}">×</button>`}
      </li>`;
  }

  function renderList(t) {
    const list = document.getElementById("ddl-list");
    const lang = window.OpenPH.state.lang;
    const all = P.allDeadlines();
    const shown = showDone ? all : all.filter((d) => !d.done && P.daysUntil(d.date) >= 0);
    if (!shown.length) {
      list.innerHTML = `<li class="pl-empty">${all.length
        ? t("没有未完成的 DDL。勾选上面的「显示已完成和已过期」可以看到全部。", "Nothing pending. Tick “Show done & past” to see everything.")
        : t("还没有 DDL。用上面的表单加第一条。", "No deadlines yet. Add your first one above.")}</li>`;
      return;
    }
    list.innerHTML = shown.map((d) => itemHTML(d, t, lang)).join("");
  }

  function renderSubs(t) {
    const wrap = document.getElementById("ddl-subs");
    const subs = P.subscriptions();
    wrap.innerHTML = P.courses().map((c) => `
      <button type="button" class="chip ${subs.includes(c.id) ? "active" : ""}" data-ddl-sub="${esc(c.id)}" aria-pressed="${subs.includes(c.id)}">${esc(c.name)}</button>
    `).join("");
    const pubCount = P.visiblePublic().filter((d) => P.daysUntil(d.date) >= 0).length;
    document.getElementById("ddl-public-tag").textContent = t(`${pubCount} 条`, `${pubCount}`);
    const formBtn = document.getElementById("ddl-form-btn");
    const url = P.safeUrl(P.study().ddlFormUrl || "");
    formBtn.hidden = !url;
    if (url) formBtn.href = url;
  }

  function renderDDL() {
    if (!document.getElementById("panel-ddl")) return;
    const t = window.OpenPH.t;
    const courseSel = document.getElementById("ddl-course");
    const typeSel = document.getElementById("ddl-type");
    const keepCourse = courseSel.value;
    const keepType = typeSel.value || "homework";
    courseSel.innerHTML = courseOptions(t, keepCourse);
    typeSel.innerHTML = TYPES.map(([k, zh, en]) => `<option value="${k}" ${k === keepType ? "selected" : ""}>${t(zh, en)}</option>`).join("");
    renderCountdown(t);
    renderList(t);
    renderSubs(t);
  }

  function initDDL() {
    const panel = document.getElementById("panel-ddl");
    if (!panel) return;
    showDone = false;
    const t = window.OpenPH.t;
    const dateIn = document.getElementById("ddl-date");
    dateIn.min = P.addDaysISO(P.todayISO(), -1);
    if (!dateIn.value) dateIn.value = P.addDaysISO(P.todayISO(), 1);

    document.getElementById("ddl-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const title = document.getElementById("ddl-title").value.trim().slice(0, 60);
      const date = dateIn.value;
      const time = document.getElementById("ddl-time").value;
      if (!title || !P.parseISO(date)) return;
      const list = P.personalDeadlines();
      if (list.length >= 300) {
        window.OpenPH.showToast(t("DDL 太多了，先删掉一些旧的吧", "Too many items — delete some old ones first"));
        return;
      }
      list.push({
        id: P.uid("ddl"),
        title,
        course: document.getElementById("ddl-course").value,
        type: document.getElementById("ddl-type").value,
        date,
        time: /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : "",
        done: false,
        created: P.todayISO()
      });
      if (!P.savePersonalDeadlines(list)) {
        window.OpenPH.showToast(t("保存失败：浏览器不允许本地存储", "Couldn't save: local storage is blocked"));
        return;
      }
      document.getElementById("ddl-title").value = "";
      document.getElementById("ddl-time").value = "";
      renderDDL();
      window.OpenPH.showToast(t("已添加", "Added"));
    });

    document.getElementById("ddl-list").addEventListener("click", (e) => {
      const done = e.target.closest("[data-ddl-done]");
      const del = e.target.closest("[data-ddl-del]");
      if (done) {
        const id = done.dataset.ddlDone;
        if (done.dataset.public === "1") {
          const set = new Set(P.donePublic());
          if (set.has(id)) set.delete(id); else set.add(id);
          P.saveDonePublic(Array.from(set));
        } else {
          const list = P.personalDeadlines();
          const it = list.find((x) => x.id === id);
          if (it) { it.done = !it.done; P.savePersonalDeadlines(list); }
        }
        renderDDL();
      } else if (del) {
        const before = P.personalDeadlines();
        const gone = before.find((x) => x.id === del.dataset.ddlDel);
        P.savePersonalDeadlines(before.filter((x) => x.id !== del.dataset.ddlDel));
        renderDDL();
        if (gone) {
          window.OpenPH.showToast(t(`已删除「${gone.title}」`, `Deleted "${gone.title}"`), {
            action: { label: t("撤销", "Undo"), onClick: () => {
              const now = P.personalDeadlines();
              if (!now.some((x) => x.id === gone.id)) { now.push(gone); P.savePersonalDeadlines(now); }
              renderDDL();
            } }
          });
        }
      }
    });

    document.getElementById("ddl-show-done").checked = false;
    document.getElementById("ddl-show-done").addEventListener("change", (e) => {
      showDone = e.target.checked;
      renderDDL();
    });

    document.getElementById("ddl-subs").addEventListener("click", (e) => {
      const chip = e.target.closest("[data-ddl-sub]");
      if (!chip) return;
      const set = new Set(P.subscriptions());
      const id = chip.dataset.ddlSub;
      if (set.has(id)) set.delete(id); else set.add(id);
      P.saveSubscriptions(Array.from(set));
      renderDDL();
    });

    document.getElementById("ddl-ics-btn").addEventListener("click", () => {
      const items = P.upcoming(500);
      if (!items.length) {
        window.OpenPH.showToast(t("没有即将到来的 DDL 可以导出", "No upcoming deadlines to export"));
        return;
      }
      P.downloadText(`openph-ddl-${P.todayISO()}.ics`, P.buildICS(items, window.OpenPH.state.lang), "text/calendar;charset=utf-8");
      window.OpenPH.showToast(t(
        `已导出 ${items.length} 条。iPhone：在「文件」里点开这个 .ics 加入日历；安卓：用日历 App 导入。`,
        `Exported ${items.length}. iPhone: open the .ics in Files to add it; Android: import it in your calendar app.`));
    });
    document.getElementById("ddl-export-btn").addEventListener("click", () => P.exportBackup("ddl"));
    document.getElementById("ddl-import-btn").addEventListener("click", async () => {
      const text = await P.pickFile();
      if (text === null) return;
      const n = P.importBackup("ddl", text);
      window.OpenPH.showToast(n === -2 ? t("保存失败：浏览器存储已满或被禁用", "Couldn't save: storage is full or blocked") : n < 0 ? t("这不是 OpenPH 的 DDL 备份文件", "That isn't an OpenPH deadline backup") : t(`已导入 ${n} 条`, `Imported ${n}`));
      renderDDL();
    });
  }

  window.OpenPHTools = Object.assign(window.OpenPHTools || {}, { initDDL, renderDDL });
})();
