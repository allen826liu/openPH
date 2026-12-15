/* ==========================================================================
   OpenPH v2 — Core Application Engine
   Theme (Daylight/Night) · Bilingual (ZH/EN) · Global Search (Cmd+K)
   Email-Code Auth (PocketBase) · Dual-Track Voting w/ Anti-Spam & Upgrade
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE = {
    theme: "openph_v2_theme",
    lang: "openph_v2_lang",
    votes: "openph_v2_votes",        // { [wishId]: 'anon' | 'verified' }
    customWishes: "openph_v2_custom_wishes",
    bookmarks: "openph_v2_bookmarks",
    nudges: "openph_v2_nudges"
  };

  const state = {
    theme: document.documentElement.getAttribute("data-theme") || "light",
    lang: "zh",
    user: null,
    votes: {},
    customWishes: [],
    bookmarks: [],
    nudges: [],
    pendingAfterAuth: null,
    lastVoteTs: 0,
    recentVoteClicks: [],
    // Backend wishes (OPENPH_CONFIG.wishesBackend): null = not loaded yet, "error" = failed
    wishes: null
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore quota errors */
    }
  }

  /* ---------- Init State ---------- */
  function initState() {
    const pageDefaultLang = document.body.dataset.defaultLang || "zh";
    const urlLang = new URLSearchParams(window.location.search).get("lang");
    const savedLang = localStorage.getItem(STORAGE.lang);

    if (urlLang === "en" || urlLang === "zh") {
      state.lang = urlLang;
    } else if (pageDefaultLang === "en" && !savedLang) {
      state.lang = "en";
    } else if (savedLang === "en" || savedLang === "zh") {
      // Impact page prefers EN on first visit unless user actively toggled on Impact
      state.lang = pageDefaultLang === "en" && urlLang !== "zh" ? "en" : savedLang;
    } else {
      state.lang = pageDefaultLang;
    }

    syncUser();
    state.votes = readJSON(STORAGE.votes, {});
    state.customWishes = readJSON(STORAGE.customWishes, []);
    state.bookmarks = readJSON(STORAGE.bookmarks, []);
    state.nudges = readJSON(STORAGE.nudges, []);
  }

  /* ---------- Toast ---------- */
  let toastTimer = null;
  // opts.action = { label, onClick } adds a button (e.g. "撤销" after a delete)
  function showToast(msg, opts) {
    let el = document.getElementById("openph-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "openph-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    const action = opts && opts.action;
    el.replaceChildren();
    const text = document.createElement("span");
    text.className = "toast-text";
    text.textContent = msg;
    el.appendChild(text);
    el.classList.toggle("has-action", !!action);
    if (action) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "toast-action";
      b.textContent = action.label;
      b.addEventListener("click", () => {
        clearTimeout(toastTimer);
        el.classList.remove("show");
        action.onClick();
      }, { once: true });
      el.appendChild(b);
    }
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), action ? 5000 : 2600);
  }

  /* ---------- Theme ---------- */
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE.theme, theme);
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      const isDark = theme === "dark";
      btn.setAttribute("aria-label", isDark ? "Switch to Daylight Light Mode" : "Switch to Night Study Dark Mode");
      btn.title = state.lang === "en"
        ? (isDark ? "Daylight mode" : "Night Study dark mode")
        : (isDark ? "切换日光浅色" : "切换夜读深色");
      btn.innerHTML = isDark
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    });
  }

  /* ---------- Bilingual Engine ---------- */
  function t(zh, en) {
    return state.lang === "en" ? en : zh;
  }

  function applyLanguage(lang, persist = true) {
    state.lang = lang;
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
    if (persist) localStorage.setItem(STORAGE.lang, lang);

    // Swap declarative i18n nodes
    document.querySelectorAll("[data-zh][data-en]").forEach((el) => {
      const val = lang === "en" ? el.dataset.en : el.dataset.zh;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
        el.placeholder = val;
      } else {
        el.textContent = val;
      }
    });
    document.querySelectorAll("[data-ph-zh][data-ph-en]").forEach((el) => {
      el.placeholder = lang === "en" ? el.dataset.phEn : el.dataset.phZh;
    });

    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.textContent = lang === "en" ? "中文" : "EN";
      btn.title = lang === "en" ? "切换至中文界面" : "Switch to English UI";
    });

    renderAuthButton();
    applyTheme(state.theme);
    document.dispatchEvent(new CustomEvent("openph:update"));
    // Labels changed width: move the segmented highlights to match
    initAllSegmented(true);
  }

  /* ---------- Shared Data Helpers ---------- */
  const wishesBackend = () => !!(window.OPENPH_CONFIG || {}).wishesBackend && !!api();

  function getAllWishes() {
    if (wishesBackend()) return Array.isArray(state.wishes) ? state.wishes : [];
    return [...state.customWishes, ...window.OPENPH_DATA.wishes];
  }

  const GRADE_LABEL = { teacher: ["老师", "Teacher"], alumni: ["校友", "Alumni"], other: ["", ""] };
  function relTime(iso) {
    const ms = Date.parse(String(iso || "").replace(" ", "T"));
    if (!ms) return { zh: "", en: "" };
    const min = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (min < 1) return { zh: "刚刚", en: "Just now" };
    if (min < 60) return { zh: `${min} 分钟前`, en: `${min} min ago` };
    const h = Math.round(min / 60);
    if (h < 24) return { zh: `${h} 小时前`, en: `${h} h ago` };
    const d = Math.round(h / 24);
    if (d < 30) return { zh: `${d} 天前`, en: `${d} d ago` };
    const day = new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
    return { zh: day, en: day };
  }

  // PocketBase record → the shape board.js / search already render. Text is user input: callers escape it.
  function wishFromRecord(r) {
    const g = GRADE_LABEL[r.grade];
    const note = r.status_note || "";
    return {
      id: r.id,
      backend: true,
      status: r.status,
      category: r.category,
      created: r.created,
      grade: g ? g : [r.grade || "", r.grade || ""],
      time: relTime(r.created),
      verifiedVotes: r.verified_votes || 0,
      anonVotes: r.anon_votes || 0,
      zh: { title: r.title, desc: r.desc, statusNote: note },
      en: { title: r.title, desc: r.desc, statusNote: note }
    };
  }

  let wishLoad = null;
  function loadWishes(force) {
    if (!wishesBackend()) return Promise.resolve();
    if (wishLoad && !force) return wishLoad;
    wishLoad = Promise.all([api().wishList(), api().wishMyVotes(anonId()).catch(() => [])])
      .then(([records, mine]) => {
        state.wishes = records.map(wishFromRecord);
        state.votes = {};
        mine.forEach((id) => { state.votes[id] = true; });
      })
      .catch((err) => {
        console.warn("wishes:", err);
        if (state.wishes === null) state.wishes = "error";
        wishLoad = null;
      })
      .then(() => document.dispatchEvent(new CustomEvent("openph:update")));
    return wishLoad;
  }

  function addWishRecord(r) {
    const w = wishFromRecord(r);
    // The author's own vote is added server-side after the record is returned
    w[isVerified() ? "verifiedVotes" : "anonVotes"] += 1;
    if (!Array.isArray(state.wishes)) state.wishes = [];
    state.wishes.unshift(w);
    state.votes[w.id] = true;
    document.dispatchEvent(new CustomEvent("openph:update"));
  }

  function replaceWishRecord(r) {
    if (!Array.isArray(state.wishes)) return;
    const i = state.wishes.findIndex((w) => w.id === r.id);
    if (i < 0) return;
    if (r.status === "removed") state.wishes.splice(i, 1);
    else state.wishes[i] = wishFromRecord(r);
    document.dispatchEvent(new CustomEvent("openph:update"));
  }

  function getAllResources() {
    return [...window.OPENPH_DATA.studyResources];
  }

  function getWishCounts(wish) {
    if (wish.backend) {
      // Server counts already include my vote
      const userVote = state.votes[wish.id] ? (isVerified() ? "verified" : "anon") : undefined;
      return { verified: wish.verifiedVotes, anon: wish.anonVotes, total: wish.verifiedVotes + wish.anonVotes, userVote };
    }
    // The stored vote is only "I voted"; whether it counts as verified follows the live login state.
    const voted = state.votes[wish.id];
    const userVote = voted ? (isVerified() ? "verified" : "anon") : undefined;
    const verified = wish.verifiedVotes + (userVote === "verified" ? 1 : 0);
    const anon = wish.anonVotes + (userVote === "anon" ? 1 : 0);
    return { verified, anon, total: verified + anon, userVote };
  }

  /* ---------- Dual-Track Voting w/ Anti-Spam Guard ---------- */
  function toggleVote(wishId) {
    const now = Date.now();
    // Anti-spam sliding window: max 6 vote actions per 10 seconds
    state.recentVoteClicks = state.recentVoteClicks.filter((ts) => now - ts < 10000);
    if (state.recentVoteClicks.length >= 6) {
      showToast(t("操作太快啦，请稍等几秒再投票（防刷票保护）", "Slow down slightly — anti-spam protection active."));
      return false;
    }
    state.recentVoteClicks.push(now);

    const backendWish = getAllWishes().find((w) => w.id === wishId && w.backend);
    if (backendWish) {
      api().wishVote(wishId, anonId())
        .then((r) => {
          backendWish.verifiedVotes = r.verified_votes;
          backendWish.anonVotes = r.anon_votes;
          if (r.voted) state.votes[wishId] = true;
          else delete state.votes[wishId];
          if (!r.voted) showToast(t("已取消投票", "Vote removed"));
          else if (r.verified) showToast(t("已投出「校内认证票」· 计入社团立项统计", "Verified student vote recorded."));
          else if (state.user) showToast(t("已投票 · 不是校内邮箱账号，按普通票计", "Vote recorded · not a campus account, counts as standard."));
          else showToast(t("已记录支持 · 用校内邮箱登录可升级为认证票", "Support recorded · Sign in with a campus email to upgrade to a Verified Vote."));
          if (r.voted) track("board:vote");
          document.dispatchEvent(new CustomEvent("openph:update"));
        })
        .catch((err) => showToast(api().friendlyError(err)));
      return true;
    }

    const existing = state.votes[wishId];
    if (existing) {
      delete state.votes[wishId];
      writeJSON(STORAGE.votes, state.votes);
      showToast(t("已取消投票", "Vote removed"));
    } else {
      const mode = isVerified() ? "verified" : "anon";
      state.votes[wishId] = mode;
      writeJSON(STORAGE.votes, state.votes);
      if (mode === "verified") {
        showToast(t("已投出「校内认证票」· 计入社团立项统计", "Verified student vote recorded."));
      } else {
        showToast(t("已记录匿名支持 · 用校内邮箱登录可升级为认证票", "Support recorded · Sign in with a campus email to upgrade to a Verified Vote."));
      }
    }
    document.dispatchEvent(new CustomEvent("openph:update"));
    return true;
  }

  function toggleBookmark(resId) {
    const idx = state.bookmarks.indexOf(resId);
    if (idx >= 0) {
      state.bookmarks.splice(idx, 1);
      showToast(t("已取消收藏", "Removed from bookmarks"));
    } else {
      state.bookmarks.push(resId);
      showToast(t("已收藏到本地", "Bookmarked locally"));
    }
    writeJSON(STORAGE.bookmarks, state.bookmarks);
    document.dispatchEvent(new CustomEvent("openph:update"));
  }

  function toggleNudge(toolId) {
    const idx = state.nudges.indexOf(toolId);
    if (idx >= 0) {
      state.nudges.splice(idx, 1);
      showToast(t("已取消催更", "Upvote removed"));
    } else {
      state.nudges.push(toolId);
      showToast(t("已催更 +1 · 帮社团决定下一个开发优先级", "Upvoted +1 — helps prioritize next sprint"));
    }
    writeJSON(STORAGE.nudges, state.nudges);
    document.dispatchEvent(new CustomEvent("openph:update"));
  }

  /* ---------- Helpers: escaping, current user, avatars ---------- */
  const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
  }

  function api() {
    return window.OpenPHApi || null;
  }

  function syncUser() {
    const rec = api() ? api().currentUser() : null;
    // board.js shows `grade` next to a wish, so never leave it empty
    state.user = rec ? Object.assign({}, rec, { grade: rec.grade || "PH" }) : null;
  }

  function isVerified() {
    return !!(state.user && state.user.campus);
  }

  function displayName(u) {
    if (!u) return "";
    return u.name || (u.email ? String(u.email).split("@")[0] : "") || t("读者", "Reader");
  }

  // size "xl" uses the original image; otherwise a 100x100 thumbnail.
  function avatarHTML(u, size) {
    const id = (u && u.id) || "anon";
    const cls = size === "xl" ? "avatar avatar-xl" : "avatar";
    const url = api() && u && u.avatar ? api().avatarUrl(u, size === "xl" ? "" : "100x100") : "";
    const initial = esc((Array.from(displayName(u))[0] || "?").toUpperCase());
    return `<span class="${cls}" style="${coverStyle(id)}" aria-hidden="true">${url ? `<img src="${esc(url)}" alt="" loading="lazy">` : initial}</span>`;
  }

  /* ---------- Header account button + menu ---------- */
  function guestBtnHTML() {
    return `<button class="auth-btn" type="button" data-auth-btn data-zh="登录" data-en="Sign in" title="${esc(t("用邮箱验证码登录或注册", "Sign in or sign up with an email code"))}">${t("登录", "Sign in")}</button>`;
  }

  function acctHTML() {
    const u = state.user;
    const name = esc(displayName(u));
    return `
      <div class="acct" data-acct>
        <button type="button" class="acct-btn" aria-haspopup="menu" aria-expanded="false" aria-label="${t("账号：", "Account: ")}${name}">${avatarHTML(u)}<span class="acct-name">${name}</span></button>
        <div class="acct-menu" role="menu" hidden>
          <div class="acct-menu-head"><strong>${name}</strong><span>${u.campus ? t("校内认证", "Verified PH") : t("普通账号", "Standard account")}</span></div>
          <a href="me.html" role="menuitem">${t("我的借阅证", "My reader card")}</a>
          <a href="upload.html" role="menuitem">${t("上传资料", "Upload")}</a>
          ${u.role === "moderator" ? `<a href="review.html" role="menuitem" class="acct-review">${t("审核台", "Review desk")}<span class="acct-count" data-review-count hidden></span></a><a href="stats.html" role="menuitem">${t("使用统计", "Usage stats")}</a><a href="admins.html" role="menuitem">${t("管理审核员", "Moderators")}</a>` : ""}
          <button type="button" class="danger" role="menuitem" data-logout>${t("退出登录", "Sign out")}</button>
        </div>
      </div>`;
  }

  function renderAuthButton() {
    document.querySelectorAll("[data-auth-btn], .acct").forEach((el) => {
      if (state.user) {
        el.outerHTML = acctHTML();
      } else if (el.classList.contains("acct")) {
        el.outerHTML = guestBtnHTML();
      } else {
        el.classList.remove("signed-in");
        el.textContent = t("登录", "Sign in");
        el.title = t("用邮箱验证码登录或注册", "Sign in or sign up with an email code");
      }
    });
    refreshReviewBadge();
  }

  // Moderators: show how many uploads are waiting, on the avatar and in the menu
  function refreshReviewBadge() {
    const api = window.OpenPHApi;
    if (!state.user || state.user.role !== "moderator" || !api || !api.pendingCount) return;
    api.pendingCount().then((n) => {
      document.querySelectorAll("[data-review-count]").forEach((el) => {
        el.textContent = n;
        el.hidden = n === 0;
      });
      document.querySelectorAll(".acct-btn").forEach((b) => b.classList.toggle("has-pending", n > 0));
    }).catch(() => {});
  }

  function closeAcctMenus() {
    document.querySelectorAll(".acct-menu").forEach((m) => { m.hidden = true; });
    document.querySelectorAll(".acct-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
  }

  function handleAuthChange() {
    syncUser();
    renderAuthButton();
    document.dispatchEvent(new CustomEvent("openph:auth", { detail: { user: state.user } }));
    document.dispatchEvent(new CustomEvent("openph:update"));
  }

  /* ---------- Sign in / sign up modal (email code, 3 steps) ---------- */
  let resendTimer = null;
  function clearResendTimer() {
    if (resendTimer) clearInterval(resendTimer);
    resendTimer = null;
  }

  function ensureAuthModal() {
    if (document.getElementById("auth-modal")) return;
    const html = `
      <div class="modal-backdrop" id="auth-modal" aria-hidden="true">
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
          <div class="modal-head">
            <div>
              <h2 id="auth-modal-title"></h2>
              <p class="modal-sub" id="auth-modal-sub"></p>
            </div>
            <button class="modal-close" type="button" data-close-modal aria-label="Close">×</button>
          </div>
          <div id="auth-modal-body"></div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", html);
    const backdrop = document.getElementById("auth-modal");
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop || e.target.closest("[data-close-modal]")) {
        closeModal("auth-modal");
      }
    });
  }

  function authEls() {
    return {
      title: document.getElementById("auth-modal-title"),
      sub: document.getElementById("auth-modal-sub"),
      body: document.getElementById("auth-modal-body")
    };
  }

  function showAuthError(msg) {
    const el = document.getElementById("auth-error");
    if (!el) return;
    el.textContent = msg || "";
    el.hidden = !msg;
  }

  function openAuthModal(afterAction) {
    if (state.user) {
      if (typeof afterAction === "function") {
        afterAction();
      } else {
        showToast(isVerified()
          ? t("你已经登录了", "You're already signed in")
          : t("你已登录，但不是校内认证账号，投票按普通票计算。", "Signed in, but not a campus-verified account — votes count as standard."));
      }
      return;
    }
    state.pendingAfterAuth = afterAction || null;
    ensureAuthModal();
    renderEmailStep("");
    const modal = document.getElementById("auth-modal");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }

  function renderEmailStep(prefill) {
    const { title, sub, body } = authEls();
    clearResendTimer();
    title.textContent = t("登录 / 注册", "Sign in / Sign up");
    sub.textContent = t(
      "输入邮箱，我们发一个 6 位验证码。没有账号会自动注册。",
      "Enter your email and we'll send a 6-digit code. New emails are registered automatically."
    );
    body.innerHTML = `
      <form id="auth-email-form" novalidate>
        <div class="form-group">
          <label for="auth-email-input">${t("邮箱", "Email")}</label>
          <input class="input-field" id="auth-email-input" type="email" required
            placeholder="you@example.com" autocomplete="email" value="${esc(prefill)}">
        </div>
        <ul class="auth-rules" id="auth-rules">
          <li>${t("PH 校内邮箱：", "PH school email: ")}<b id="auth-campus-domain">${t("学校发的邮箱", "the one the school gave you")}</b>${t("。登录后是校内认证账号，上传的资料直接上架。", ". You get a verified account and your uploads go live right away.")}</li>
          <li>${t("其他邮箱（QQ、163、Gmail 等）也能登录，上传的资料要先审核。", "Other emails (QQ, 163, Gmail…) work too; their uploads are reviewed first.")}</li>
        </ul>
        <div class="form-error" id="auth-error" hidden></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px">
          <button type="button" class="btn btn-secondary btn-sm" data-close-modal>${t("暂不登录", "Cancel")}</button>
          <button type="submit" class="btn btn-primary btn-sm" id="auth-email-submit">${t("发送验证码", "Send code")}</button>
        </div>
      </form>
    `;
    const input = body.querySelector("#auth-email-input");
    const submit = body.querySelector("#auth-email-submit");
    if (window.OpenPHApi && window.OpenPHApi.campusDomains) {
      window.OpenPHApi.campusDomains().then((list) => {
        const el = document.getElementById("auth-campus-domain");
        if (el && list.length) el.textContent = list.map((d) => "@" + d).join(t("、", ", "));
      });
    }
    setTimeout(() => input.focus(), 30);

    body.querySelector("#auth-email-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = input.value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        showAuthError(t("请输入有效的邮箱", "Please enter a valid email"));
        return;
      }
      if (!api()) {
        showAuthError(t("暂时连不上服务器", "Can't reach the server right now"));
        return;
      }
      showAuthError("");
      submit.disabled = true;
      submit.textContent = t("发送中…", "Sending…");
      try {
        const otpId = await api().requestCode(email);
        track("auth:code");
        renderCodeStep(email, otpId);
      } catch (err) {
        showAuthError(authErrorText(err));
        submit.disabled = false;
        submit.textContent = t("发送验证码", "Send code");
      }
    });
  }

  function authErrorText(err) {
    const zh = api() ? api().friendlyError(err) : "暂时连不上服务器";
    if (zh === "暂时连不上服务器") return t(zh, "Can't reach the server right now");
    if (zh === "操作太频繁，请稍后再试") return t(zh, "Too many attempts — please try again later");
    return zh;
  }

  function renderCodeStep(email, otpId) {
    const { title, sub, body } = authEls();
    clearResendTimer();
    title.textContent = t("输入验证码", "Enter the code");
    sub.innerHTML = t(
      `验证码已发到 <strong>${esc(email)}</strong>，10 分钟内有效。没收到可以看看垃圾箱。`,
      `Code sent to <strong>${esc(email)}</strong>. Valid for 10 minutes — check your spam folder if it doesn't show up.`
    );
    body.innerHTML = `
      <form id="auth-code-form" novalidate>
        <input class="code-input" id="auth-code-input" inputmode="numeric" maxlength="6"
          autocomplete="one-time-code" placeholder="••••••" aria-label="${esc(t("6 位验证码", "6-digit code"))}">
        <div class="form-error" id="auth-error" hidden></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:18px;flex-wrap:wrap">
          <span style="display:flex;gap:4px">
            <button type="button" class="btn btn-ghost btn-sm" id="auth-resend" disabled></button>
            <button type="button" class="btn btn-ghost btn-sm" id="auth-change-email">${t("换个邮箱", "Change email")}</button>
          </span>
          <button type="submit" class="btn btn-primary btn-sm" id="auth-code-submit">${t("登录", "Sign in")}</button>
        </div>
      </form>
    `;
    const form = body.querySelector("#auth-code-form");
    const input = body.querySelector("#auth-code-input");
    const submit = body.querySelector("#auth-code-submit");
    const resend = body.querySelector("#auth-resend");
    let currentOtp = otpId;
    let busy = false;
    setTimeout(() => input.focus(), 30);

    function startCountdown(seconds) {
      clearResendTimer();
      let left = seconds;
      const paint = () => {
        resend.disabled = left > 0;
        resend.textContent = left > 0 ? t(`重新发送 (${left}s)`, `Resend (${left}s)`) : t("重新发送", "Resend");
      };
      paint();
      resendTimer = setInterval(() => {
        if (!document.body.contains(resend)) { clearResendTimer(); return; }
        left -= 1;
        paint();
        if (left <= 0) clearResendTimer();
      }, 1000);
    }
    startCountdown(60);

    resend.addEventListener("click", async () => {
      resend.disabled = true;
      showAuthError("");
      try {
        currentOtp = await api().requestCode(email);
        showToast(t("验证码已重新发送", "Code sent again"));
        startCountdown(60);
      } catch (err) {
        showAuthError(authErrorText(err));
        resend.disabled = false;
      }
    });
    body.querySelector("#auth-change-email").addEventListener("click", () => renderEmailStep(email));

    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 6);
      if (input.value.length === 6) form.requestSubmit();
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy) return;
      const code = input.value.trim();
      if (code.length !== 6) {
        showAuthError(t("请输入完整的 6 位验证码", "Please enter all 6 digits"));
        return;
      }
      busy = true;
      showAuthError("");
      submit.disabled = true;
      try {
        const auth = await api().verifyCode(currentOtp, code);
        track("auth:login");
        clearResendTimer();
        if (!auth.record.name) renderNameStep();
        else finishLogin();
      } catch (err) {
        const msg = (err && err.response && err.response.message) || "";
        showAuthError(err && err.status === 400 && !/[㐀-鿿]/.test(msg)
          ? t("验证码不对或已过期，请重新输入", "That code is wrong or expired")
          : authErrorText(err));
        input.select();
      } finally {
        busy = false;
        submit.disabled = false;
      }
    });
  }

  function renderNameStep() {
    const { title, sub, body } = authEls();
    clearResendTimer();
    title.textContent = t("给自己起个昵称", "Pick a display name");
    sub.textContent = t("昵称会显示在你上传的资料旁边，之后可以在借阅证里修改。", "It's shown next to what you upload. You can change it later on your reader card.");
    body.innerHTML = `
      <form id="auth-name-form" novalidate>
        <div class="form-group">
          <label for="auth-name-input"><span>${t("昵称", "Display name")}</span><span class="field-count" data-count-for="auth-name-input">0/24</span></label>
          <input class="input-field" id="auth-name-input" maxlength="24" required autocomplete="nickname">
        </div>
        <ul class="auth-rules" id="auth-rules">
          <li>${t("PH 校内邮箱：", "PH school email: ")}<b id="auth-campus-domain">${t("学校发的邮箱", "the one the school gave you")}</b>${t("。登录后是校内认证账号，上传的资料直接上架。", ". You get a verified account and your uploads go live right away.")}</li>
          <li>${t("其他邮箱（QQ、163、Gmail 等）也能登录，上传的资料要先审核。", "Other emails (QQ, 163, Gmail…) work too; their uploads are reviewed first.")}</li>
        </ul>
        <div class="form-error" id="auth-error" hidden></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px">
          <button type="button" class="btn btn-secondary btn-sm" id="auth-name-skip">${t("先不设置", "Skip")}</button>
          <button type="submit" class="btn btn-primary btn-sm" id="auth-name-submit">${t("完成", "Done")}</button>
        </div>
      </form>
    `;
    const input = body.querySelector("#auth-name-input");
    const count = body.querySelector("[data-count-for]");
    const submit = body.querySelector("#auth-name-submit");
    setTimeout(() => input.focus(), 30);
    input.addEventListener("input", () => { count.textContent = `${input.value.length}/24`; });
    body.querySelector("#auth-name-skip").addEventListener("click", () => finishLogin());
    body.querySelector("#auth-name-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) {
        showAuthError(t("昵称不能为空", "Please enter a name"));
        return;
      }
      showAuthError("");
      submit.disabled = true;
      try {
        await api().updateProfile({ name });
        finishLogin();
      } catch (err) {
        showAuthError(authErrorText(err));
        submit.disabled = false;
      }
    });
  }

  function finishLogin() {
    closeModal("auth-modal");
    syncUser();
    const name = displayName(state.user);
    if (wishesBackend()) {
      api().wishClaim(anonId())
        .then((r) => {
          if (r && r.claimed > 0 && isVerified()) {
            showToast(t(`你之前的 ${r.claimed} 票已计为「校内认证票」`, `Your ${r.claimed} earlier vote(s) now count as Verified Votes.`));
          }
        })
        .catch(() => {})
        .then(() => loadWishes(true));
    }
    const votes = wishesBackend() ? 0 : Object.keys(state.votes).length;
    if (isVerified() && votes > 0) {
      showToast(t(`欢迎，${name}！你之前的 ${votes} 票已计为「校内认证票」`, `Welcome, ${name}! Your ${votes} earlier vote(s) now count as Verified Votes.`));
    } else {
      showToast(t(`欢迎，${name}`, `Welcome, ${name}`));
    }
    if (typeof state.pendingAfterAuth === "function") {
      const cb = state.pendingAfterAuth;
      state.pendingAfterAuth = null;
      setTimeout(cb, 120);
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === "auth-modal") clearResendTimer();
    el.classList.remove("open");
    el.setAttribute("aria-hidden", "true");
  }

  /* ---------- Global Search & Cmd+K Palette ---------- */
  function queryAll(q) {
    const term = (q || "").trim().toLowerCase();
    const tools = window.OPENPH_DATA.tools.filter((item) => {
      if (!term) return true;
      const hay = `${item.zh.name} ${item.zh.desc} ${item.en.name} ${item.en.desc} ${item.tags.join(" ")}`.toLowerCase();
      return hay.includes(term);
    });
    const resources = getAllResources().filter((item) => {
      if (!term) return true;
      const hay = `${item.curriculum} ${item.subject} ${item.zh.title} ${item.zh.note} ${item.en.title} ${item.en.note}`.toLowerCase();
      return hay.includes(term);
    });
    const wishes = getAllWishes().filter((item) => {
      if (!term) return true;
      const hay = `${item.backend ? "" : item.id} ${item.zh.title} ${item.zh.desc} ${item.en.title} ${item.en.desc}`.toLowerCase();
      return hay.includes(term);
    });
    // Course roadmaps and cheat sheets from study-data.js
    const study = window.OPENPH_STUDY || {};
    const txt = (v) => (v && typeof v === "object" ? `${v.zh || ""} ${v.en || ""}` : v || "");
    const courses = (study.courses || []).filter((c) => {
      if (!term) return false;
      const hay = `${c.name} ${c.subject || ""} ${c.units.map((u) => `${u.title} ${(u.topics || []).map(txt).join(" ")}`).join(" ")}`.toLowerCase();
      return hay.includes(term);
    });
    const sheets = (study.cheatSheets || []).filter((s) => {
      if (!term) return false;
      const course = (study.courses || []).find((c) => c.id === s.course);
      const hay = `${txt(s.title)} ${course ? course.name : ""} ${s.items.map((i) => txt(i.q)).join(" ")}`.toLowerCase();
      return hay.includes(term);
    });
    if (term) {
      track("search:query", { once: true });
      if (!tools.length && !resources.length && !wishes.length && !courses.length && !sheets.length) {
        track("search:empty", { once: true });
      }
    }
    return { tools, resources, wishes, courses, sheets };
  }

  function renderSearchMarkup(results) {
    const { tools, resources, wishes } = results;
    const courses = results.courses || [];
    const sheets = results.sheets || [];
    if (!tools.length && !resources.length && !wishes.length && !courses.length && !sheets.length) {
      return `<div class="sr-empty">${t("没有找到匹配内容，试试搜“AP”、“GPA”、“DDL”或“错题”", "No matches found. Try AP, GPA, deadline, or mistakes.")}</div>`;
    }
    let html = "";
    if (tools.length) {
      html += `<div class="sr-group"><div class="sr-label">${t("校园工具", "Tools")}</div>`;
      tools.slice(0, 4).forEach((item) => {
        const copy = item[state.lang];
        const href = item.href ? item.href : (item.workbenchTab ? `tools.html?tool=${item.workbenchTab}#workbench` : "tools.html");
        html += `<a class="sr-item" href="${href}" data-sr-tool="${item.workbenchTab || ""}">
          <div class="sr-item-l">
            <span class="mini-cover" style="${coverStyle(item.id)}" aria-hidden="true">${item.glyph}</span>
            <div style="min-width:0">
              <div class="sr-item-title">${copy.name}</div>
              <div class="sr-item-sub">${copy.desc}</div>
            </div>
          </div>
          <span class="tag ${item.live ? "tag-brand" : "tag-neutral"}">${copy.badge}</span>
        </a>`;
      });
      html += `</div>`;
    }
    if (courses.length || sheets.length) {
      const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      const pick = (v) => (v && typeof v === "object" ? v[state.lang] || v.zh || v.en : v || "");
      html += `<div class="sr-group"><div class="sr-label">${t("课程路线图和速查卡", "Course roadmaps & cheat sheets")}</div>`;
      courses.slice(0, 3).forEach((c) => {
        html += `<a class="sr-item" href="study.html?course=${encodeURIComponent(c.id)}">
          <div class="sr-item-l"><div style="min-width:0">
            <div class="sr-item-title">${esc(c.name)}</div>
            <div class="sr-item-sub">${t(`课程路线图 · ${c.units.length} 个 Unit`, `Course roadmap · ${c.units.length} units`)}</div>
          </div></div>
          <span class="tag tag-neutral">${t("路线图", "Roadmap")}</span>
        </a>`;
      });
      sheets.slice(0, 3).forEach((s) => {
        html += `<a class="sr-item" href="study.html?view=sheets&amp;sheet=${encodeURIComponent(s.id)}">
          <div class="sr-item-l"><div style="min-width:0">
            <div class="sr-item-title">${esc(pick(s.title))}</div>
            <div class="sr-item-sub">${t(`速查卡 · ${s.items.length} 条`, `Cheat sheet · ${s.items.length} items`)}</div>
          </div></div>
          <span class="tag tag-neutral">${t("速查卡", "Cheat sheet")}</span>
        </a>`;
      });
      html += `</div>`;
    }
    if (resources.length) {
      html += `<div class="sr-group"><div class="sr-label">${t("学习资料", "Study Hub")}</div>`;
      resources.slice(0, 4).forEach((item) => {
        const copy = item[state.lang];
        html += `<a class="sr-item" href="study.html?open=${item.id}">
          <div class="sr-item-l">
            <span class="mini-cover" style="${coverStyle(item.id)}" aria-hidden="true">${item.glyph}</span>
            <div style="min-width:0">
              <div class="sr-item-title">${copy.title}</div>
              <div class="sr-item-sub">${item.curriculum} · ${item.subject} · ${item.sourceLabel[state.lang]}</div>
            </div>
          </div>
          <span class="tag tag-neutral">${item.curriculum}</span>
        </a>`;
      });
      html += `</div>`;
    }
    if (wishes.length) {
      html += `<div class="sr-group"><div class="sr-label">${t("痛点许愿池", "Campus Wishes")}</div>`;
      wishes.slice(0, 3).forEach((item) => {
        const copy = item[state.lang];
        const counts = getWishCounts(item);
        html += `<a class="sr-item" href="board.html#${esc(item.id)}">
          <div class="sr-item-l" style="min-width:0">
            ${item.backend ? "" : `<span class="wish-id">${item.id}</span>`}
            <div class="sr-item-title">${esc(copy.title)}</div>
          </div>
          <span class="tag tag-brand">${counts.verified} ${t("认证票", "verified")}</span>
        </a>`;
      });
      html += `</div>`;
    }
    return html;
  }

  function ensureCmdPalette() {
    if (document.getElementById("cmd-modal")) return;
    const html = `
      <div class="modal-backdrop" id="cmd-modal" aria-hidden="true">
        <div class="cmd-card" role="dialog" aria-modal="true" aria-label="Quick search">
          <div class="cmd-input-wrap">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ink-3)"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>
            <input id="cmd-input" type="text" autocomplete="off">
            <span class="kbd">ESC</span>
          </div>
          <div class="cmd-list" id="cmd-list"></div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", html);
    const backdrop = document.getElementById("cmd-modal");
    const input = document.getElementById("cmd-input");
    const list = document.getElementById("cmd-list");

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal("cmd-modal");
    });
    input.addEventListener("input", () => {
      list.innerHTML = renderSearchMarkup(queryAll(input.value));
    });
  }

  function openCmdPalette() {
    // On home page, focus the hero Spotlight bar directly!
    const homeInput = document.getElementById("home-search-input");
    if (homeInput) {
      homeInput.focus();
      homeInput.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    ensureCmdPalette();
    const modal = document.getElementById("cmd-modal");
    const input = document.getElementById("cmd-input");
    const list = document.getElementById("cmd-list");
    input.placeholder = t("搜索工具、学习资料或校园痛点…", "Search tools, study guides, or campus wishes...");
    input.value = "";
    list.innerHTML = renderSearchMarkup(queryAll(""));
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    setTimeout(() => input.focus(), 30);
  }

  /* ---------- Global Bindings ---------- */
  function bindGlobalEvents() {
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyTheme(state.theme === "dark" ? "light" : "dark");
      });
    });

    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyLanguage(state.lang === "en" ? "zh" : "en", true);
      });
    });

    // Delegated so buttons rendered later (header swap, PJAX pages) also work
    document.addEventListener("click", (e) => {
      const opener = e.target.closest("[data-auth-btn], [data-open-auth]");
      if (opener) {
        e.preventDefault();
        openAuthModal();
        return;
      }
      const acctBtn = e.target.closest(".acct-btn");
      if (acctBtn) {
        const menu = acctBtn.parentElement.querySelector(".acct-menu");
        const willOpen = menu.hidden;
        closeAcctMenus();
        menu.hidden = !willOpen;
        acctBtn.setAttribute("aria-expanded", String(willOpen));
        return;
      }
      if (e.target.closest("[data-logout]")) {
        closeAcctMenus();
        if (api()) api().logout();
        showToast(t("已退出登录", "Signed out"));
        loadWishes(true);
        return;
      }
      if (!e.target.closest(".acct")) closeAcctMenus();
    });

    if (api()) api().onAuthChange(handleAuthChange);

    document.querySelectorAll("[data-open-cmd]").forEach((btn) => {
      btn.addEventListener("click", openCmdPalette);
    });

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCmdPalette();
      }
      if (e.key === "Escape") {
        closeModal("auth-modal");
        closeModal("cmd-modal");
        closeModal("submit-wish-modal");
        closeAcctMenus();
      }
    });
  }

  const pageRegistry = {};
  const loadedScripts = new Set();
  const pageCache = new Map();
  let activePageRender = null;
  let isNavigating = false;

  const PAGE_SCRIPTS = {
    home: "assets/home.js",
    // A page may need several scripts; they load in order and the last one registers the page.
    tools: ["assets/tools-ddl.js", "assets/tools-mistakes.js", "assets/tools.js"],
    clubs: "assets/clubs.js",
    study: ["assets/study-plan.js", "assets/study.js"],
    board: "assets/board.js",
    tree: ["assets/tree-art.js", "assets/tree.js"],
    mytree: ["vendor/qrcode-generator@1.4.4/qrcode.js", "assets/tree-art.js", "assets/mytree.js"]
  };

  /* ---------- Sliding Indicators (Nav Underline + Segmented Pills) ---------- */
  function updateNavIndicator(instant) {
    const nav = document.querySelector(".nav-links");
    if (!nav) return;
    let bar = nav.querySelector(".nav-indicator");
    if (!bar) {
      bar = document.createElement("span");
      bar.className = "nav-indicator";
      bar.setAttribute("aria-hidden", "true");
      nav.appendChild(bar);
    }
    const active = nav.querySelector("a.active");
    if (!active || active.offsetWidth === 0) {
      bar.style.opacity = "0";
      return;
    }
    if (instant) bar.style.transition = "none";
    bar.style.width = active.offsetWidth + "px";
    bar.style.transform = `translateX(${active.offsetLeft}px)`;
    bar.style.opacity = "1";
    if (instant) {
      bar.getBoundingClientRect();
      bar.style.transition = "";
    }
  }

  // Button widths change after a language switch or when web fonts finish loading;
  // watch them so the highlight never stays at an old size or position.
  const segObserver = typeof ResizeObserver === "function"
    ? new ResizeObserver((entries) => {
      const segs = new Set(entries.map((en) => en.target.closest(".segmented")).filter(Boolean));
      segs.forEach((s) => syncSegmented(s, true));
    })
    : null;

  function syncSegmented(seg, instant) {
    if (!seg) return;
    let thumb = seg.querySelector(".seg-thumb");
    if (!thumb) {
      thumb = document.createElement("span");
      thumb.className = "seg-thumb";
      thumb.setAttribute("aria-hidden", "true");
      seg.prepend(thumb);
      seg.classList.add("has-thumb");
    }
    if (segObserver && !seg.__segWatched) {
      seg.__segWatched = true;
      seg.querySelectorAll("button").forEach((b) => segObserver.observe(b));
    }
    const active = seg.querySelector("button.active");
    if (!active || active.offsetWidth === 0) {
      thumb.style.opacity = "0";
      return;
    }
    if (instant) thumb.style.transition = "none";
    thumb.style.opacity = "1";
    thumb.style.width = active.offsetWidth + "px";
    thumb.style.transform = `translateX(${active.offsetLeft}px)`;
    if (instant) {
      thumb.getBoundingClientRect();
      thumb.style.transition = "";
    }
  }

  // Horizontal scrollers (filter chips): fade the edge that has more hidden behind it
  function updateScrollFade(el) {
    if (!el || !el.isConnected) return;
    const max = el.scrollWidth - el.clientWidth;
    el.classList.toggle("has-more-left", el.scrollLeft > 4);
    el.classList.toggle("has-more-right", max - el.scrollLeft > 4);
  }
  function watchScrollFade(el) {
    if (!el) return;
    el.classList.add("scroll-fade");
    if (!el.__fadeBound) {
      el.__fadeBound = true;
      el.addEventListener("scroll", () => updateScrollFade(el), { passive: true });
      const onResize = () => { if (!el.isConnected) window.removeEventListener("resize", onResize); else updateScrollFade(el); };
      window.addEventListener("resize", onResize, { passive: true });
    }
    updateScrollFade(el);
  }

  function initAllSegmented(instant) {
    document.querySelectorAll(".segmented").forEach((seg) => syncSegmented(seg, instant));
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => initAllSegmented(true));

  /* ---------- PJAX Zero-Flash Smooth Page Router ---------- */
  function loadScriptOnce(src) {
    if (!src || loadedScripts.has(src)) return Promise.resolve();
    if (document.querySelector(`script[src="${src}"]`)) {
      loadedScripts.add(src);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => { loadedScripts.add(src); resolve(); };
      s.onerror = () => resolve();
      document.body.appendChild(s);
    });
  }

  function fetchPageHTML(url) {
    const cleanKey = new URL(url, window.location.href).pathname;
    if (pageCache.has(cleanKey)) return Promise.resolve(pageCache.get(cleanKey));
    return fetch(url, { credentials: "same-origin" })
      .then((res) => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then((html) => {
        pageCache.set(cleanKey, html);
        return html;
      });
  }

  function prefetchSiblings() {
    const pages = ["index.html", "study.html", "tools.html", "board.html"];
    if ((window.OPENPH_CONFIG || {}).clubsEnabled) pages.push("clubs.html");
    pages.forEach((p) => {
      const u = new URL(p, window.location.href);
      if (u.pathname !== window.location.pathname && !pageCache.has(u.pathname)) {
        fetchPageHTML(u.href).catch(() => {});
      }
    });
  }

  function syncActiveNav(pathname) {
    const file = pathname.split("/").pop() || "index.html";
    const match = (href) => {
      const target = (href || "").split("/").pop().split("?")[0].split("#")[0] || "index.html";
      return target === file || (file === "" && target === "index.html");
    };
    document.querySelectorAll(".nav-links a, .mobile-dock a").forEach((a) => {
      const on = match(a.getAttribute("href"));
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    requestAnimationFrame(() => updateNavIndicator(false));
  }

  const FULL_LOAD_PAGES = ["me", "upload", "review", "stats", "admins", "games", "gomoku", "connect4", "chess"];
  function needsFullLoad(url) {
    const file = url.pathname.split("/").pop();
    return FULL_LOAD_PAGES.some((p) => file === p + ".html") || FULL_LOAD_PAGES.includes(document.body.dataset.page);
  }

  async function navigateTo(rawUrl, push = true) {
    if (isNavigating) return;
    const targetUrl = new URL(rawUrl, window.location.href);

    // Account pages carry their own overlays and scripts: always do a full page load
    if (needsFullLoad(targetUrl)) {
      window.location.href = targetUrl.href;
      return;
    }

    // Same page hash scroll only
    if (targetUrl.pathname === window.location.pathname && targetUrl.search === window.location.search) {
      if (targetUrl.hash) {
        const el = document.querySelector(targetUrl.hash);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    isNavigating = true;
    closeModal("cmd-modal");
    if (window.OpenPHViewer) window.OpenPHViewer.close();
    closeModal("auth-modal");

    const mainEl = document.querySelector("main");
    if (mainEl) {
      mainEl.classList.remove("page-entering");
      mainEl.classList.add("page-leaving");
    }

    try {
      const [html] = await Promise.all([
        fetchPageHTML(targetUrl.href),
        new Promise((r) => setTimeout(r, 135))
      ]);

      const doc = new DOMParser().parseFromString(html, "text/html");
      const nextMain = doc.querySelector("main");
      if (!nextMain || !mainEl) {
        window.location.href = targetUrl.href;
        return;
      }

      // Remove old page-specific overlays before mounting new ones
      ["submit-wish-modal"].forEach((id) => {
        const old = document.getElementById(id);
        if (old) old.remove();
      });

      const oldTitle = document.querySelector("title");
      const newTitle = doc.querySelector("title");
      if (oldTitle && newTitle) {
        ["zh", "en"].forEach((k) => {
          if (newTitle.dataset[k]) oldTitle.dataset[k] = newTitle.dataset[k]; else delete oldTitle.dataset[k];
        });
      }
      document.title = doc.title;
      document.body.dataset.page = doc.body.dataset.page || "";
      document.body.dataset.defaultLang = doc.body.dataset.defaultLang || "zh";

      mainEl.innerHTML = nextMain.innerHTML;

      // Mount page-specific modals/drawers from target doc
      ["submit-wish-modal"].forEach((id) => {
        const overlay = doc.getElementById(id);
        if (overlay) document.body.appendChild(document.importNode(overlay, true));
      });

      // Swap footer cleanly too
      const curFooter = document.querySelector(".site-footer");
      const nextFooter = doc.querySelector(".site-footer");
      if (curFooter && nextFooter) curFooter.innerHTML = nextFooter.innerHTML;

      if (push) history.pushState({}, "", targetUrl.href);

      syncActiveNav(targetUrl.pathname);

      const pageName = document.body.dataset.page;

      // Respect Impact default English unless user explicitly switched
      const savedLang = localStorage.getItem(STORAGE.lang);
      const urlLang = targetUrl.searchParams.get("lang");
      if (urlLang === "en" || urlLang === "zh") state.lang = urlLang;
      else if (pageName === "impact" && !savedLang) state.lang = "en";
      else if (savedLang) state.lang = savedLang;
      else state.lang = document.body.dataset.defaultLang || "zh";

      activePageRender = null;
      trackPage(pageName);
      for (const src of [].concat(PAGE_SCRIPTS[pageName] || [])) await loadScriptOnce(src);
      if (pageRegistry[pageName]) pageRegistry[pageName]();

      applyLanguage(state.lang, false);

      // Animate in
      mainEl.classList.remove("page-leaving");
      void mainEl.offsetWidth;
      mainEl.classList.add("page-entering");

      if (targetUrl.hash) {
        const anchor = document.querySelector(targetUrl.hash);
        if (anchor) anchor.scrollIntoView({ behavior: "auto", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
      }

      requestAnimationFrame(() => initAllSegmented(true));
    } catch {
      window.location.href = targetUrl.href;
    } finally {
      isNavigating = false;
    }
  }

  function bindPjaxLinks() {
    document.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const a = e.target.closest("a[href]");
      if (!a) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (!url.pathname.endsWith(".html") && !url.pathname.endsWith("/")) return;
      if (needsFullLoad(url)) return;
      e.preventDefault();
      navigateTo(url.href, true);
    });

    window.addEventListener("popstate", () => {
      navigateTo(window.location.href, false);
    });

    // Keep sliding indicators aligned on resize
    window.addEventListener("resize", () => {
      updateNavIndicator(true);
      initAllSegmented(true);
    });

    // Watch clicks inside any .segmented to smoothly slide its pill
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".segmented button");
      if (!btn) return;
      const seg = btn.closest(".segmented");
      requestAnimationFrame(() => syncSegmented(seg, false));
    });
  }

  /* ---------- Library covers (tools & resources drawn as books) ---------- */
  const COVER_RECIPES = [
    { c1: "#9DBCEB", c2: "#D7DFDC", c3: "#EEF2F1", band: "12.5%", ink: "rgba(20,20,20,0.5)" },
    { c1: "#E07C55", c2: "#E8838A", c3: "#F4B9A8", band: "14%", ink: "rgba(255,255,255,0.92)" },
    { c1: "#E9BC7A", c2: "#EADCC6", c3: "#F2C98C", band: "50%", ink: "rgba(20,20,20,0.5)" },
    { c1: "#C3B2EE", c2: "#E7DCF7", c3: "#A89AE6", band: "6.25%", ink: "rgba(255,255,255,0.92)" },
    { c1: "#6FA58F", c2: "#CFE2D7", c3: "#F2E28A", band: "20%", ink: "rgba(20,20,20,0.5)" },
    { c1: "#F2E28A", c2: "#EFB3C0", c3: "#FBF3CF", band: "16.66%", ink: "rgba(20,20,20,0.5)" },
    { c1: "#4A8FD6", c2: "#BED3EC", c3: "#E8F0F9", band: "10%", ink: "rgba(255,255,255,0.92)" }
  ];
  const COVER_BY_ID = {
    "gpa-planner": 4,
    "final-target": 3,
    "ap-estimator": 2,
    "ddl-board": 1,
    "mistake-log": 0,
    "sec-study": 0,
    "sec-clubs": 5,
    "sec-tools": 4,
    "sec-board": 1
  };
  function coverRecipe(id) {
    let i = COVER_BY_ID[id];
    if (i === undefined) {
      let h = 0;
      for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      i = h % COVER_RECIPES.length;
    }
    return COVER_RECIPES[i];
  }
  function coverStyle(id) {
    const r = coverRecipe(id);
    return `--c1:${r.c1};--c2:${r.c2};--c3:${r.c3};--band:${r.band};--cover-ink:${r.ink}`;
  }

  /* ---------- Subject covers ----------
     One colour and one short name per subject, so a resource's subject reads at a glance.
     Subjects are typed freely by uploaders ("AP Chemistry", "Chem", "化学"), so match loosely. */
  const SUBJECTS = [
    [/chem|化学/i, "化学", "Chem", "#2F7D62"],
    [/phys|物理/i, "物理", "Phys", "#2F64B0"],
    [/environ|环境/i, "环境", "Env", "#5E7F2E"],
    [/bio|生物/i, "生物", "Bio", "#4E8A3A"],
    [/stat|统计/i, "统计", "Stats", "#8A4F9E"],
    [/calc|math|微积分|数学/i, "数学", "Math", "#5B4BA8"],
    [/comput|\bcs[ap]?\b|编程|计算机/i, "CS", "CS", "#3A4048"],
    [/english|literature|英语|英文|文学/i, "英语", "Eng", "#C2503A"],
    [/econ|micro|macro|经济/i, "经济", "Econ", "#B07A14"],
    [/psych|心理/i, "心理", "Psych", "#B84E75"],
    [/hist|历史/i, "历史", "Hist", "#8A5A3B"],
    [/gov|polit|政治/i, "政治", "Gov", "#27466B"],
    [/geo|地理/i, "地理", "Geo", "#2E7F8F"],
    [/chinese|语文|中文/i, "语文", "Chinese", "#9C3535"],
    [/spanish|french|german|japanese|latin|语言/i, "语言", "Lang", "#9C3535"],
    [/\bart\b|drawing|design|music|艺术|美术|音乐/i, "艺术", "Arts", "#C9702A"]
  ];

  function subjectInfo(subject) {
    const s = String(subject || "").replace(/^ap\s+/i, "").trim();
    const hit = SUBJECTS.find(([re]) => re.test(s));
    if (hit) return { zh: hit[1], en: hit[2], color: hit[3] };
    const short = Array.from(s).slice(0, 2).join("") || "?";
    return { zh: short, en: short, color: "#76746E" };
  }

  // A small book: the subject's colour, its name in big type, the English short name under it
  function subjectCover(subject, cls = "") {
    const i = subjectInfo(subject);
    const en = state.lang === "en";
    return `<span class="subj-cover ${cls}" style="--sc:${i.color}" aria-hidden="true"><b>${esc(en ? i.en : i.zh)}</b>${en || i.zh === i.en ? "" : `<i>${esc(i.en)}</i>`}</span>`;
  }

  /* ---------- Anonymous usage stats ---------- */
  // 只记「哪个页面 / 功能被用了」，不记输入的内容、不关联账号。
  // 本浏览器存一个随机匿名编号，用来算人数；浏览器开了「请勿跟踪」就不发。
  // 后端：backend/pb_hooks/stats.pb.js；汇总页：stats.html（只给审核员）。
  const TRACK_KEY_RE = /^(page|tool|study|res|search|auth|upload|board|material|tree):[a-z0-9][a-z0-9._-]{0,47}$/;
  const trackedOnce = new Set(); // 每次进入页面清空：{ once: true } 的事件每个页面只记一次

  function anonId() {
    try {
      let id = localStorage.getItem("openph_anon");
      if (!/^[A-Za-z0-9_-]{16,40}$/.test(id || "")) {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        localStorage.setItem("openph_anon", id);
      }
      return id;
    } catch {
      return null;
    }
  }

  // 不计入统计的情况：自动化 / 无头浏览器、爬虫，以及团队成员自己标记过的浏览器
  const NO_STATS_KEY = "openph_nostats";
  const BOT_UA_RE = /bot|spider|crawl|slurp|headless|lighthouse|phantom|puppeteer|playwright|selenium|prerender/i;
  function statsOptedOut() {
    try { return localStorage.getItem(NO_STATS_KEY) === "1"; } catch { return false; }
  }
  function setStatsOptOut(on) {
    try {
      if (on) localStorage.setItem(NO_STATS_KEY, "1");
      else localStorage.removeItem(NO_STATS_KEY);
    } catch { /* ignore */ }
  }
  // 任意页面带 ?nostats=1 / ?nostats=0 可以开关（给非审核员的团队成员用）
  try {
    const q = new URLSearchParams(location.search).get("nostats");
    if (q === "1" || q === "0") setStatsOptOut(q === "1");
  } catch { /* ignore */ }
  function isAutomated() {
    try {
      if (navigator.webdriver) return true;
      return BOT_UA_RE.test(navigator.userAgent || "");
    } catch { return false; }
  }

  function send(key) {
    const v = anonId();
    if (!v) return;
    const body = JSON.stringify({ k: key, v });
    const url = "/api/openph/e";
    if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: "application/json" }))) return;
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  }

  function track(key, opts) {
    try {
      key = String(key || "").toLowerCase();
      if (!TRACK_KEY_RE.test(key)) return;
      if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
      if (!/^https?:$/.test(location.protocol)) return;
      if (statsOptedOut() || isAutomated()) return;
      if (opts && opts.once) {
        if (trackedOnce.has(key)) return;
        trackedOnce.add(key);
      }
      flushPageView(); // 先记页面浏览，再记这次操作
      send(key);
    } catch {
      /* 统计失败不影响使用 */
    }
  }

  // 页面浏览不在打开时立刻记：要在页面上（标签页可见）停留 3 秒，或者点击、触摸、滚轮、按键过，才算一次。
  // 这样只打开一下就走的预览、扫描不会算进去；3 秒内就切到别的页面的那一次也不算。
  const PAGE_DWELL_MS = 3000;
  let pendingPage = null;
  let pageTimer = null;
  function flushPageView() {
    if (!pendingPage) return;
    const key = pendingPage;
    pendingPage = null;
    clearTimeout(pageTimer);
    send(key);
  }
  function armPageTimer() {
    clearTimeout(pageTimer);
    if (pendingPage && document.visibilityState === "visible") pageTimer = setTimeout(flushPageView, PAGE_DWELL_MS);
  }
  function trackPage(name) {
    trackedOnce.clear();
    pendingPage = null;
    clearTimeout(pageTimer);
    try {
      const key = ("page:" + (name || "other")).toLowerCase();
      if (!TRACK_KEY_RE.test(key)) return;
      if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
      if (!/^https?:$/.test(location.protocol)) return;
      if (statsOptedOut() || isAutomated()) return;
      pendingPage = key;
      armPageTimer();
    } catch { /* ignore */ }
  }
  document.addEventListener("visibilitychange", armPageTimer);
  ["pointerdown", "keydown", "wheel", "touchstart"].forEach((type) =>
    window.addEventListener(type, flushPageView, { capture: true, passive: true })
  );

  // data-track="key"：点一次记一次；data-track-use="key"：在这块区域里第一次操作时记一次（每个页面）
  function bindTracking() {
    const onUse = (e) => {
      const el = e.target && e.target.closest ? e.target : null;
      if (!el) return;
      const area = el.closest("[data-track-use]");
      if (area) track(area.dataset.trackUse, { once: true });
    };
    document.addEventListener("input", onUse, true);
    document.addEventListener("change", onUse, true);
    document.addEventListener("click", (e) => {
      onUse(e);
      const tagged = e.target && e.target.closest ? e.target.closest("[data-track]") : null;
      if (tagged) track(tagged.dataset.track);
    }, true);
  }

  /* ---------- Public API ---------- */
  /* ---------- Course-unit tags ----------
     An upload can carry one tag "@<course id>/<unit>" (e.g. "@ap-chem/7"). It ties the upload to
     that unit of the course roadmap and is shown as "AP Chemistry · Unit 7" instead of raw text. */
  const UNIT_TAG = /^@([a-z0-9-]{1,16})\/(\d{1,2})$/;
  function parseUnitTag(tag) {
    const m = UNIT_TAG.exec(String(tag || ""));
    return m ? { course: m[1], unit: Number(m[2]) } : null;
  }
  function makeUnitTag(course, unit) { return `@${course}/${unit}`; }
  function tagLabel(tag) {
    const u = parseUnitTag(tag);
    if (!u) return tag;
    const c = ((window.OPENPH_STUDY || {}).courses || []).find((x) => x.id === u.course);
    const unitObj = c && (c.units || []).find((x) => Number(x.n) === u.unit);
    const ch = unitObj && unitObj.chapters ? ` (${unitObj.chapters})` : "";
    return `${c ? c.name : u.course} · Unit ${u.unit}${ch}`;
  }

  window.OpenPH = {
    state,
    t,
    showToast,
    openAuthModal,
    closeModal,
    esc,
    avatarHTML,
    displayName,
    isVerified,
    toggleVote,
    toggleBookmark,
    toggleNudge,
    getAllWishes,
    loadWishes,
    addWishRecord,
    replaceWishRecord,
    wishesBackend,
    getAllResources,
    getWishCounts,
    queryAll,
    renderSearchMarkup,
    navigateTo,
    syncSegmented,
    watchScrollFade,
    coverRecipe,
    coverStyle,
    subjectInfo,
    subjectCover,
    refreshReviewBadge,
    track,
    statsOptedOut,
    setStatsOptOut,
    parseUnitTag,
    makeUnitTag,
    tagLabel,
    registerPage(name, initFn) {
      pageRegistry[name] = initFn;
    },
    setActiveRender(fn) {
      activePageRender = fn;
    },
    saveCustomWish(wish) {
      state.customWishes.unshift(wish);
      writeJSON(STORAGE.customWishes, state.customWishes);
      state.votes[wish.id] = "verified";
      writeJSON(STORAGE.votes, state.votes);
      document.dispatchEvent(new CustomEvent("openph:update"));
    }
  };

  const CONFIG = window.OPENPH_CONFIG || {};
  // Flags on <html> survive pjax body swaps, so CSS can hide auth / clubs everywhere.
  if (!CONFIG.authEnabled) document.documentElement.setAttribute("data-no-auth", "");
  if (!CONFIG.clubsEnabled) document.documentElement.setAttribute("data-no-clubs", "");

  initState();
  document.addEventListener("DOMContentLoaded", () => {
    bindGlobalEvents();
    bindPjaxLinks();
    bindTracking();
    trackPage(document.body.dataset.page);
    loadWishes();
    document.addEventListener("openph:update", () => {
      if (typeof activePageRender === "function") activePageRender();
      requestAnimationFrame(() => {
        updateNavIndicator(false);
        initAllSegmented(false);
      });
    });

    // Register already-present page script as loaded
    const curPage = document.body.dataset.page;
    [].concat(PAGE_SCRIPTS[curPage] || []).forEach((src) => loadedScripts.add(src));
    if (pageRegistry[curPage]) pageRegistry[curPage]();

    applyLanguage(state.lang, false);
    requestAnimationFrame(() => {
      updateNavIndicator(true);
      initAllSegmented(true);
    });

    // Silently prefetch sibling pages on idle for 0ms instant switching
    if ("requestIdleCallback" in window) {
      requestIdleCallback(prefetchSiblings, { timeout: 1500 });
    } else {
      setTimeout(prefetchSiblings, 700);
    }
  });
})();
