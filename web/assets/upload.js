/* ==========================================================================
   OpenPH — Upload desk (upload.html)
   ========================================================================== */

(function () {
  "use strict";

  const t = (zh, en) => window.OpenPH.t(zh, en);
  const esc = (v) => window.OpenPH.esc(v);
  const $ = (id) => document.getElementById(id);

  const MB = 1024 * 1024;
  const DAILY_LIMIT = 10;
  const MAX_TAGS = 6;
  const MAX_TAG_LEN = 20;

  const KINDS = {
    pdf: {
      max: 20 * MB, accept: ".pdf,application/pdf", abbr: "PDF",
      hint: () => t("PDF · 20 MB", "PDF · 20 MB"), big: () => t("PDF 不能超过 20 MB", "PDF must be 20 MB or smaller")
    },
    image: {
      max: 5 * MB, accept: "image/jpeg,image/png,image/gif,image/webp", abbr: "IMG",
      hint: () => t("图片 · 5 MB", "Image · 5 MB"), big: () => t("图片不能超过 5 MB", "Images must be 5 MB or smaller")
    },
    markdown: {
      max: 2 * MB, accept: ".md,.markdown,.txt,text/markdown,text/plain", abbr: "MD", ext: /\.(md|markdown|txt)$/i,
      hint: () => t(".md / .txt · UTF-8 · 2 MB", ".md / .txt · UTF-8 · 2 MB"), big: () => t("Markdown 不能超过 2 MB", "Markdown must be 2 MB or smaller"),
      badExt: () => t("请选择 .md、.markdown 或 .txt 文件", "Choose a .md, .markdown or .txt file")
    },
    html: {
      max: 2 * MB, accept: ".html,.htm,text/html", abbr: "HTML",
      hint: () => t("HTML · 2 MB", "HTML · 2 MB"), big: () => t("HTML 不能超过 2 MB", "HTML must be 2 MB or smaller")
    },
    link: { max: 0, accept: "", abbr: "URL" }
  };

  let tags = [];
  let chosenFile = null;
  let submitting = false;
  let quotaToken = 0;
  let bound = false;
  let lockOrig = null;
  let visibility = "public"; // "public" | "private"
  let usageToken = 0;

  const isPrivate = () => visibility === "private";

  const currentKind = () => (document.querySelector('input[name="kind"]:checked') || {}).value || "pdf";
  const me = () => (window.OpenPHApi ? window.OpenPHApi.currentUser() : null);

  function showError(msg) {
    const el = $("up-error");
    el.textContent = msg || "";
    el.hidden = !msg;
  }

  function setCover(el, id) {
    window.OpenPH.coverStyle(id).split(";").forEach((decl) => {
      const i = decl.indexOf(":");
      if (i > 0) el.style.setProperty(decl.slice(0, i).trim(), decl.slice(i + 1).trim());
    });
  }

  function fmtSize(n) {
    return n >= MB ? (n / MB).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  }

  /* ---------- Per-type bits ---------- */
  function renderDrop() {
    const kind = currentKind();
    const drop = $("up-drop");
    if (chosenFile) {
      drop.classList.add("has-file");
      drop.innerHTML = `
        <div class="file-chip">
          <span class="mini-cover" style="${window.OpenPH.coverStyle(kind)}" aria-hidden="true">${esc(KINDS[kind].abbr)}</span>
          <div>
            <div class="file-chip-name">${esc(chosenFile.name)}</div>
            <div class="file-chip-size">${esc(fmtSize(chosenFile.size))}</div>
          </div>
          <button type="button" class="text-btn" data-swap-file>${t("换一个", "Change")}</button>
        </div>`;
    } else {
      drop.classList.remove("has-file");
      drop.innerHTML = `
        <span class="dropzone-title">${t("把文件拖到这里，或点一下选择", "Drop a file here, or click to choose")}</span>
        <span class="dropzone-hint" id="up-drop-hint">${esc(KINDS[kind].hint ? KINDS[kind].hint() : "")}</span>`;
    }
  }

  function applyKind() {
    const kind = currentKind();
    const isLink = kind === "link";
    $("up-file-wrap").style.display = isLink ? "none" : "";
    $("up-url-wrap").style.display = isLink ? "" : "none";
    $("up-url-wrap").hidden = !isLink;
    const label = $("up-step2-label");
    label.textContent = isLink ? t("填写链接", "Enter the link") : t("选择文件", "Choose a file");
    $("up-file-in").accept = KINDS[kind].accept;
    renderDrop();
  }

  function applyAccount() {
    const u = me();
    const campus = !!(u && u.campus);
    const htmlRadio = $("kind-html");
    const lock = $("kind-html-lock");
    if (!lockOrig) lockOrig = { zh: lock.dataset.zh, en: lock.dataset.en };
    htmlRadio.disabled = !campus && !isPrivate();
    if (isPrivate()) {
      lock.dataset.zh = "只有你能打开";
      lock.dataset.en = "Only you can open it";
    } else if (campus) {
      lock.dataset.zh = "需审核";
      lock.dataset.en = "Reviewed first";
    } else {
      lock.dataset.zh = lockOrig.zh;
      lock.dataset.en = lockOrig.en;
    }
    lock.textContent = t(lock.dataset.zh, lock.dataset.en);
    lock.style.display = "";
    if (htmlRadio.disabled && htmlRadio.checked) {
      $("kind-pdf").checked = true;
      chosenFile = null;
      applyKind();
    }
  }

  /* ---------- Preview / outcome ---------- */
  function renderPreview() {
    const kind = currentKind();
    const title = $("up-title-in").value.trim();
    const subject = $("up-subj-in").value.trim();
    const curr = $("up-curr-in").value;
    const currText = curr === "general" ? t("通用", "General") : curr;

    const titleEl = $("up-preview-title");
    titleEl.textContent = title || t("还没有标题", "Untitled");
    titleEl.classList.toggle("is-empty", !title);
    $("up-preview-meta").textContent = `${currText} · ${subject || "—"}`;
    const cover = $("up-preview-cover");
    if (subject) cover.outerHTML = window.OpenPH.subjectCover(subject, "study-cover").replace("<span ", '<span id="up-preview-cover" ');
    else {
      cover.className = "mini-cover";
      cover.removeAttribute("style");
      cover.textContent = KINDS[kind].abbr;
      setCover(cover, kind);
    }
  }

  function renderOutcome() {
    if (isPrivate()) {
      $("up-outcome").textContent = t("只有你自己登录后能看到，不进资料库，不用审核。", "Only you can see it when signed in. Not listed, not reviewed.");
      return;
    }
    const u = me();
    const live = u && u.campus && currentKind() !== "html";
    $("up-outcome").textContent = live
      ? t("你是校内认证账号，提交后直接上架。", "You're verified — this goes live right away.")
      : t("提交后先审核，一般 1～2 天。", "This is reviewed first, usually within 1–2 days.");
  }

  function renderCounts() {
    document.querySelectorAll("[data-count-for]").forEach((el) => {
      const input = $(el.dataset.countFor);
      if (input) el.textContent = `${input.value.length}/${input.maxLength}`;
    });
    $("up-tag-count").textContent = `${tags.length}/${maxUserTags()}`;
  }

  async function renderQuota() {
    const token = ++quotaToken;
    const text = $("up-quota-text");
    const bar = $("up-quota-bar");
    if (!me()) return;
    try {
      const used = await window.OpenPHApi.todayUploadCount();
      if (token !== quotaToken) return;
      const left = Math.max(0, DAILY_LIMIT - used);
      text.textContent = `${left} / ${DAILY_LIMIT}`;
      bar.style.width = (left / DAILY_LIMIT) * 100 + "%"; // bar = what's left, matching the "今天还能上传" label
    } catch {
      if (token !== quotaToken) return;
      text.textContent = `— / ${DAILY_LIMIT}`;
      bar.style.width = "0%";
    }
  }

  function applyVisibility() {
    const priv = isPrivate();
    document.querySelectorAll("#up-vis-tabs button").forEach((b) => {
      const on = b.dataset.vis === visibility;
      b.classList.toggle("active", on);
      b.setAttribute("aria-checked", on ? "true" : "false");
    });
    if (window.OpenPH.syncSegmented) window.OpenPH.syncSegmented($("up-vis-tabs"), false);
    const hint = $("up-vis-hint");
    hint.textContent = priv
      ? t("只存给自己：换设备登录同一个账号也能看，别人看不到。", "Just for you: open it on any device with this account. Nobody else can see it.")
      : t("所有人都能在资料库里看到，可能需要先审核。", "Everyone can find it in Resources. It may be reviewed first.");
    $("up-curr-wrap").style.display = priv ? "none" : "";
    $("up-subj-in").required = !priv;
    document.querySelectorAll("[data-public-only]").forEach((el) => { el.hidden = priv; el.style.display = priv ? "none" : ""; });
    const pa = $("up-private-aside");
    pa.hidden = !priv;
    pa.style.display = priv ? "" : "none";
    $("up-submit").textContent = priv ? t("存起来", "Save it") : t("放上书架", "Shelve it");
    if (bound) renderTags();
    try {
      const url = new URL(window.location.href);
      if (priv) url.searchParams.set("private", "1"); else url.searchParams.delete("private");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    } catch {}
  }

  async function renderUsage() {
    const token = ++usageToken;
    if (!me() || !isPrivate()) return;
    const u = await window.OpenPHApi.privateUsage();
    if (token !== usageToken) return;
    const text = $("up-private-usage");
    const bar = $("up-private-bar");
    if (!u) { text.textContent = "—"; bar.style.width = "0%"; return; }
    text.textContent = `${u.used ? fmtSize(u.used) : "0 MB"} / ${Math.round(u.quota / MB)} MB`;
    bar.style.width = Math.min(100, (u.used / u.quota) * 100) + "%";
  }

  function renderState() {
    const signedIn = !!me();
    const gate = $("up-gate");
    const desk = $("up-desk");
    gate.hidden = signedIn;
    gate.style.display = signedIn ? "none" : "";
    desk.hidden = !signedIn;
    desk.style.display = signedIn ? "" : "none";
    if (!signedIn) return;
    applyVisibility();
    applyAccount();
    renderPreview();
    renderOutcome();
    renderCounts();
  }

  /* ---------- File handling ---------- */
  function pickFile(file) {
    if (!file) return;
    const kind = currentKind();
    if (KINDS[kind].ext && !KINDS[kind].ext.test(file.name || "")) {
      showError(KINDS[kind].badExt());
      chosenFile = null;
      $("up-file-in").value = "";
      renderDrop();
      return;
    }
    if (file.size > KINDS[kind].max) {
      showError(KINDS[kind].big());
      chosenFile = null;
      $("up-file-in").value = "";
      renderDrop();
      return;
    }
    showError("");
    chosenFile = file;
    renderDrop();
  }

  /* ---------- Tags ---------- */
  function renderTags() {
    const wrap = $("up-tags");
    wrap.querySelectorAll(".tag").forEach((n) => n.remove());
    const input = $("up-tag-in");
    tags.forEach((tag, i) => {
      const chip = document.createElement("span");
      chip.className = "tag tag-neutral";
      chip.append(document.createTextNode(tag));
      const x = document.createElement("button");
      x.type = "button";
      x.setAttribute("aria-label", "remove");
      x.dataset.tagIndex = String(i);
      x.textContent = "×";
      chip.appendChild(x);
      wrap.insertBefore(chip, input);
    });
    $("up-tag-count").textContent = `${tags.length}/${maxUserTags()}`;
  }

  /* ---------- Course unit (adds one "@course/unit" tag) ---------- */
  function studyCourses() { return ((window.OPENPH_STUDY || {}).courses || []).slice().sort((a, b) => a.name.localeCompare(b.name)); }
  function unitTag() {
    if (isPrivate()) return "";
    const course = $("up-course-in").value;
    const unit = $("up-unit-in").value;
    return course && unit ? window.OpenPH.makeUnitTag(course, unit) : "";
  }
  function maxUserTags() { return MAX_TAGS - (unitTag() ? 1 : 0); }

  function fillUnits(courseId, unit) {
    const sel = $("up-unit-in");
    const c = studyCourses().find((x) => x.id === courseId);
    sel.innerHTML = `<option value="">${esc(t("选 Unit", "Pick a unit"))}</option>` +
      (c ? c.units.map((u) => `<option value="${u.n}">Unit ${u.n}${u.chapters ? ` (${esc(u.chapters)})` : ""} · ${esc(u.title)}</option>`).join("") : "");
    sel.disabled = !c;
    if (!c) sel.innerHTML = '<option value="">—</option>';
    if (c && unit && c.units.some((u) => String(u.n) === String(unit))) sel.value = String(unit);
  }

  function bindCourseUnit() {
    const courseSel = $("up-course-in");
    studyCourses().forEach((c) => {
      const o = document.createElement("option");
      o.value = c.id;
      o.textContent = c.name;
      courseSel.appendChild(o);
    });
    courseSel.addEventListener("change", () => {
      fillUnits(courseSel.value, "");
      const c = studyCourses().find((x) => x.id === courseSel.value);
      // A course implies its subject and curriculum, unless the uploader already typed one
      if (c && !$("up-subj-in").value.trim()) { $("up-subj-in").value = c.subject; renderPreview(); }
      if (c) $("up-curr-in").value = "AP";
      renderTags();
    });
    $("up-unit-in").addEventListener("change", () => {
      if (tags.length > maxUserTags()) tags = tags.slice(0, maxUserTags());
      renderTags();
    });
    // Links from the roadmap: upload?course=ap-chem&unit=7
    const params = new URLSearchParams(window.location.search);
    const want = params.get("course");
    if (want && studyCourses().some((c) => c.id === want)) {
      courseSel.value = want;
      courseSel.dispatchEvent(new Event("change"));
      fillUnits(want, params.get("unit"));
      renderTags();
    }
  }

  function addTag(raw) {
    const text = raw.trim();
    if (!text) return true;
    if (Array.from(text).length > MAX_TAG_LEN) {
      showError(t(`每个标签最多 ${MAX_TAG_LEN} 个字`, `Each tag can be at most ${MAX_TAG_LEN} characters`));
      return false;
    }
    if (text.startsWith("@")) {
      showError(t("以 @ 开头的标签留给「对应课程」用，请用上面的选项", "Tags starting with @ are reserved; use the course option above"));
      return false;
    }
    if (tags.length >= maxUserTags()) {
      showError(t(`最多 ${maxUserTags()} 个标签`, `At most ${maxUserTags()} tags`));
      return false;
    }
    showError("");
    if (!tags.includes(text)) tags.push(text);
    renderTags();
    return true;
  }

  function flushTagInput() {
    const input = $("up-tag-in");
    const parts = input.value.split(/[,，]/);
    let ok = true;
    parts.forEach((p) => { if (ok) ok = addTag(p); });
    if (ok) input.value = "";
  }

  /* ---------- Submit ---------- */
  async function submit(e) {
    e.preventDefault();
    if (submitting) return;
    const u = me();
    if (!u) { window.OpenPH.openAuthModal(); return; }

    flushTagInput();
    const kind = currentKind();
    const title = $("up-title-in").value.trim();
    const subject = $("up-subj-in").value.trim();
    const url = $("up-url-in").value.trim();

    if (kind === "link") {
      if (!/^https?:\/\/\S+$/i.test(url)) { showError(t("请填写以 http:// 或 https:// 开头的链接", "Enter a link starting with http:// or https://")); return; }
    } else if (!chosenFile) {
      showError(t("请先选择要上传的文件", "Please choose a file first"));
      return;
    } else if (chosenFile.size > KINDS[kind].max) {
      showError(KINDS[kind].big());
      return;
    }
    if (!title) { showError(t("请填写标题", "Please enter a title")); return; }
    if (!subject && !isPrivate()) { showError(t("请填写学科", "Please enter a subject")); return; }

    const fd = new FormData();
    fd.append("title", title);
    fd.append("kind", kind);
    if (!isPrivate()) {
      // the backend stores "general" as 通用
      const curr = $("up-curr-in").value;
      fd.append("curriculum", curr === "general" ? "通用" : curr);
    }
    fd.append("subject", subject);
    fd.append("summary", $("up-summary-in").value.trim());
    fd.append("tags", JSON.stringify(unitTag() ? [unitTag(), ...tags] : tags));
    if (kind === "link") fd.append("url", url);
    else fd.append("file", chosenFile);

    const btn = $("up-submit");
    submitting = true;
    btn.disabled = true;
    showError("");
    try {
      if (isPrivate()) {
        await window.OpenPHApi.createPrivate(fd);
        window.OpenPH.showToast(t("已存进私密资料", "Saved to your private files"));
        setTimeout(() => { window.location.href = "me.html#private"; }, 700);
        return;
      }
      const rec = await window.OpenPHApi.createMaterial(fd);
      window.OpenPH.track("upload:submit");
      window.OpenPH.showToast(rec && rec.status === "approved"
        ? t("已上架", "It's on the shelf")
        : t("已提交，等待审核", "Submitted — waiting for review"));
      setTimeout(() => { window.location.href = "me.html"; }, 700);
    } catch (err) {
      showError(window.OpenPHApi ? window.OpenPHApi.friendlyError(err) : t("暂时连不上服务器", "Can't reach the server right now"));
      submitting = false;
      btn.disabled = false;
      renderQuota();
      renderUsage();
    }
  }

  /* ---------- Init ---------- */
  function bind() {
    if (bound) return;
    bound = true;

    document.querySelectorAll('input[name="kind"]').forEach((r) => {
      r.addEventListener("change", () => {
        chosenFile = null;
        $("up-file-in").value = "";
        showError("");
        applyKind();
        renderPreview();
        renderOutcome();
      });
    });

    const drop = $("up-drop");
    const fileIn = $("up-file-in");
    fileIn.addEventListener("change", () => pickFile(fileIn.files[0]));
    drop.addEventListener("click", (e) => {
      if (e.target.closest("[data-swap-file]")) {
        e.preventDefault();
        fileIn.click();
      }
    });
    ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("is-over"); }));
    ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("is-over"); }));
    drop.addEventListener("drop", (e) => pickFile(e.dataTransfer && e.dataTransfer.files[0]));

    bindCourseUnit();

    ["up-title-in", "up-subj-in", "up-curr-in"].forEach((id) => {
      $(id).addEventListener("input", renderPreview);
      $(id).addEventListener("change", renderPreview);
    });
    ["up-title-in", "up-summary-in"].forEach((id) => $(id).addEventListener("input", renderCounts));

    const tagIn = $("up-tag-in");
    tagIn.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        flushTagInput();
      } else if (e.key === "Backspace" && !tagIn.value && tags.length) {
        tags.pop();
        renderTags();
      }
    });
    tagIn.addEventListener("input", () => {
      if (/[,，]/.test(tagIn.value)) flushTagInput();
    });
    tagIn.addEventListener("blur", flushTagInput);
    $("up-tags").addEventListener("click", (e) => {
      const x = e.target.closest("[data-tag-index]");
      if (!x) return;
      tags.splice(Number(x.dataset.tagIndex), 1);
      renderTags();
      showError("");
    });

    $("upload-form").addEventListener("submit", submit);

    $("up-vis-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-vis]");
      if (!btn || btn.dataset.vis === visibility) return;
      visibility = btn.dataset.vis;
      showError("");
      applyVisibility();
      applyAccount();
      renderOutcome();
      renderUsage();
    });

    // Language switch (runs after the declarative texts were swapped) and login changes
    document.addEventListener("openph:update", () => { applyKind(); renderState(); renderUsage(); });
    document.addEventListener("openph:auth", () => { renderState(); renderQuota(); renderUsage(); });
  }

  function init() {
    if (!$("up-desk")) return;
    visibility = new URLSearchParams(window.location.search).get("private") === "1" ? "private" : "public";
    bind();
    applyKind();
    renderState();
    renderQuota();
    renderUsage();
  }

  window.OpenPH.registerPage("upload", init);
})();
