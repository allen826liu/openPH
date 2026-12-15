/* ==========================================================================
   OpenPH — Online Gomoku (gomoku.html)
   Room-code multiplayer (no lobby) · 15×15 board · PocketBase Realtime + poll
   ========================================================================== */

(function () {
  "use strict";

  const BOARD_SIZE = 15;
  const COLS = "ABCDEFGHIJKLMNO";
  const STARS = [[3, 3], [3, 11], [7, 7], [11, 3], [11, 11]];

  const t = (zh, en) => (window.OpenPH ? window.OpenPH.t(zh, en) : zh);
  const esc = (v) => (window.OpenPH ? window.OpenPH.esc(v) : String(v || ""));
  const api = () => window.OpenPHApi;
  const $ = (id) => document.getElementById(id);

  let room = null;           // current room payload
  let roomCode = "";         // normalized room code from URL or join
  let loading = false;
  let busy = false;
  let errorMsg = "";
  let showQR = false;
  let showNums = false;
  let soundOn = true;
  let confirmResign = false;
  let hoverCell = null;      // [r, c] | null
  let subscribedId = "";
  let realtimeLive = false;
  let pollTimer = null;
  let lastMoveCount = 0;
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

  /* ---------- Audio (subtle synthesized wood-stone click) ---------- */
  function playClick(isWin) {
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
      osc.frequency.setValueAtTime(isWin ? 520 : 320, now);
      osc.frequency.exponentialRampToValueAtTime(isWin ? 780 : 120, now + (isWin ? 0.18 : 0.055));
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isWin ? 0.22 : 0.06));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + (isWin ? 0.23 : 0.065));
    } catch (_) { /* ignore audio errors */ }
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
    if (r.black === me.id) return "black";
    if (r.white === me.id) return "white";
    return "spectator";
  }

  function normalizeRecord(rec, prev) {
    if (!rec) return null;
    const moves = Array.isArray(rec.moves) ? rec.moves : [];
    const winLine = Array.isArray(rec.win_line) ? rec.win_line : [];
    const role = rec.role || (prev && prev.round === (rec.round || 1) ? prev.role : computeRole(rec));
    const meKey = rec.me_key || (prev ? prev.me_key : "");
    return {
      id: rec.id,
      code: rec.code,
      status: rec.status,
      black: rec.black || "",
      white: rec.white || "",
      white_joined: rec.white_joined !== undefined ? !!rec.white_joined : (!!rec.white || !!rec.white_name || rec.status !== "waiting"),
      black_name: rec.black_name || "",
      white_name: rec.white_name || "",
      turn: rec.turn || "black",
      moves,
      winner: rec.winner || "none",
      win_reason: rec.win_reason || "none",
      win_line: winLine,
      undo_by: rec.undo_by || "none",
      rematch_black: !!rec.rematch_black,
      rematch_white: !!rec.rematch_white,
      round: rec.round || 1,
      black_wins: rec.black_wins || 0,
      white_wins: rec.white_wins || 0,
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
      api().gomokuGet(room.code).then((fresh) => {
        if (fresh) applyRoom(fresh, true, false);
      }).catch(() => {});
    }
    const newestMsg = room && room.chat.length ? room.chat[room.chat.length - 1] : null;
    lastChatId = newestMsg ? newestMsg.id : "";
    if (!silent && room) {
      if (room.moves.length > prevCount) {
        playClick(room.status === "finished" && prevStatus !== "finished");
      } else if (room.status === "finished" && prevStatus !== "finished") {
        playClick(true);
      } else if (newestMsg && newestMsg.id && newestMsg.id !== prevChatId) {
        if (!room.me_key || newestMsg.uid !== room.me_key) playChatPing();
      }
    }
    lastMoveCount = room ? room.moves.length : 0;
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
      try { api().gomokuUnsubscribe(id); } catch (_) {}
    }
  }

  function startSync(r) {
    if (!r || !r.id || !api()) return;
    if (subscribedId === r.id) return;
    stopSync();
    subscribedId = r.id;

    api().gomokuSubscribe(r.id, (ev) => {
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

    // Safety-net poll: 2.5s if realtime isn't live, 10s when live (handles proxy drops cleanly)
    let tick = 0;
    pollTimer = setInterval(() => {
      if (document.hidden || !room || !api()) return;
      tick += 1;
      if (realtimeLive && tick % 4 !== 0) return;
      api().gomokuGet(room.code)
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
    const el = $("gm-nick-in");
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
      const res = await api().gomokuCreate(nick);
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
      const res = await api().gomokuJoin(code, nick);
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

  async function placeStone(row, col) {
    if (busy || !room || !api()) return;
    if (room.status !== "playing" || room.role !== room.turn) return;
    // Quick client-side occupancy check before network
    for (let i = 0; i < room.moves.length; i++) {
      if (room.moves[i][0] === row && room.moves[i][1] === col) return;
    }
    busy = true;
    hoverCell = null;
    errorMsg = "";
    try {
      const res = await api().gomokuMove(room.code, row, col);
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
      const res = await api().gomokuUndo(room.code, action);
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
      const res = await api().gomokuResign(room.code);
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
      const res = await api().gomokuRematch(room.code);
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
    if (room.role !== "black" && room.role !== "white") return;
    chatBusy = true;
    errorMsg = "";
    if (fromInput) {
      chatDraft = "";
      const chatIn = $("gm-chat-in");
      if (chatIn) chatIn.value = "";
    }
    try {
      const res = await api().gomokuChat(room.code, text);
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
    hoverCell = null;
    chatDraft = "";
    lastChatId = "";
    setUrlCode("");
    render();
  }

  /* ---------- Board SVG Rendering ---------- */
  function renderBoardSVG() {
    const pad = 34;
    const step = 34;
    const size = pad * 2 + step * (BOARD_SIZE - 1); // 544
    const canPlay = room && room.status === "playing" && room.role === room.turn;

    // Build lookup maps
    const stoneMap = new Map();
    const numMap = new Map();
    for (let i = 0; i < room.moves.length; i++) {
      const [r, c] = room.moves[i];
      const k = `${r},${c}`;
      stoneMap.set(k, i % 2 === 0 ? "black" : "white");
      numMap.set(k, i + 1);
    }
    const lastMove = room.moves.length > 0 ? room.moves[room.moves.length - 1] : null;
    const winSet = new Set((room.win_line || []).map(([r, c]) => `${r},${c}`));

    let lines = "";
    for (let i = 0; i < BOARD_SIZE; i++) {
      const pos = pad + i * step;
      const w = i === 0 || i === BOARD_SIZE - 1 ? 1.5 : 1;
      lines += `<line x1="${pad}" y1="${pos}" x2="${size - pad}" y2="${pos}" stroke="var(--gm-grid)" stroke-width="${w}"/>`;
      lines += `<line x1="${pos}" y1="${pad}" x2="${pos}" y2="${size - pad}" stroke="var(--gm-grid)" stroke-width="${w}"/>`;
    }

    // Coordinates
    let coords = "";
    for (let i = 0; i < BOARD_SIZE; i++) {
      const pos = pad + i * step;
      coords += `<text x="${pos}" y="${pad - 15}" text-anchor="middle" font-size="10.5" fill="var(--gm-coord)" font-family="var(--font-mono)">${COLS[i]}</text>`;
      coords += `<text x="${pad - 16}" y="${pos + 3.5}" text-anchor="end" font-size="10.5" fill="var(--gm-coord)" font-family="var(--font-mono)">${BOARD_SIZE - i}</text>`;
    }

    // Star points
    let stars = "";
    for (let i = 0; i < STARS.length; i++) {
      const cx = pad + STARS[i][1] * step;
      const cy = pad + STARS[i][0] * step;
      stars += `<circle cx="${cx}" cy="${cy}" r="3.4" fill="var(--gm-star)"/>`;
    }

    // Stones
    let stones = "";
    for (let i = 0; i < room.moves.length; i++) {
      const [r, c] = room.moves[i];
      const cx = pad + c * step;
      const cy = pad + r * step;
      const color = i % 2 === 0 ? "black" : "white";
      const isLast = lastMove && lastMove[0] === r && lastMove[1] === c;
      const isWin = winSet.has(`${r},${c}`);
      const fill = color === "black" ? "url(#gm-black-grad)" : "url(#gm-white-grad)";
      const stroke = color === "white" ? ' stroke="rgba(20,20,20,0.22)" stroke-width="0.9"' : "";

      stones += `<circle cx="${cx + 1}" cy="${cy + 1.6}" r="14.2" fill="rgba(0,0,0,0.20)"/>`;
      stones += `<circle cx="${cx}" cy="${cy}" r="14.2" fill="${fill}"${stroke}/>`;
      if (isWin) {
        stones += `<circle cx="${cx}" cy="${cy}" r="15.8" class="gm-win-halo"/>`;
      }
      if (showNums) {
        const textFill = color === "black" ? "#F8F7F3" : "#141414";
        stones += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="${textFill}" font-family="var(--font-mono)">${i + 1}</text>`;
      } else if (isLast) {
        const dotFill = color === "black" ? "#E06316" : "#E06316";
        stones += `<circle cx="${cx}" cy="${cy}" r="3.4" fill="${dotFill}"/>`;
      }
    }

    // Hover ghost stone
    let ghost = "";
    if (canPlay && hoverCell) {
      const [hr, hc] = hoverCell;
      if (!stoneMap.has(`${hr},${hc}`)) {
        const cx = pad + hc * step;
        const cy = pad + hr * step;
        const fill = room.role === "black" ? "url(#gm-black-grad)" : "url(#gm-white-grad)";
        ghost = `<circle cx="${cx}" cy="${cy}" r="14" fill="${fill}" class="gm-ghost"/>`;
      }
    }

    // Interactive hit targets
    let hits = "";
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (stoneMap.has(`${r},${c}`)) continue;
        const cx = pad + c * step;
        const cy = pad + r * step;
        const cls = canPlay ? "gm-hit" : "gm-hit is-disabled";
        hits += `<rect x="${cx - step / 2}" y="${cy - step / 2}" width="${step}" height="${step}" fill="transparent" class="${cls}" data-r="${r}" data-c="${c}"/>`;
      }
    }

    return `<svg class="gm-board-svg" id="gm-board-svg" viewBox="0 0 ${size} ${size}" role="grid" aria-label="${esc(t("15×15 五子棋盘", "15×15 Gomoku board"))}">
      <defs>
        <radialGradient id="gm-black-grad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#585858"/>
          <stop offset="55%" stop-color="#1E1E1E"/>
          <stop offset="100%" stop-color="#0C0C0C"/>
        </radialGradient>
        <radialGradient id="gm-white-grad" cx="34%" cy="28%" r="72%">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="68%" stop-color="#EAE8E0"/>
          <stop offset="100%" stop-color="#CFCBC0"/>
        </radialGradient>
      </defs>
      ${lines}
      ${coords}
      ${stars}
      ${stones}
      <g id="gm-ghost-layer">${ghost}</g>
      ${hits}
    </svg>`;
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
      const winName = room.winner === "black" ? (room.black_name || t("黑方", "Black")) : (room.white_name || t("白方", "White"));
      const colorLabel = room.winner === "black" ? t("黑棋", "Black") : t("白棋", "White");
      const reason = room.win_reason === "resign" ? t("对手认输", "by resignation") : t("五子连珠", "five in a row");
      const prefix = room.role === room.winner ? t("你赢了！", "You win! ") : "";
      return `<div class="gm-banner is-win">${esc(prefix)}${esc(winName)}（${colorLabel}）${t("获胜 · ", " wins · ")}${reason}</div>`;
    }
    if (room.role === "spectator") {
      const turnName = room.turn === "black" ? (room.black_name || t("黑方", "Black")) : (room.white_name || t("白方", "White"));
      const turnColor = room.turn === "black" ? t("黑棋", "Black") : t("白棋", "White");
      return `<div class="gm-banner is-spec">${t("观战中 · 当前轮到 ", "Spectating · ")}${esc(turnName)}（${turnColor}）</div>`;
    }
    if (room.role === room.turn) {
      return `<div class="gm-banner is-turn">${t("轮到你落子", "Your turn")}</div>`;
    }
    return `<div class="gm-banner">${t("等待对方落子…", "Opponent's turn…")}</div>`;
  }

  function undoBannerHTML() {
    if (!room || room.status !== "playing" || room.undo_by === "none") return "";
    if (room.role === "spectator") {
      const who = room.undo_by === "black" ? t("黑方", "Black") : t("白方", "White");
      return `<div class="gm-undo-box"><span>${who}${t("正在请求悔棋…", " requested an undo…")}</span></div>`;
    }
    if (room.undo_by === room.role) {
      return `<div class="gm-undo-box">
        <span>${t("已发起悔棋请求，等待对方同意…", "Undo requested. Waiting for opponent…")}</span>
        <div class="gm-undo-actions">
          <button type="button" class="btn btn-secondary btn-xs" id="gm-undo-cancel">${t("取消请求", "Cancel")}</button>
        </div>
      </div>`;
    }
    return `<div class="gm-undo-box">
      <span>${t("对方请求悔棋，是否同意？", "Your opponent requested an undo. Allow?")}</span>
      <div class="gm-undo-actions">
        <button type="button" class="btn btn-primary btn-xs" id="gm-undo-accept">${t("同意悔棋", "Allow")}</button>
        <button type="button" class="btn btn-secondary btn-xs" id="gm-undo-reject">${t("拒绝", "Decline")}</button>
      </div>
    </div>`;
  }

  function controlsHTML() {
    if (room.role === "spectator") return "";
    if (room.status === "waiting") {
      return `<div class="gm-controls">
        <button type="button" class="btn btn-secondary btn-sm" id="gm-leave-btn">${t("退出房间", "Leave room")}</button>
      </div>`;
    }
    if (room.status === "playing") {
      const minMoves = room.role === "black" ? 1 : 2;
      const canUndo = room.moves.length >= minMoves && room.undo_by === "none";
      return `<div class="gm-controls">
        <button type="button" class="btn btn-secondary btn-sm" id="gm-undo-req" ${canUndo ? "" : "disabled"}>${t("请求悔棋", "Request undo")}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="gm-resign-btn">${t("认输", "Resign")}</button>
      </div>
      ${confirmResign ? `<div class="gm-resign-confirm">
        <span>${t("确定要认输吗？", "Resign this game?")}</span>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn btn-primary btn-xs" id="gm-resign-yes">${t("确定", "Yes")}</button>
          <button type="button" class="btn btn-secondary btn-xs" id="gm-resign-no">${t("取消", "No")}</button>
        </div>
      </div>` : ""}`;
    }
    // finished
    const meReady = room.role === "black" ? room.rematch_black : room.rematch_white;
    const oppReady = room.role === "black" ? room.rematch_white : room.rematch_black;
    let rematchLabel = t("再来一局（换先手）", "Rematch (swap sides)");
    if (meReady) rematchLabel = t("已准备，等待对方…", "Ready — waiting…");
    else if (oppReady) rematchLabel = t("对方邀请再来一局 · 接受", "Accept rematch (swap)");
    return `<div class="gm-controls">
      <button type="button" class="btn btn-primary btn-sm" id="gm-rematch-btn" ${meReady ? "disabled" : ""}>${rematchLabel}</button>
      <button type="button" class="btn btn-ghost btn-sm" id="gm-leave-btn">${t("离开", "Leave")}</button>
    </div>`;
  }

  function chatCardHTML() {
    const me = api() && api().currentUser();
    const msgs = room.chat || [];
    const canSend = room.role === "black" || room.role === "white";
    const listHtml = msgs.length
      ? msgs.map((m) => {
        const isMe = (room.me_key && m.uid === room.me_key) || (me && m.uid === me.id);
        const dotCls = m.role === "black" ? "black" : "white";
        return `<div class="gm-chat-item ${isMe ? "is-me" : ""}">
          <div class="gm-chat-meta">
            <span class="gm-stone-dot ${dotCls}" aria-hidden="true"></span>
            <span>${esc(m.name || (m.role === "black" ? t("黑方", "Black") : t("白方", "White")))}</span>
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
      ? `<form class="gm-chat-form" id="gm-chat-form" autocomplete="off">
          <input type="text" class="gm-chat-input" id="gm-chat-in" maxlength="120" value="${esc(chatDraft)}" placeholder="${esc(t("发句话给对手…", "Message opponent…"))}" aria-label="${esc(t("聊天消息", "Chat message"))}">
          <button type="submit" class="btn btn-primary btn-xs" id="gm-chat-send">${t("发送", "Send")}</button>
        </form>`
      : `<p class="gm-chat-spec-note">${t("观战模式下仅可查看双方对话", "Spectators can view chat only")}</p>`;

    return `<div class="gm-card gm-chat-card">
      <div class="gm-chat-head">
        <span>${t("对局聊天", "Room chat")}</span>
        <span class="gm-chat-count">${msgs.length}</span>
      </div>
      <div class="gm-chat-list" id="gm-chat-list">${listHtml}</div>
      ${quickHtml}
      ${inputHtml}
    </div>`;
  }

  function render() {
    const root = $("gm-root");
    if (!root) return;

    const prevChatEl = $("gm-chat-in");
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
            <label for="gm-nick-in">${t("你的昵称（选填）", "Nickname (optional)")}</label>
            <input type="text" class="gm-nick-input" id="gm-nick-in" maxlength="20" value="${esc(savedNick)}" placeholder="${esc(t("棋友", "Guest"))}">
          </div>`;

      root.innerHTML = `<div class="gm-gate">
        ${identityHtml}
        <div class="gm-entry-grid">
          <div class="gm-entry-box">
            <h3>${t("创建新房间", "Create a room")}</h3>
            <p>${t("免登录直接开局，生成 6 位房间号发给朋友（创建者执黑先手，再来一局自动换先手）。", "No sign-in needed. Generate a 6-character room code and share it with a friend.")}</p>
            <button type="button" class="btn btn-primary btn-sm" id="gm-create-btn" ${busy ? "disabled" : ""}>${t("创建房间", "Create room")}</button>
          </div>
          <div class="gm-entry-box">
            <h3>${t("加入房间", "Join a room")}</h3>
            <p>${t("输入朋友发来的房间号。房间已有两人时会自动以观战身份进入。", "Enter a friend's room code. If two players are already seated, you'll join as a spectator.")}</p>
            <form id="gm-join-form" class="gm-join-row" autocomplete="off">
              <input type="text" class="gm-code-input" id="gm-code-in" maxlength="10" value="${esc(roomCode)}" placeholder="A3K9P2" aria-label="${esc(t("房间号", "Room code"))}">
              <button type="submit" class="btn btn-secondary btn-sm" ${busy ? "disabled" : ""}>${t("加入", "Join")}</button>
            </form>
          </div>
        </div>
        ${errorMsg ? `<div class="gm-error">${esc(errorMsg)}</div>` : ""}
      </div>`;

      const createBtn = $("gm-create-btn");
      if (createBtn) createBtn.addEventListener("click", createRoom);
      const joinForm = $("gm-join-form");
      if (joinForm) {
        joinForm.addEventListener("submit", (e) => {
          e.preventDefault();
          joinRoom($("gm-code-in").value);
        });
      }
      return;
    }

    const blackActive = room.status === "playing" && room.turn === "black";
    const whiteActive = room.status === "playing" && room.turn === "white";
    const blackTag = room.role === "black" ? ` · ${t("你", "You")}` : "";
    const whiteTag = room.role === "white" ? ` · ${t("你", "You")}` : "";

    root.innerHTML = `<div class="gm-layout">
      <div class="gm-stage">
        <div class="gm-board-wrap">${renderBoardSVG()}</div>
      </div>
      <aside class="gm-side">
        ${statusBannerHTML()}
        ${undoBannerHTML()}
        ${errorMsg ? `<div class="gm-error" style="margin-top:0">${esc(errorMsg)}</div>` : ""}

        <div class="gm-card">
          <div class="gm-players">
            <div class="gm-player ${blackActive ? "is-active" : ""}">
              <div class="gm-player-left">
                <span class="gm-stone-dot black" aria-hidden="true"></span>
                <div style="min-width:0">
                  <div class="gm-player-name">${esc(room.black_name || t("黑方", "Black"))}</div>
                  <div class="gm-player-meta">${t("黑棋先手", "Black · First")}${blackTag}</div>
                </div>
              </div>
              <span class="gm-wins">${room.black_wins} ${t("胜", "W")}</span>
            </div>
            <div class="gm-player ${whiteActive ? "is-active" : ""}">
              <div class="gm-player-left">
                <span class="gm-stone-dot white" aria-hidden="true"></span>
                <div style="min-width:0">
                  <div class="gm-player-name">${room.white_joined ? esc(room.white_name || t("白方", "White")) : t("等待加入…", "Waiting…")}</div>
                  <div class="gm-player-meta">${t("白棋后手", "White · Second")}${whiteTag}</div>
                </div>
              </div>
              <span class="gm-wins">${room.white_wins} ${t("胜", "W")}</span>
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
            <button type="button" class="btn btn-secondary btn-xs" id="gm-copy-code">${t("复制房间号", "Copy code")}</button>
            <button type="button" class="btn btn-secondary btn-xs" id="gm-copy-link">${t("复制邀请链接", "Copy link")}</button>
            <button type="button" class="btn btn-ghost btn-xs" id="gm-toggle-qr">${showQR ? t("收起二维码", "Hide QR") : t("二维码", "QR code")}</button>
          </div>
          ${showQR ? `<div class="gm-qr-box">
            ${qrSVG(inviteUrl())}
            <div class="gm-qr-cap">${t("微信或相机扫码直接进入房间", "Scan to join this room")}</div>
          </div>` : ""}
        </div>

        <div class="gm-card">
          ${controlsHTML()}
          <div class="gm-toggles">
            <label><input type="checkbox" id="gm-opt-nums" ${showNums ? "checked" : ""}><span>${t("显示手数", "Move numbers")}</span></label>
            <label><input type="checkbox" id="gm-opt-sound" ${soundOn ? "checked" : ""}><span>${t("落子音效", "Sound")}</span></label>
          </div>
          <div class="gm-footer-row" style="margin-top:10px">
            <span><span class="gm-conn-dot ${realtimeLive ? "live" : ""}"></span><span class="gm-conn-text">${realtimeLive ? t("实时已连接", "Live") : t("同步中", "Syncing")}</span></span>
            ${room.role === "spectator" ? `<button type="button" class="btn btn-ghost btn-xs" id="gm-leave-btn">${t("退出观战", "Leave")}</button>` : ""}
          </div>
        </div>

        ${chatCardHTML()}
      </aside>
    </div>`;

    bindRoomEvents();
    const listEl = $("gm-chat-list");
    if (listEl) listEl.scrollTop = listEl.scrollHeight;
    if (keepChatFocus) {
      const nextChatEl = $("gm-chat-in");
      if (nextChatEl) {
        nextChatEl.focus();
        if (selStart !== null && selEnd !== null) {
          try { nextChatEl.setSelectionRange(selStart, selEnd); } catch (_) {}
        }
      }
    }
  }

  function bindRoomEvents() {
    const svg = $("gm-board-svg");
    if (svg) {
      svg.addEventListener("click", (e) => {
        const hit = e.target.closest(".gm-hit");
        if (!hit || hit.classList.contains("is-disabled")) return;
        placeStone(Number(hit.dataset.r), Number(hit.dataset.c));
      });
      svg.addEventListener("mousemove", (e) => {
        const hit = e.target.closest(".gm-hit");
        if (!hit || hit.classList.contains("is-disabled")) {
          if (hoverCell) { hoverCell = null; updateGhost(); }
          return;
        }
        const r = Number(hit.dataset.r);
        const c = Number(hit.dataset.c);
        if (!hoverCell || hoverCell[0] !== r || hoverCell[1] !== c) {
          hoverCell = [r, c];
          updateGhost();
        }
      });
      svg.addEventListener("mouseleave", () => {
        if (hoverCell) { hoverCell = null; updateGhost(); }
      });
    }

    const bind = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", fn); };
    bind("gm-copy-code", () => copyText(room.code, t("已复制房间号", "Room code copied")));
    bind("gm-copy-link", () => copyText(inviteUrl(), t("已复制邀请链接", "Invite link copied")));
    bind("gm-toggle-qr", () => { showQR = !showQR; render(); });
    bind("gm-undo-req", () => sendUndo("request"));
    bind("gm-undo-cancel", () => sendUndo("cancel"));
    bind("gm-undo-accept", () => sendUndo("accept"));
    bind("gm-undo-reject", () => sendUndo("reject"));
    bind("gm-resign-btn", () => { confirmResign = !confirmResign; render(); });
    bind("gm-resign-yes", sendResign);
    bind("gm-resign-no", () => { confirmResign = false; render(); });
    bind("gm-rematch-btn", sendRematch);
    bind("gm-leave-btn", leaveRoom);

    const nums = $("gm-opt-nums");
    if (nums) nums.addEventListener("change", () => { showNums = nums.checked; render(); });
    const snd = $("gm-opt-sound");
    if (snd) snd.addEventListener("change", () => { soundOn = snd.checked; });

    const chatForm = $("gm-chat-form");
    const chatIn = $("gm-chat-in");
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

  function updateGhost() {
    const layer = $("gm-ghost-layer");
    if (!layer || !room) return;
    const canPlay = room.status === "playing" && room.role === room.turn;
    if (!canPlay || !hoverCell) {
      layer.innerHTML = "";
      return;
    }
    const [hr, hc] = hoverCell;
    for (let i = 0; i < room.moves.length; i++) {
      if (room.moves[i][0] === hr && room.moves[i][1] === hc) {
        layer.innerHTML = "";
        return;
      }
    }
    const pad = 34;
    const step = 34;
    const cx = pad + hc * step;
    const cy = pad + hr * step;
    const fill = room.role === "black" ? "url(#gm-black-grad)" : "url(#gm-white-grad)";
    layer.innerHTML = `<circle cx="${cx}" cy="${cy}" r="14" fill="${fill}" class="gm-ghost"/>`;
  }

  /* ---------- Init ---------- */
  function refreshNow() {
    if (!room || !api()) return;
    api().gomokuGet(room.code).then((fresh) => {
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
    if (!$("gm-root")) return;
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
    window.OpenPH.registerPage("gomoku", init);
  }
  if (document.readyState !== "loading") {
    init();
  }
})();
