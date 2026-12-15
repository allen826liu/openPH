/* ==========================================================================
   OpenPH — Online Connect Four (connect4.html)
   Room-code multiplayer (no lobby) · 7×6 gravity board · PocketBase Realtime
   ========================================================================== */

(function () {
  "use strict";

  const ROWS = 6;
  const COLS = 7;

  const t = (zh, en) => (window.OpenPH ? window.OpenPH.t(zh, en) : zh);
  const esc = (v) => (window.OpenPH ? window.OpenPH.esc(v) : String(v || ""));
  const api = () => window.OpenPHApi;
  const $ = (id) => document.getElementById(id);

  let room = null;
  let roomCode = "";
  let loading = false;
  let busy = false;
  let errorMsg = "";
  let showQR = false;
  let soundOn = true;
  let confirmResign = false;
  let animateLast = false;
  let subscribedId = "";
  let realtimeLive = false;
  let pollTimer = null;
  let lastChatId = "";
  let chatDraft = "";
  let chatBusy = false;
  let audioCtx = null;

  const QUICK_CHATS = [
    ["你好", "Hi!"],
    ["厉害！", "Nice move!"],
    ["手滑了", "Misclick!"],
    ["再来一局", "Rematch?"]
  ];

  function playChatPing() {
    if (!soundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch (_) {}
  }

  function formatTime(ms) {
    if (!ms) return "";
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  /* ---------- Audio ---------- */
  function playDrop(isWin) {
    if (!soundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = isWin ? "triangle" : "sine";
      osc.frequency.setValueAtTime(isWin ? 540 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(isWin ? 820 : 140, now + (isWin ? 0.18 : 0.08));
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isWin ? 0.22 : 0.09));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + (isWin ? 0.23 : 0.095));
    } catch (_) {}
  }

  /* ---------- Helpers ---------- */
  function readUrlCode() {
    const raw = new URLSearchParams(location.search).get("room") || "";
    return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function setUrlCode(code) {
    const u = new URL(location.href);
    if (code) u.searchParams.set("room", code);
    else u.searchParams.delete("room");
    history.replaceState(null, "", u.pathname + u.search);
  }

  function inviteUrl() {
    return `${location.origin}${location.pathname}?room=${encodeURIComponent(room.code)}`;
  }

  function qrSVG(text) {
    if (typeof window.qrcode !== "function") return "";
    const qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: t("房间二维码", "Room QR code") });
  }

  function computeRole(r) {
    const me = api() && api().currentUser();
    if (!me || !r) return "spectator";
    if (r.red === me.id) return "red";
    if (r.yellow === me.id) return "yellow";
    return "spectator";
  }

  function normalizeRecord(rec, prev) {
    if (!rec) return null;
    const role = rec.role || (prev && prev.round === (rec.round || 1) ? prev.role : computeRole(rec));
    const meKey = rec.me_key || (prev ? prev.me_key : "");
    return {
      id: rec.id,
      code: rec.code,
      status: rec.status,
      red: rec.red || "",
      yellow: rec.yellow || "",
      yellow_joined: rec.yellow_joined !== undefined ? !!rec.yellow_joined : (!!rec.yellow || !!rec.yellow_name || rec.status !== "waiting"),
      red_name: rec.red_name || "",
      yellow_name: rec.yellow_name || "",
      turn: rec.turn || "red",
      moves: Array.isArray(rec.moves) ? rec.moves : [],
      winner: rec.winner || "none",
      win_reason: rec.win_reason || "none",
      win_line: Array.isArray(rec.win_line) ? rec.win_line : [],
      undo_by: rec.undo_by || "none",
      rematch_red: !!rec.rematch_red,
      rematch_yellow: !!rec.rematch_yellow,
      round: rec.round || 1,
      red_wins: rec.red_wins || 0,
      yellow_wins: rec.yellow_wins || 0,
      chat: Array.isArray(rec.chat) ? rec.chat : [],
      role,
      me_key: meKey,
      updated: rec.updated || ""
    };
  }

  function applyRoom(next, silent, fromRealtime) {
    const prev = room;
    const prevCount = prev ? prev.moves.length : 0;
    const prevStatus = prev ? prev.status : "";
    const prevRound = prev ? prev.round : 0;
    const prevChatId = lastChatId;
    room = normalizeRecord(next, prev);
    if (fromRealtime && room && prevRound && room.round !== prevRound && api()) {
      api().connect4Get(room.code).then((fresh) => {
        if (fresh) applyRoom(fresh, true, false);
      }).catch(() => {});
    }
    const newestMsg = room && room.chat.length ? room.chat[room.chat.length - 1] : null;
    lastChatId = newestMsg ? newestMsg.id : "";
    animateLast = !silent && !!room && room.moves.length > prevCount;
    if (!silent && room) {
      if (room.moves.length > prevCount) {
        playDrop(room.status === "finished" && prevStatus !== "finished");
      } else if (room.status === "finished" && prevStatus !== "finished") {
        playDrop(true);
      } else if (newestMsg && newestMsg.id && newestMsg.id !== prevChatId) {
        if (!room.me_key || newestMsg.uid !== room.me_key) playChatPing();
      }
    }
    if (room && room.status !== "playing") confirmResign = false;
    render();
  }

  function openSignIn() {
    if (window.OpenPH && window.OpenPH.openAuthModal) {
      window.OpenPH.openAuthModal();
      return;
    }
    const btn = document.querySelector("[data-auth-btn]");
    if (btn) btn.click();
  }

  function copyText(text, okMsg) {
    const done = () => {
      if (window.OpenPH && window.OpenPH.showToast) window.OpenPH.showToast(okMsg);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (_) {}
    document.body.removeChild(ta);
    if (cb) cb();
  }

  /* ---------- Realtime & Polling Fallback ---------- */
  function stopSync() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (subscribedId && api()) {
      const id = subscribedId;
      subscribedId = "";
      realtimeLive = false;
      try { api().connect4Unsubscribe(id); } catch (_) {}
    }
  }

  function startSync(r) {
    if (!r || !r.id || !api()) return;
    if (subscribedId === r.id) return;
    stopSync();
    subscribedId = r.id;

    api().connect4Subscribe(r.id, (ev) => {
      if (!ev || !ev.record) return;
      realtimeLive = true;
      if (ev.action === "delete") {
        stopSync();
        room = null;
        errorMsg = t("房间已关闭。", "Room closed.");
        render();
        return;
      }
      applyRoom(ev.record, false, true);
    }).then(() => {
      realtimeLive = true;
      updateConnDot();
    }).catch(() => {
      realtimeLive = false;
      updateConnDot();
    });

    let tick = 0;
    pollTimer = setInterval(() => {
      if (document.hidden || !room || !api()) return;
      tick += 1;
      if (realtimeLive && tick % 4 !== 0) return;
      api().connect4Get(room.code)
        .then((fresh) => {
          if (fresh && room && fresh.updated !== room.updated) {
            applyRoom(fresh, false, false);
          }
        })
        .catch(() => {});
    }, 2500);
  }

  function updateConnDot() {
    const dot = document.querySelector(".gm-conn-dot");
    const txt = document.querySelector(".gm-conn-text");
    if (dot) dot.classList.toggle("live", realtimeLive);
    if (txt) txt.textContent = realtimeLive ? t("实时已连接", "Live") : t("同步中", "Syncing");
  }

  function readNickInput() {
    const el = $("c4-nick-in");
    if (el && api()) {
      api().setGuestNick(el.value);
      return api().getGuestNick();
    }
    return api() ? api().getGuestNick() : "";
  }

  /* ---------- API Actions ---------- */
  async function createRoom() {
    if (busy || !api()) return;
    const nick = readNickInput();
    busy = true;
    errorMsg = "";
    render();
    try {
      const res = await api().connect4Create(nick);
      roomCode = res.code;
      setUrlCode(res.code);
      showQR = false;
      applyRoom(res, true, false);
      startSync(res);
    } catch (err) {
      errorMsg = api().friendlyError(err);
      render();
    } finally {
      busy = false;
      render();
    }
  }

  async function joinRoom(rawCode) {
    const code = String(rawCode || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!code) {
      errorMsg = t("请输入房间号。", "Please enter a room code.");
      render();
      return;
    }
    if (busy || !api()) return;
    const nick = readNickInput();
    busy = true;
    loading = true;
    errorMsg = "";
    render();
    try {
      const res = await api().connect4Join(code, nick);
      roomCode = res.code;
      setUrlCode(res.code);
      showQR = false;
      applyRoom(res, true, false);
      startSync(res);
    } catch (err) {
      room = null;
      errorMsg = api().friendlyError(err);
      render();
    } finally {
      busy = false;
      loading = false;
      render();
    }
  }

  async function dropInCol(col) {
    if (busy || !room || !api()) return;
    if (room.status !== "playing" || room.role !== room.turn) return;
    busy = true;
    errorMsg = "";
    try {
      const res = await api().connect4Move(room.code, col);
      applyRoom(res, false);
    } catch (err) {
      errorMsg = api().friendlyError(err);
      render();
    } finally {
      busy = false;
    }
  }

  async function sendUndo(action) {
    if (busy || !room || !api()) return;
    busy = true;
    errorMsg = "";
    try {
      const res = await api().connect4Undo(room.code, action);
      applyRoom(res, true);
    } catch (err) {
      errorMsg = api().friendlyError(err);
      render();
    } finally {
      busy = false;
    }
  }

  async function sendResign() {
    if (busy || !room || !api()) return;
    busy = true;
    confirmResign = false;
    errorMsg = "";
    try {
      const res = await api().connect4Resign(room.code);
      applyRoom(res, false);
    } catch (err) {
      errorMsg = api().friendlyError(err);
      render();
    } finally {
      busy = false;
    }
  }

  async function sendRematch() {
    if (busy || !room || !api()) return;
    busy = true;
    errorMsg = "";
    try {
      const res = await api().connect4Rematch(room.code);
      applyRoom(res, true);
    } catch (err) {
      errorMsg = api().friendlyError(err);
      render();
    } finally {
      busy = false;
    }
  }

  async function sendChat(rawText, fromInput) {
    const text = String(rawText || "").replace(/\s+/g, " ").trim();
    if (!text || chatBusy || !room || !api()) return;
    if (room.role !== "red" && room.role !== "yellow") return;
    chatBusy = true;
    errorMsg = "";
    if (fromInput) {
      chatDraft = "";
      const chatIn = $("c4-chat-in");
      if (chatIn) chatIn.value = "";
    }
    try {
      const res = await api().connect4Chat(room.code, text);
      applyRoom(res, true);
    } catch (err) {
      if (fromInput) chatDraft = text;
      errorMsg = api().friendlyError(err);
      render();
    } finally {
      chatBusy = false;
    }
  }

  function leaveRoom() {
    stopSync();
    room = null;
    roomCode = "";
    errorMsg = "";
    showQR = false;
    confirmResign = false;
    chatDraft = "";
    lastChatId = "";
    setUrlCode("");
    render();
  }

  /* ---------- Board HTML ---------- */
  function renderBoardHTML() {
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(""));
    for (let i = 0; i < room.moves.length; i++) {
      const [r, c] = room.moves[i];
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        grid[r][c] = i % 2 === 0 ? "red" : "yellow";
      }
    }
    const last = room.moves.length > 0 ? room.moves[room.moves.length - 1] : null;
    const winSet = new Set((room.win_line || []).map(([r, c]) => `${r},${c}`));
    const canPlay = room.status === "playing" && room.role === room.turn;

    let dropRow = "";
    let colsHtml = "";
    for (let c = 0; c < COLS; c++) {
      const colFull = grid[0][c] !== "";
      const colActive = canPlay && !colFull;
      dropRow += `<button type="button" class="c4-drop-btn" data-drop-col="${c}" ${colActive ? "" : "disabled"} aria-label="${t(`第 ${c + 1} 列`, `Column ${c + 1}`)}">
        <span class="c4-drop-disc ${room.role}"></span>
      </button>`;

      let cells = "";
      for (let r = 0; r < ROWS; r++) {
        const stone = grid[r][c];
        const isLast = last && last[0] === r && last[1] === c;
        const isWin = winSet.has(`${r},${c}`);
        let disc = "";
        if (stone) {
          const cls = `c4-disc ${stone}${isLast ? " is-last" : ""}${isWin ? " is-win" : ""}${isLast && animateLast ? " is-drop" : ""}`;
          disc = `<span class="${cls}"></span>`;
        }
        cells += `<div class="c4-cell">${disc}</div>`;
      }
      colsHtml += `<div class="c4-col ${colActive ? "can-drop" : "is-disabled"}" data-col="${c}">${cells}</div>`;
    }

    return `<div class="c4-board-shell">
      <div class="c4-drop-row">${dropRow}</div>
      <div class="c4-board" id="c4-board" role="grid" aria-label="${esc(t("7×6 四子棋盘", "7×6 Connect Four board"))}">${colsHtml}</div>
    </div>`;
  }

  /* ---------- UI Rendering ---------- */
  function statusBannerHTML() {
    if (room.status === "waiting") {
      return `<div class="gm-banner">${t("等待对手通过房间号加入…", "Waiting for an opponent to join with the room code…")}</div>`;
    }
    if (room.status === "finished") {
      if (room.winner === "draw") {
        return `<div class="gm-banner is-win">${t("棋盘已满，本局平局！", "Board full — it's a draw!")}</div>`;
      }
      const winName = room.winner === "red" ? (room.red_name || t("红方", "Red")) : (room.yellow_name || t("黄方", "Yellow"));
      const colorLabel = room.winner === "red" ? t("红棋", "Red") : t("黄棋", "Yellow");
      const reason = room.win_reason === "resign" ? t("对手认输", "by resignation") : t("四子连珠", "four in a row");
      const prefix = room.role === room.winner ? t("你赢了！", "You win! ") : "";
      return `<div class="gm-banner is-win">${esc(prefix)}${esc(winName)}（${colorLabel}）${t("获胜 · ", " wins · ")}${reason}</div>`;
    }
    if (room.role === "spectator") {
      const turnName = room.turn === "red" ? (room.red_name || t("红方", "Red")) : (room.yellow_name || t("黄方", "Yellow"));
      const turnColor = room.turn === "red" ? t("红棋", "Red") : t("黄棋", "Yellow");
      return `<div class="gm-banner is-spec">${t("观战中 · 当前轮到 ", "Spectating · ")}${esc(turnName)}（${turnColor}）</div>`;
    }
    if (room.role === room.turn) {
      return `<div class="gm-banner is-turn">${t("轮到你落子（点选任意一列）", "Your turn — pick a column")}</div>`;
    }
    return `<div class="gm-banner">${t("等待对方落子…", "Opponent's turn…")}</div>`;
  }

  function undoBannerHTML() {
    if (!room || room.status !== "playing" || room.undo_by === "none") return "";
    if (room.role === "spectator") {
      const who = room.undo_by === "red" ? t("红方", "Red") : t("黄方", "Yellow");
      return `<div class="gm-undo-box"><span>${who}${t("正在请求悔棋…", " requested an undo…")}</span></div>`;
    }
    if (room.undo_by === room.role) {
      return `<div class="gm-undo-box">
        <span>${t("已发起悔棋请求，等待对方同意…", "Undo requested. Waiting for opponent…")}</span>
        <div class="gm-undo-actions">
          <button type="button" class="btn btn-secondary btn-xs" id="c4-undo-cancel">${t("取消请求", "Cancel")}</button>
        </div>
      </div>`;
    }
    return `<div class="gm-undo-box">
      <span>${t("对方请求悔棋，是否同意？", "Your opponent requested an undo. Allow?")}</span>
      <div class="gm-undo-actions">
        <button type="button" class="btn btn-primary btn-xs" id="c4-undo-accept">${t("同意悔棋", "Allow")}</button>
        <button type="button" class="btn btn-secondary btn-xs" id="c4-undo-reject">${t("拒绝", "Decline")}</button>
      </div>
    </div>`;
  }

  function controlsHTML() {
    if (room.role === "spectator") return "";
    if (room.status === "waiting") {
      return `<div class="gm-controls">
        <button type="button" class="btn btn-secondary btn-sm" id="c4-leave-btn">${t("退出房间", "Leave room")}</button>
      </div>`;
    }
    if (room.status === "playing") {
      const minMoves = room.role === "red" ? 1 : 2;
      const canUndo = room.moves.length >= minMoves && room.undo_by === "none";
      return `<div class="gm-controls">
        <button type="button" class="btn btn-secondary btn-sm" id="c4-undo-req" ${canUndo ? "" : "disabled"}>${t("请求悔棋", "Request undo")}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="c4-resign-btn">${t("认输", "Resign")}</button>
      </div>
      ${confirmResign ? `<div class="gm-resign-confirm">
        <span>${t("确定要认输吗？", "Resign this game?")}</span>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn btn-primary btn-xs" id="c4-resign-yes">${t("确定", "Yes")}</button>
          <button type="button" class="btn btn-secondary btn-xs" id="c4-resign-no">${t("取消", "No")}</button>
        </div>
      </div>` : ""}`;
    }
    const meReady = room.role === "red" ? room.rematch_red : room.rematch_yellow;
    const oppReady = room.role === "red" ? room.rematch_yellow : room.rematch_red;
    let rematchLabel = t("再来一局（换先手）", "Rematch (swap sides)");
    if (meReady) rematchLabel = t("已准备，等待对方…", "Ready — waiting…");
    else if (oppReady) rematchLabel = t("对方邀请再来一局 · 接受", "Accept rematch (swap)");
    return `<div class="gm-controls">
      <button type="button" class="btn btn-primary btn-sm" id="c4-rematch-btn" ${meReady ? "disabled" : ""}>${rematchLabel}</button>
      <button type="button" class="btn btn-ghost btn-sm" id="c4-leave-btn">${t("离开", "Leave")}</button>
    </div>`;
  }

  function chatCardHTML() {
    const me = api() && api().currentUser();
    const msgs = room.chat || [];
    const canSend = room.role === "red" || room.role === "yellow";
    const listHtml = msgs.length
      ? msgs.map((m) => {
        const isMe = (room.me_key && m.uid === room.me_key) || (me && m.uid === me.id);
        const dotCls = m.role === "red" ? "red" : "yellow";
        return `<div class="gm-chat-item ${isMe ? "is-me" : ""}">
          <div class="gm-chat-meta">
            <span class="gm-stone-dot ${dotCls}" aria-hidden="true"></span>
            <span>${esc(m.name || (m.role === "red" ? t("红方", "Red") : t("黄方", "Yellow")))}</span>
            <span>${esc(formatTime(m.at))}</span>
          </div>
          <div class="gm-chat-bubble">${esc(m.text)}</div>
        </div>`;
      }).join("")
      : `<div class="gm-chat-empty">${t("还没有消息，打个招呼吧", "No messages yet — say hi!")}</div>`;

    const quickHtml = canSend
      ? `<div class="gm-chat-quick">${QUICK_CHATS.map(([zh, en]) => {
        const label = t(zh, en);
        return `<button type="button" class="gm-chat-chip" data-quick-chat="${esc(label)}">${esc(label)}</button>`;
      }).join("")}</div>`
      : "";

    const inputHtml = canSend
      ? `<form class="gm-chat-form" id="c4-chat-form" autocomplete="off">
          <input type="text" class="gm-chat-input" id="c4-chat-in" maxlength="120" value="${esc(chatDraft)}" placeholder="${esc(t("发句话给对手…", "Message opponent…"))}" aria-label="${esc(t("聊天消息", "Chat message"))}">
          <button type="submit" class="btn btn-primary btn-xs" id="c4-chat-send">${t("发送", "Send")}</button>
        </form>`
      : `<p class="gm-chat-spec-note">${t("观战模式下仅可查看双方对话", "Spectators can view chat only")}</p>`;

    return `<div class="gm-card gm-chat-card">
      <div class="gm-chat-head">
        <span>${t("对局聊天", "Room chat")}</span>
        <span class="gm-chat-count">${msgs.length}</span>
      </div>
      <div class="gm-chat-list" id="c4-chat-list">${listHtml}</div>
      ${quickHtml}
      ${inputHtml}
    </div>`;
  }

  function render() {
    const root = $("c4-root");
    if (!root) return;

    const prevChatEl = $("c4-chat-in");
    const keepChatFocus = prevChatEl && document.activeElement === prevChatEl;
    const selStart = keepChatFocus ? prevChatEl.selectionStart : null;
    const selEnd = keepChatFocus ? prevChatEl.selectionEnd : null;
    if (prevChatEl) chatDraft = prevChatEl.value;

    if (loading && !room) {
      root.innerHTML = `<div class="gm-gate"><p style="margin:0">${t("正在连接房间…", "Connecting to room…")}</p></div>`;
      return;
    }

    if (!room) {
      const me = api() && api().currentUser();
      const savedNick = api() ? api().getGuestNick() : "";
      const identityHtml = me
        ? `<div class="gm-nick-bar"><span>${t("当前使用 OpenPH 账号：", "Signed in as ")}<strong>${esc(me.name || t("同学", "Student"))}</strong></span></div>`
        : `<div class="gm-nick-bar">
            <label for="c4-nick-in">${t("你的昵称（选填）", "Nickname (optional)")}</label>
            <input type="text" class="gm-nick-input" id="c4-nick-in" maxlength="20" value="${esc(savedNick)}" placeholder="${esc(t("棋友", "Guest"))}">
          </div>`;

      root.innerHTML = `<div class="gm-gate">
        ${identityHtml}
        <div class="gm-entry-grid">
          <div class="gm-entry-box">
            <h3>${t("创建新房间", "Create a room")}</h3>
            <p>${t("免登录直接开局，生成 6 位房间号发给朋友（创建者执红先手，再来一局自动换先手）。", "No sign-in needed. Generate a 6-character room code and share it with a friend.")}</p>
            <button type="button" class="btn btn-primary btn-sm" id="c4-create-btn" ${busy ? "disabled" : ""}>${t("创建房间", "Create room")}</button>
          </div>
          <div class="gm-entry-box">
            <h3>${t("加入房间", "Join a room")}</h3>
            <p>${t("输入朋友发来的房间号。房间已有两人时会自动以观战身份进入。", "Enter a friend's room code. If two players are already seated, you'll join as a spectator.")}</p>
            <form id="c4-join-form" class="gm-join-row" autocomplete="off">
              <input type="text" class="gm-code-input" id="c4-code-in" maxlength="10" value="${esc(roomCode)}" placeholder="K8P4M2" aria-label="${esc(t("房间号", "Room code"))}">
              <button type="submit" class="btn btn-secondary btn-sm" ${busy ? "disabled" : ""}>${t("加入", "Join")}</button>
            </form>
          </div>
        </div>
        ${errorMsg ? `<div class="gm-error">${esc(errorMsg)}</div>` : ""}
      </div>`;

      $("c4-create-btn").addEventListener("click", createRoom);
      $("c4-join-form").addEventListener("submit", (e) => {
        e.preventDefault();
        joinRoom($("c4-code-in").value);
      });
      return;
    }

    const redActive = room.status === "playing" && room.turn === "red";
    const yellowActive = room.status === "playing" && room.turn === "yellow";
    const redTag = room.role === "red" ? ` · ${t("你", "You")}` : "";
    const yellowTag = room.role === "yellow" ? ` · ${t("你", "You")}` : "";

    root.innerHTML = `<div class="gm-layout">
      <div class="gm-stage">${renderBoardHTML()}</div>
      <aside class="gm-side">
        ${statusBannerHTML()}
        ${undoBannerHTML()}
        ${errorMsg ? `<div class="gm-error" style="margin-top:0">${esc(errorMsg)}</div>` : ""}

        <div class="gm-card">
          <div class="gm-players">
            <div class="gm-player ${redActive ? "is-active" : ""}">
              <div class="gm-player-left">
                <span class="gm-stone-dot red" aria-hidden="true"></span>
                <div style="min-width:0">
                  <div class="gm-player-name">${esc(room.red_name || t("红方", "Red"))}</div>
                  <div class="gm-player-meta">${t("红棋先手", "Red · First")}${redTag}</div>
                </div>
              </div>
              <span class="gm-wins">${room.red_wins} ${t("胜", "W")}</span>
            </div>
            <div class="gm-player ${yellowActive ? "is-active" : ""}">
              <div class="gm-player-left">
                <span class="gm-stone-dot yellow" aria-hidden="true"></span>
                <div style="min-width:0">
                  <div class="gm-player-name">${room.yellow_joined ? esc(room.yellow_name || t("黄方", "Yellow")) : t("等待加入…", "Waiting…")}</div>
                  <div class="gm-player-meta">${t("黄棋后手", "Yellow · Second")}${yellowTag}</div>
                </div>
              </div>
              <span class="gm-wins">${room.yellow_wins} ${t("胜", "W")}</span>
            </div>
          </div>
          <div class="gm-round-meta">
            <span>${t(`第 ${room.round} 局`, `Round ${room.round}`)}</span>
            <span>${t(`共 ${room.moves.length} 手`, `${room.moves.length} moves`)}</span>
          </div>
        </div>

        <div class="gm-card">
          <div class="gm-room-head">
            <span class="gm-room-label">${t("房间号", "Room code")}</span>
            <span class="gm-room-code">${esc(room.code)}</span>
          </div>
          <div class="gm-share-btns">
            <button type="button" class="btn btn-secondary btn-xs" id="c4-copy-code">${t("复制房间号", "Copy code")}</button>
            <button type="button" class="btn btn-secondary btn-xs" id="c4-copy-link">${t("复制邀请链接", "Copy link")}</button>
            <button type="button" class="btn btn-ghost btn-xs" id="c4-toggle-qr">${showQR ? t("收起二维码", "Hide QR") : t("二维码", "QR code")}</button>
          </div>
          ${showQR ? `<div class="gm-qr-box">
            ${qrSVG(inviteUrl())}
            <div class="gm-qr-cap">${t("微信或相机扫码直接进入房间", "Scan to join this room")}</div>
          </div>` : ""}
        </div>

        <div class="gm-card">
          ${controlsHTML()}
          <div class="gm-toggles">
            <label><input type="checkbox" id="c4-opt-sound" ${soundOn ? "checked" : ""}><span>${t("落子音效", "Sound")}</span></label>
          </div>
          <div class="gm-footer-row" style="margin-top:10px">
            <span><span class="gm-conn-dot ${realtimeLive ? "live" : ""}"></span><span class="gm-conn-text">${realtimeLive ? t("实时已连接", "Live") : t("同步中", "Syncing")}</span></span>
            ${room.role === "spectator" ? `<button type="button" class="btn btn-ghost btn-xs" id="c4-leave-btn">${t("退出观战", "Leave")}</button>` : ""}
          </div>
        </div>

        ${chatCardHTML()}
      </aside>
    </div>`;

    bindRoomEvents();
    const listEl = $("c4-chat-list");
    if (listEl) listEl.scrollTop = listEl.scrollHeight;
    if (keepChatFocus) {
      const nextChatEl = $("c4-chat-in");
      if (nextChatEl) {
        nextChatEl.focus();
        if (selStart !== null && selEnd !== null) {
          try { nextChatEl.setSelectionRange(selStart, selEnd); } catch (_) {}
        }
      }
    }
  }

  function bindRoomEvents() {
    const board = $("c4-board");
    if (board) {
      board.addEventListener("click", (e) => {
        const colEl = e.target.closest(".c4-col.can-drop");
        if (!colEl) return;
        dropInCol(Number(colEl.dataset.col));
      });
    }
    document.querySelectorAll("[data-drop-col]").forEach((btn) => {
      btn.addEventListener("click", () => dropInCol(Number(btn.dataset.dropCol)));
    });

    const bind = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", fn); };
    bind("c4-copy-code", () => copyText(room.code, t("已复制房间号", "Room code copied")));
    bind("c4-copy-link", () => copyText(inviteUrl(), t("已复制邀请链接", "Invite link copied")));
    bind("c4-toggle-qr", () => { showQR = !showQR; render(); });
    bind("c4-undo-req", () => sendUndo("request"));
    bind("c4-undo-cancel", () => sendUndo("cancel"));
    bind("c4-undo-accept", () => sendUndo("accept"));
    bind("c4-undo-reject", () => sendUndo("reject"));
    bind("c4-resign-btn", () => { confirmResign = !confirmResign; render(); });
    bind("c4-resign-yes", sendResign);
    bind("c4-resign-no", () => { confirmResign = false; render(); });
    bind("c4-rematch-btn", sendRematch);
    bind("c4-leave-btn", leaveRoom);

    const snd = $("c4-opt-sound");
    if (snd) snd.addEventListener("change", () => { soundOn = snd.checked; });

    const chatForm = $("c4-chat-form");
    const chatIn = $("c4-chat-in");
    if (chatIn) {
      chatIn.addEventListener("input", () => { chatDraft = chatIn.value; });
    }
    if (chatForm) {
      chatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (chatIn) sendChat(chatIn.value, true);
      });
    }
    document.querySelectorAll("[data-quick-chat]").forEach((b) => {
      b.addEventListener("click", () => sendChat(b.dataset.quickChat));
    });
  }

  /* ---------- Init ---------- */
  function refreshNow() {
    if (!room || !api()) return;
    api().connect4Get(room.code).then((fresh) => {
      if (fresh && room && fresh.updated !== room.updated) applyRoom(fresh, false, false);
    }).catch(() => {});
  }

  function handleAuthState() {
    const urlCode = readUrlCode();
    if (urlCode && (!room || room.code !== urlCode)) {
      roomCode = urlCode;
      joinRoom(urlCode);
    } else if (room) {
      refreshNow();
    } else {
      render();
    }
  }

  let initialized = false;
  function init() {
    if (!$("c4-root")) return;
    roomCode = readUrlCode();
    if (window.OpenPH && window.OpenPH.setActiveRender) {
      window.OpenPH.setActiveRender(render);
    }
    if (!initialized) {
      initialized = true;
      if (api()) {
        api().onAuthChange(() => handleAuthState());
      }
      document.addEventListener("openph:auth", () => handleAuthState());
      document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshNow(); });
      window.addEventListener("online", refreshNow);
      window.addEventListener("beforeunload", stopSync);
    }
    handleAuthState();
  }

  if (window.OpenPH && window.OpenPH.registerPage) {
    window.OpenPH.registerPage("connect4", init);
  }
  if (document.readyState !== "loading") {
    init();
  }
})();
