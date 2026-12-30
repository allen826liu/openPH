/* ==========================================================================
   OpenPH — Online Blind Luzhanqi / 军棋暗棋 (junqi.html)
   Server-enforced Fog of War · Setup editor · Full rail/camp/HQ rules · Chat
   ========================================================================== */

(function () {
  "use strict";

  const ROWS = 12;
  const COLS = 5;

  const PIECE_ZH = {
    "9": "司令", "8": "军长", "7": "师长", "6": "旅长", "5": "团长",
    "4": "营长", "3": "连长", "2": "排长", "1": "工兵",
    "B": "炸弹", "M": "地雷", "F": "军旗"
  };
  const PIECE_EN = {
    "9": "Cmd", "8": "Crp", "7": "Div", "6": "Brg", "5": "Reg",
    "4": "Bat", "3": "Cmp", "2": "Plt", "1": "Eng",
    "B": "Bmb", "M": "Min", "F": "Flg"
  };

  const CAMPS = [[2,1],[2,3],[3,2],[4,1],[4,3],[7,1],[7,3],[8,2],[9,1],[9,3]];
  const CAMP_SET = new Set(CAMPS.map(([r, c]) => `${r},${c}`));
  const isCamp = (r, c) => CAMP_SET.has(`${r},${c}`);
  const isBlueHQ = (r, c) => r === 0 && (c === 1 || c === 3);
  const isRedHQ = (r, c) => r === 11 && (c === 1 || c === 3);
  const isHQ = (r, c) => isBlueHQ(r, c) || isRedHQ(r, c);
  const isOwnHQ = (side, r, c) => (side === "red" ? isRedHQ(r, c) : isBlueHQ(r, c));
  const inBounds = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS;

  const t = (zh, en) => (window.OpenPH ? window.OpenPH.t(zh, en) : zh);
  const esc = (v) => (window.OpenPH ? window.OpenPH.esc(v) : String(v || ""));
  const api = () => window.OpenPHApi;
  const $ = (id) => document.getElementById(id);

  let room = null;
  let roomCode = "";
  let loading = false;
  let busy = false;
  let chatBusy = false;
  let errorMsg = "";
  let showQR = false;
  let soundOn = true;
  let confirmResign = false;
  let selected = null;       // [r, c] | null (used for both setup swap & play move)
  let subscribedId = "";
  let realtimeLive = false;
  let pollTimer = null;
  let lastChatId = "";
  let chatDraft = "";
  let audioCtx = null;

  const QUICK_CHATS = [
    ["布好阵了！", "Ready!"],
    ["这步有意思", "Interesting!"],
    ["撞雷了哈哈", "Hit a mine!"],
    ["再来一局", "Rematch?"]
  ];

  /* ---------- Board Geometry & Client Legal Move Mirror ---------- */
  function isBlockedBorder(r1, c1, r2, c2) {
    if (c1 !== c2) return false;
    if ((r1 === 5 && r2 === 6) || (r1 === 6 && r2 === 5)) return c1 === 1 || c1 === 3;
    return false;
  }

  function isRailEdge(r1, c1, r2, c2) {
    const dr = Math.abs(r1 - r2), dc = Math.abs(c1 - c2);
    if (dr + dc !== 1) return false;
    if (dr === 0) return r1 === 1 || r1 === 5 || r1 === 6 || r1 === 10;
    const rMin = Math.min(r1, r2), rMax = Math.max(r1, r2);
    if (c1 === 0 || c1 === 4) return rMin >= 1 && rMax <= 10;
    if (c1 === 2 && rMin === 5 && rMax === 6) return true;
    return false;
  }

  function railNeighbors(r, c) {
    const out = [];
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && isRailEdge(r, c, nr, nc)) out.push([nr, nc]);
    }
    return out;
  }

  function highwayNeighbors(r, c) {
    const out = [];
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && !isBlockedBorder(r, c, nr, nc)) out.push([nr, nc]);
    }
    for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && (isCamp(r, c) || isCamp(nr, nc))) out.push([nr, nc]);
    }
    return out;
  }

  function canMovePiece(board, r, c) {
    const p = board && board[r] && board[r][c];
    if (!p || p.hidden) return false;
    if (p.type === "F" || p.type === "M") return false;
    if (isHQ(r, c)) return false;
    return true;
  }

  function legalTargets(board, fr, fc) {
    if (!canMovePiece(board, fr, fc)) return [];
    const p = board[fr][fc];
    const side = p.side;
    const map = new Map();
    const add = (r, c) => {
      if (isOwnHQ(side, r, c)) return;
      const dest = board[r][c];
      if (!dest) map.set(`${r},${c}`, { r, c, atk: false });
      else if (dest.side !== side && !isCamp(r, c)) map.set(`${r},${c}`, { r, c, atk: true });
    };

    highwayNeighbors(fr, fc).forEach(([nr, nc]) => add(nr, nc));

    if (p.type === "1") {
      const vis = new Set([`${fr},${fc}`]);
      const q = [[fr, fc]];
      while (q.length) {
        const [cr, cc] = q.shift();
        for (const [nr, nc] of railNeighbors(cr, cc)) {
          const k = `${nr},${nc}`;
          if (vis.has(k)) continue;
          vis.add(k);
          const dest = board[nr][nc];
          if (!dest) { add(nr, nc); q.push([nr, nc]); }
          else if (dest.side !== side && !isCamp(nr, nc)) add(nr, nc);
        }
      }
    } else {
      for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
        let cr = fr, cc = fc;
        while (true) {
          const nr = cr + dr, nc = cc + dc;
          if (!inBounds(nr, nc) || !isRailEdge(cr, cc, nr, nc)) break;
          const dest = board[nr][nc];
          if (!dest) { add(nr, nc); cr = nr; cc = nc; }
          else { if (dest.side !== side && !isCamp(nr, nc)) add(nr, nc); break; }
        }
      }
    }
    return Array.from(map.values());
  }

  // Board coordinates in 500×740 viewBox (with extra gap for 山界 between row 5 and row 6)
  // visualRow = 0..11 from top to bottom; visualCol = 0..4 from left to right
  function visualPos(vr, vc) {
    const xs = [55, 152.5, 250, 347.5, 445];
    // Top half vr 0..5: y = 42, 98, 154, 210, 266, 322
    // Gap for 山界: 322 -> 418 (96px)
    // Bottom half vr 6..11: y = 418, 474, 530, 586, 642, 698
    const y = vr <= 5 ? 42 + vr * 56 : 418 + (vr - 6) * 56;
    return [xs[vc], y];
  }

  function toVisual(r, c, flipped) {
    return flipped ? [11 - r, 4 - c] : [r, c];
  }

  /* ---------- Audio ---------- */
  function playTone(kind) {
    if (!soundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      if (kind === "chat") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      } else if (kind === "both" || kind === "lose") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(85, now + 0.16);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      } else if (kind === "win" || kind === "flag") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.18);
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(130, now + 0.06);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      }
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch (_) {}
  }

  function formatTime(ms) {
    if (!ms) return "";
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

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

  function toast(msg) {
    if (window.OpenPH && window.OpenPH.showToast) window.OpenPH.showToast(msg);
  }

  function friendlyErr(err) {
    if (err && err.status === 404 && !roomCode) {
      return t("军棋后端接口正在部署同步中（约 5–10 秒），请稍后重试。", "Luzhanqi service is finishing deployment (~5–10s). Please retry shortly.");
    }
    return api() ? api().friendlyError(err) : t("出错了，请稍后再试。", "Something went wrong.");
  }

  function applyRoom(next, silent) {
    if (!next) return;
    const prev = room;
    const prevCount = prev ? prev.move_count : 0;
    const prevStatus = prev ? prev.status : "";
    const prevChatId = lastChatId;
    room = next;

    const newestMsg = room.chat && room.chat.length ? room.chat[room.chat.length - 1] : null;
    lastChatId = newestMsg ? newestMsg.id : "";

    if (!silent) {
      if (room.move_count > prevCount && room.last_move) {
        playTone(room.last_move.outcome || "move");
        selected = null;
      } else if (room.status === "finished" && prevStatus !== "finished") {
        playTone("flag");
      } else if (newestMsg && newestMsg.id && newestMsg.id !== prevChatId) {
        if (!room.me_key || newestMsg.uid !== room.me_key) playTone("chat");
      }
    }
    if (room.status !== "playing") confirmResign = false;
    if (prev && prev.status !== room.status) selected = null;
    render();
  }

  /* ---------- Realtime (Signal-only) + Perspective-Masked Fetch ---------- */
  function stopSync() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (subscribedId && api()) {
      const id = subscribedId;
      subscribedId = "";
      realtimeLive = false;
      try { api().junqiUnsubscribe(id); } catch (_) {}
    }
  }

  let fetchInFlight = false;
  function refreshNow() {
    if (!room || !api() || fetchInFlight) return;
    fetchInFlight = true;
    api().junqiGet(room.code)
      .then((fresh) => {
        if (fresh && room && (
          fresh.updated !== room.updated ||
          fresh.move_count !== room.move_count ||
          fresh.status !== room.status ||
          fresh.red_ready !== room.red_ready ||
          fresh.blue_ready !== room.blue_ready ||
          fresh.draw_by !== room.draw_by ||
          (fresh.chat || []).length !== (room.chat || []).length
        )) {
          applyRoom(fresh, false);
        }
      })
      .catch(() => {})
      .finally(() => { fetchInFlight = false; });
  }

  function startSync(r) {
    if (!r || !r.id || !api()) return;
    if (subscribedId === r.id) return;
    stopSync();
    subscribedId = r.id;

    // Realtime 只收非敏感状态变更通知（board 在服务端 hidden），收到立即拉取己方脱敏视角
    api().junqiSubscribe(r.id, (ev) => {
      if (!ev) return;
      realtimeLive = true;
      if (ev.action === "delete") {
        stopSync();
        room = null;
        errorMsg = t("房间已关闭。", "Room closed.");
        render();
        return;
      }
      refreshNow();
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
      refreshNow();
    }, 2500);
  }

  function updateConnDot() {
    const dot = document.querySelector(".gm-conn-dot");
    const txt = document.querySelector(".gm-conn-text");
    if (dot) dot.classList.toggle("live", realtimeLive);
    if (txt) txt.textContent = realtimeLive ? t("实时已连接", "Live") : t("同步中", "Syncing");
  }

  /* ---------- API Actions ---------- */
  function readNickInput() {
    const el = $("jq-nick-in");
    if (el && api()) {
      api().setGuestNick(el.value);
      return api().getGuestNick();
    }
    return api() ? api().getGuestNick() : "";
  }

  async function createRoom() {
    if (busy || !api()) return;
    const nick = readNickInput();
    busy = true;
    errorMsg = "";
    render();
    try {
      const res = await api().junqiCreate(nick);
      roomCode = res.code;
      setUrlCode(res.code);
      showQR = false;
      applyRoom(res, true);
      startSync(res);
    } catch (err) {
      errorMsg = friendlyErr(err);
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
      const res = await api().junqiJoin(code, nick);
      roomCode = res.code;
      setUrlCode(res.code);
      showQR = false;
      applyRoom(res, true);
      startSync(res);
    } catch (err) {
      room = null;
      errorMsg = friendlyErr(err);
      render();
    } finally {
      busy = false;
      loading = false;
      render();
    }
  }

  function extractMyLayout() {
    const out = [];
    const rMin = room.role === "red" ? 6 : 0;
    const rMax = room.role === "red" ? 11 : 5;
    for (let r = rMin; r <= rMax; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = room.board[r][c];
        if (p && p.side === room.role && p.type) out.push({ r, c, type: p.type });
      }
    }
    return out;
  }

  function checkSetupPlacement(side, r, c, type) {
    if (type === "F") {
      const ok = side === "red" ? isRedHQ(r, c) : isBlueHQ(r, c);
      if (!ok) return t("军旗必须放在两个大本营之一", "Flag must stay in one of your two HQs");
    }
    if (type === "M") {
      const ok = side === "red" ? (r === 10 || r === 11) : (r === 0 || r === 1);
      if (!ok) return t("地雷只能放在最后两排", "Landmines must stay in the back two rows");
    }
    if (type === "B") {
      const front = side === "red" ? 6 : 5;
      if (r === front) return t("炸弹不能放在第一排", "Bombs cannot be on the front row");
    }
    return "";
  }

  async function applySetupPreset(preset) {
    if (busy || !room || !api()) return;
    busy = true;
    selected = null;
    errorMsg = "";
    try {
      const res = await api().junqiSetup(room.code, { preset });
      applyRoom(res, true);
    } catch (err) {
      errorMsg = friendlyErr(err);
      render();
    } finally {
      busy = false;
    }
  }

  async function swapSetupPieces(r1, c1, r2, c2) {
    const p1 = room.board[r1][c1];
    const p2 = room.board[r2][c2];
    if (!p1 || !p2 || p1.side !== room.role || p2.side !== room.role) return;
    const e1 = checkSetupPlacement(room.role, r2, c2, p1.type);
    if (e1) { toast(e1); selected = null; render(); return; }
    const e2 = checkSetupPlacement(room.role, r1, c1, p2.type);
    if (e2) { toast(e2); selected = null; render(); return; }

    // Optimistic swap + persist to server
    room.board[r1][c1] = p2;
    room.board[r2][c2] = p1;
    selected = null;
    const layout = extractMyLayout();
    render();

    busy = true;
    try {
      const res = await api().junqiSetup(room.code, { layout });
      applyRoom(res, true);
    } catch (err) {
      errorMsg = friendlyErr(err);
      refreshNow();
    } finally {
      busy = false;
    }
  }

  async function toggleReady(wantReady) {
    if (busy || !room || !api()) return;
    busy = true;
    selected = null;
    errorMsg = "";
    try {
      const res = await api().junqiReady(room.code, wantReady);
      applyRoom(res, true);
    } catch (err) {
      errorMsg = friendlyErr(err);
      render();
    } finally {
      busy = false;
    }
  }

  async function submitMove(fr, fc, tr, tc) {
    if (busy || !room || !api()) return;
    busy = true;
    selected = null;
    errorMsg = "";
    try {
      const res = await api().junqiMove(room.code, fr, fc, tr, tc);
      applyRoom(res, false);
    } catch (err) {
      errorMsg = friendlyErr(err);
      render();
    } finally {
      busy = false;
    }
  }

  async function sendDraw(action) {
    if (busy || !room || !api()) return;
    busy = true;
    errorMsg = "";
    try {
      const res = await api().junqiDraw(room.code, action);
      applyRoom(res, false);
    } catch (err) {
      errorMsg = friendlyErr(err);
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
      const res = await api().junqiResign(room.code);
      applyRoom(res, false);
    } catch (err) {
      errorMsg = friendlyErr(err);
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
      const res = await api().junqiRematch(room.code);
      applyRoom(res, true);
    } catch (err) {
      errorMsg = friendlyErr(err);
      render();
    } finally {
      busy = false;
    }
  }

  async function sendChat(rawText, fromInput) {
    const text = String(rawText || "").replace(/\s+/g, " ").trim();
    if (!text || chatBusy || !room || !api()) return;
    if (room.role !== "red" && room.role !== "blue") return;
    chatBusy = true;
    errorMsg = "";
    if (fromInput) {
      chatDraft = "";
      const chatIn = $("jq-chat-in");
      if (chatIn) chatIn.value = "";
    }
    try {
      const res = await api().junqiChat(room.code, text);
      applyRoom(res, true);
    } catch (err) {
      if (fromInput) chatDraft = text;
      errorMsg = friendlyErr(err);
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
    selected = null;
    chatDraft = "";
    lastChatId = "";
    setUrlCode("");
    render();
  }

  /* ---------- Board Tracks SVG & Nodes Rendering ---------- */
  function buildTracksSVG(flipped) {
    const roads = [];
    const rails = [];
    const seen = new Set();

    const addSeg = (r1, c1, r2, c2, rail) => {
      const a = `${r1},${c1}`, b = `${r2},${c2}`;
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (seen.has(k)) return;
      seen.add(k);
      const [vr1, vc1] = toVisual(r1, c1, flipped);
      const [vr2, vc2] = toVisual(r2, c2, flipped);
      const [x1, y1] = visualPos(vr1, vc1);
      const [x2, y2] = visualPos(vr2, vc2);
      if (rail) {
        rails.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--jq-rail-bg)" stroke-width="5.2" stroke-linecap="square"/>`);
        rails.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--jq-rail-dash)" stroke-width="2.6" stroke-dasharray="6 6"/>`);
      } else {
        roads.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--jq-road)" stroke-width="1.8"/>`);
      }
    };

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        for (const [nr, nc] of highwayNeighbors(r, c)) {
          addSeg(r, c, nr, nc, isRailEdge(r, c, nr, nc));
        }
      }
    }

    // Center frontline divider line across 山界
    const divider = `<line x1="18" y1="370" x2="482" y2="370" stroke="var(--jq-road)" stroke-width="1.2" stroke-dasharray="4 5"/>`;

    return `<svg class="jq-tracks-svg" viewBox="0 0 500 740" preserveAspectRatio="none" aria-hidden="true">
      ${divider}
      ${roads.join("")}
      ${rails.join("")}
    </svg>`;
  }

  function pieceLabel(type) {
    return t(PIECE_ZH[type] || type, PIECE_EN[type] || type);
  }

  function renderBoardHTML() {
    const flipped = room.role === "blue";
    const isSetup = (room.status === "waiting" || room.status === "setup") && (room.role === "red" || room.role === "blue");
    const isPlayTurn = room.status === "playing" && room.role === room.turn;
    const myReady = room.role === "red" ? room.red_ready : room.blue_ready;

    const targetMap = new Map();
    if (isPlayTurn && selected) {
      for (const tg of legalTargets(room.board, selected[0], selected[1])) {
        targetMap.set(`${tg.r},${tg.c}`, tg);
      }
    }

    const lm = room.last_move;
    const lmFrom = lm && lm.from ? `${lm.from[0]},${lm.from[1]}` : "";
    const lmTo = lm && lm.to ? `${lm.to[0]},${lm.to[1]}` : "";

    let nodesHtml = "";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const [vr, vc] = toVisual(r, c, flipped);
        const [x, y] = visualPos(vr, vc);
        const leftPct = (x / 500 * 100).toFixed(3);
        const topPct = (y / 740 * 100).toFixed(3);
        const cell = room.board && room.board[r] ? room.board[r][c] : null;
        const camp = isCamp(r, c);
        const hq = isHQ(r, c);
        const k = `${r},${c}`;
        const isSel = selected && selected[0] === r && selected[1] === c;
        const tg = targetMap.get(k);

        let cls = "jq-node";
        if (camp) cls += " is-camp";
        else if (hq) cls += " is-hq";
        if (isSel) cls += " is-sel";
        if (room.status === "playing" || room.status === "finished") {
          if (k === lmFrom) cls += " is-last-from";
          if (k === lmTo) cls += " is-last-to";
        }
        if (tg) cls += tg.atk ? " is-target-atk" : " is-target";

        let inner = "";
        if (cell) {
          let pCls = `jq-piece ${cell.side}`;
          let txt = "";
          if (cell.hidden) {
            pCls += " is-hidden";
            txt = "★";
          } else {
            txt = pieceLabel(cell.type);
            if (cell.revealed) pCls += " is-revealed";
            if (cell.type === "F") pCls += " is-flag";
            else if (cell.type === "M") pCls += " is-mine";
            else if (cell.type === "B") pCls += " is-bomb";
          }
          inner = `<span class="${pCls}">${esc(txt)}</span>`;
        } else if (tg) {
          inner = '<span class="jq-target-dot"></span>';
        } else if (camp) {
          inner = `<span class="jq-node-lbl">${t("行营", "Camp")}</span>`;
        } else if (hq) {
          inner = `<span class="jq-node-lbl">${t("大本营", "HQ")}</span>`;
        }

        nodesHtml += `<button type="button" class="${cls}" style="left:${leftPct}%;top:${topPct}%" data-r="${r}" data-c="${c}" aria-label="${r},${c}">${inner}</button>`;
      }
    }

    // Two mountain badges between row 5 and 6 at cols 1 & 3 (positions remain cols 1 & 3 even when flipped!)
    const [mx1] = visualPos(5, 1);
    const [mx2] = visualPos(5, 3);
    const mtnHtml = `
      <span class="jq-mtn-badge" style="left:${(mx1 / 500 * 100).toFixed(2)}%;top:50%">${t("山界", "Mtn")}</span>
      <span class="jq-mtn-badge" style="left:${(mx2 / 500 * 100).toFixed(2)}%;top:50%">${t("山界", "Mtn")}</span>
    `;

    let setupBar = "";
    if (isSetup) {
      setupBar = `<div class="jq-setup-bar">
        <div class="jq-setup-presets">
          <button type="button" class="btn btn-secondary btn-xs" data-preset="random" ${busy ? "disabled" : ""}>${t("一键随机", "Random")}</button>
          <button type="button" class="btn btn-ghost btn-xs" data-preset="defense" ${busy ? "disabled" : ""}>${t("铁桶护旗", "Defense")}</button>
          <button type="button" class="btn btn-ghost btn-xs" data-preset="attack" ${busy ? "disabled" : ""}>${t("强攻阵型", "Attack")}</button>
        </div>
        <button type="button" class="btn ${myReady ? "btn-secondary" : "btn-primary"} btn-sm" id="jq-ready-btn" ${busy ? "disabled" : ""}>
          ${myReady ? t("取消准备", "Cancel ready") : t("准备开战", "Ready!")}
        </button>
      </div>`;
    }

    return `<div class="jq-board-shell">
      ${setupBar}
      <div class="jq-board-wrap">
        ${buildTracksSVG(flipped)}
        <div class="jq-nodes-layer" id="jq-nodes">${nodesHtml}${mtnHtml}</div>
      </div>
    </div>`;
  }

  function statusBannerHTML() {
    if (room.status === "waiting") {
      return `<div class="gm-banner">${t("等待蓝方通过房间号加入（你可以先调整自己的布阵）", "Waiting for Blue to join (you can arrange your pieces now)")}</div>`;
    }
    if (room.status === "setup") {
      const rTxt = room.red_ready ? t("红方已准备", "Red ready") : t("红方布阵中", "Red setting up");
      const bTxt = room.blue_ready ? t("蓝方已准备", "Blue ready") : t("蓝方布阵中", "Blue setting up");
      return `<div class="gm-banner is-turn">${t("布阵阶段 · 点两个己方棋子即可互换位置", "Setup phase · Tap two of your pieces to swap")}（${rTxt} / ${bTxt}）</div>`;
    }
    if (room.status === "finished") {
      if (room.winner === "draw") {
        return `<div class="gm-banner is-win">${t("双方协议和棋 · 全部棋子已亮牌复盘", "Draw by agreement · All pieces revealed")}</div>`;
      }
      const winName = room.winner === "red" ? (room.red_name || t("红方", "Red")) : (room.blue_name || t("蓝方", "Blue"));
      const sideLabel = room.winner === "red" ? t("红方", "Red") : t("蓝方", "Blue");
      const why = {
        flag: t("扛走军旗", "captured the flag"),
        nomoves: t("对手无子可动", "opponent has no legal moves"),
        resign: t("对手认输", "by resignation")
      }[room.win_reason] || "";
      const pre = room.role === room.winner ? t("你赢了！", "You win! ") : "";
      return `<div class="gm-banner is-win">${esc(pre)}${esc(winName)}（${sideLabel}）${t("获胜 · ", " wins · ")}${why}${t("（已亮牌）", " (revealed)")}</div>`;
    }
    if (room.role === "spectator") {
      const turnName = room.turn === "red" ? (room.red_name || t("红方", "Red")) : (room.blue_name || t("蓝方", "Blue"));
      const tc = room.turn === "red" ? t("红方", "Red") : t("蓝方", "Blue");
      return `<div class="gm-banner is-spec">${t("观战中（暗棋模式，终局亮牌）· 轮到 ", "Spectating · ")}${esc(turnName)}（${tc}）</div>`;
    }
    if (room.role === room.turn) {
      return `<div class="gm-banner is-turn">${t("轮到你行动", "Your turn")}</div>`;
    }
    return `<div class="gm-banner">${t("等待对手行动…", "Opponent's turn…")}</div>`;
  }

  function combatBannerHTML() {
    const lm = room.last_move;
    if (!lm || (room.status !== "playing" && room.status !== "finished")) return "";
    const actor = lm.side === "red" ? t("红方", "Red") : t("蓝方", "Blue");
    let msg = "";
    let alert = false;
    if (lm.outcome === "move") msg = t(`${actor}调动了一枚棋子`, `${actor} moved a piece`);
    else if (lm.outcome === "win") { msg = t(`${actor}进攻得手，吃掉对方棋子！`, `${actor} won the clash!`); alert = true; }
    else if (lm.outcome === "lose") { msg = t(`${actor}进攻失利，撞子阵亡！`, `${actor}'s attacker was defeated!`); alert = true; }
    else if (lm.outcome === "both") { msg = t(`${actor}与对方棋子同归于尽！`, `Mutual destruction!`); alert = true; }
    else if (lm.outcome === "flag") { msg = t(`${actor}成功扛走敌方军旗！`, `${actor} captured the enemy Flag!`); alert = true; }

    if (lm.commander_dead === "both") msg += t(" · 双方司令同时阵亡，双方军旗已亮出！", " · Both Commanders fell — both Flags revealed!");
    else if (lm.commander_dead === "red") msg += t(" · 红方司令阵亡，红方军旗已亮出！", " · Red Commander fell — Red Flag revealed!");
    else if (lm.commander_dead === "blue") msg += t(" · 蓝方司令阵亡，蓝方军旗已亮出！", " · Blue Commander fell — Blue Flag revealed!");

    return `<div class="jq-combat-note ${alert ? "is-alert" : ""}">${esc(msg)}</div>`;
  }

  function drawPromptHTML() {
    if (!room || room.status !== "playing" || room.draw_by === "none") return "";
    if (room.role === "spectator") {
      const who = room.draw_by === "red" ? t("红方", "Red") : t("蓝方", "Blue");
      return `<div class="gm-undo-box"><span>${who}${t("提出了和棋…", " offered a draw…")}</span></div>`;
    }
    if (room.draw_by === room.role) {
      return `<div class="gm-undo-box"><span>${t("已向对方提和，等待回应…", "Draw offered…")}</span>
        <div class="gm-undo-actions"><button type="button" class="btn btn-secondary btn-xs" id="jq-draw-cancel">${t("撤回提和", "Cancel")}</button></div></div>`;
    }
    return `<div class="gm-undo-box"><span>${t("对方提出和棋，是否同意？", "Opponent offered a draw. Accept?")}</span>
      <div class="gm-undo-actions">
        <button type="button" class="btn btn-primary btn-xs" id="jq-draw-accept">${t("同意和棋", "Accept")}</button>
        <button type="button" class="btn btn-secondary btn-xs" id="jq-draw-reject">${t("拒绝", "Decline")}</button>
      </div></div>`;
  }

  function controlsHTML() {
    if (room.role === "spectator") return "";
    if (room.status === "waiting" || room.status === "setup") {
      return `<div class="gm-controls"><button type="button" class="btn btn-secondary btn-sm" id="jq-leave-btn">${t("退出房间", "Leave room")}</button></div>`;
    }
    if (room.status === "playing") {
      const canDraw = room.draw_by === "none";
      return `<div class="gm-controls">
        <button type="button" class="btn btn-secondary btn-sm" id="jq-draw-req" ${canDraw ? "" : "disabled"}>${t("提和", "Offer draw")}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="jq-resign-btn">${t("认输", "Resign")}</button>
      </div>
      ${confirmResign ? `<div class="gm-resign-confirm">
        <span>${t("确定要认输吗？（认输后双方棋子亮牌）", "Resign this game?")}</span>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn btn-primary btn-xs" id="jq-resign-yes">${t("确定", "Yes")}</button>
          <button type="button" class="btn btn-secondary btn-xs" id="jq-resign-no">${t("取消", "No")}</button>
        </div>
      </div>` : ""}`;
    }
    const meReady = room.role === "red" ? room.rematch_red : room.rematch_blue;
    const oppReady = room.role === "red" ? room.rematch_blue : room.rematch_red;
    let label = t("再来一局（换先手）", "Rematch (swap sides)");
    if (meReady) label = t("已准备，等待对方…", "Ready — waiting…");
    else if (oppReady) label = t("对方邀请再来一局 · 接受", "Accept rematch (swap)");
    return `<div class="gm-controls">
      <button type="button" class="btn btn-primary btn-sm" id="jq-rematch-btn" ${meReady ? "disabled" : ""}>${label}</button>
      <button type="button" class="btn btn-ghost btn-sm" id="jq-leave-btn">${t("离开", "Leave")}</button>
    </div>`;
  }

  function chatCardHTML() {
    const msgs = room.chat || [];
    const canSend = room.role === "red" || room.role === "blue";
    const listHtml = msgs.length
      ? msgs.map((m) => {
        const isMe = room.me_key && m.uid === room.me_key;
        const dotCls = m.role === "red" ? "jq-red" : "jq-blue";
        return `<div class="gm-chat-item ${isMe ? "is-me" : ""}">
          <div class="gm-chat-meta">
            <span class="gm-stone-dot ${dotCls}" aria-hidden="true"></span>
            <span>${esc(m.name || (m.role === "red" ? t("红方", "Red") : t("蓝方", "Blue")))}</span>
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
      }).join("")}</div>` : "";

    const inputHtml = canSend
      ? `<form class="gm-chat-form" id="jq-chat-form" autocomplete="off">
          <input type="text" class="gm-chat-input" id="jq-chat-in" maxlength="120" value="${esc(chatDraft)}" placeholder="${esc(t("发句话给对手…", "Message opponent…"))}" aria-label="${esc(t("聊天消息", "Chat message"))}">
          <button type="submit" class="btn btn-primary btn-xs">${t("发送", "Send")}</button>
        </form>`
      : `<p class="gm-chat-spec-note">${t("观战模式下仅可查看双方对话", "Spectators can view chat only")}</p>`;

    return `<div class="gm-card gm-chat-card">
      <div class="gm-chat-head"><span>${t("对局聊天", "Room chat")}</span><span class="gm-chat-count">${msgs.length}</span></div>
      <div class="gm-chat-list" id="jq-chat-list">${listHtml}</div>
      ${quickHtml}
      ${inputHtml}
    </div>`;
  }

  function render() {
    const root = $("jq-root");
    if (!root) return;

    const prevChatEl = $("jq-chat-in");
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
            <label for="jq-nick-in">${t("你的昵称（选填）", "Nickname (optional)")}</label>
            <input type="text" class="gm-nick-input" id="jq-nick-in" maxlength="20" value="${esc(savedNick)}" placeholder="${esc(t("棋友", "Guest"))}">
          </div>`;

      root.innerHTML = `<div class="gm-gate">
        ${identityHtml}
        <div class="gm-entry-grid">
          <div class="gm-entry-box">
            <h3>${t("创建新房间", "Create a room")}</h3>
            <p>${t("免登录直接开局，生成 6 位房间号发给好友（创建者执红先手，标准暗棋防作弊）。", "No sign-in needed. Create a 6-char room code and share with a friend.")}</p>
            <button type="button" class="btn btn-primary btn-sm" id="jq-create-btn" ${busy ? "disabled" : ""}>${t("创建房间", "Create room")}</button>
          </div>
          <div class="gm-entry-box">
            <h3>${t("加入房间", "Join a room")}</h3>
            <p>${t("输入朋友发来的房间号。房间已有两人时自动以观战身份进入。", "Enter a friend's room code. If full, you'll join as a spectator.")}</p>
            <form id="jq-join-form" class="gm-join-row" autocomplete="off">
              <input type="text" class="gm-code-input" id="jq-code-in" maxlength="10" value="${esc(roomCode)}" placeholder="J7M3K9" aria-label="${esc(t("房间号", "Room code"))}">
              <button type="submit" class="btn btn-secondary btn-sm" ${busy ? "disabled" : ""}>${t("加入", "Join")}</button>
            </form>
          </div>
        </div>
        ${errorMsg ? `<div class="gm-error">${esc(errorMsg)}</div>` : ""}
      </div>`;

      $("jq-create-btn").addEventListener("click", createRoom);
      $("jq-join-form").addEventListener("submit", (e) => {
        e.preventDefault();
        joinRoom($("jq-code-in").value);
      });
      return;
    }

    const rActive = room.status === "playing" && room.turn === "red";
    const bActive = room.status === "playing" && room.turn === "blue";
    const rTag = room.role === "red" ? ` · ${t("你", "You")}` : "";
    const bTag = room.role === "blue" ? ` · ${t("你", "You")}` : "";

    root.innerHTML = `<div class="gm-layout">
      <div class="gm-stage">${renderBoardHTML()}</div>
      <aside class="gm-side">
        ${statusBannerHTML()}
        ${combatBannerHTML()}
        ${drawPromptHTML()}
        ${errorMsg ? `<div class="gm-error" style="margin-top:0">${esc(errorMsg)}</div>` : ""}

        <div class="gm-card">
          <div class="gm-players">
            <div class="gm-player ${rActive ? "is-active" : ""}">
              <div class="gm-player-left">
                <span class="gm-stone-dot jq-red" aria-hidden="true"></span>
                <div style="min-width:0">
                  <div class="gm-player-name">${esc(room.red_name || t("红方", "Red"))}</div>
                  <div class="gm-player-meta">${t("红方先手", "Red · First")}${rTag} · ${t(`余 ${room.red_left} 子`, `${room.red_left} left`)}${room.red_commander_dead ? t(" · 司令已亡", " · Cmd KIA") : ""}</div>
                </div>
              </div>
              <span class="gm-wins">${room.red_wins} ${t("胜", "W")}</span>
            </div>
            <div class="gm-player ${bActive ? "is-active" : ""}">
              <div class="gm-player-left">
                <span class="gm-stone-dot jq-blue" aria-hidden="true"></span>
                <div style="min-width:0">
                  <div class="gm-player-name">${room.blue_joined ? esc(room.blue_name || t("蓝方", "Blue")) : t("等待加入…", "Waiting…")}</div>
                  <div class="gm-player-meta">${t("蓝方后手", "Blue · Second")}${bTag}${room.blue_joined ? ` · ${t(`余 ${room.blue_left} 子`, `${room.blue_left} left`)}` : ""}${room.blue_commander_dead ? t(" · 司令已亡", " · Cmd KIA") : ""}</div>
                </div>
              </div>
              <span class="gm-wins">${room.blue_wins} ${t("胜", "W")}</span>
            </div>
          </div>
          <div class="gm-round-meta">
            <span>${t(`第 ${room.round} 局`, `Round ${room.round}`)}</span>
            <span>${t(`共 ${room.move_count} 步`, `${room.move_count} moves`)}</span>
          </div>
        </div>

        <div class="gm-card">
          <div class="gm-room-head">
            <span class="gm-room-label">${t("房间号", "Room code")}</span>
            <span class="gm-room-code">${esc(room.code)}</span>
          </div>
          <div class="gm-share-btns">
            <button type="button" class="btn btn-secondary btn-xs" id="jq-copy-code">${t("复制房间号", "Copy code")}</button>
            <button type="button" class="btn btn-secondary btn-xs" id="jq-copy-link">${t("复制邀请链接", "Copy link")}</button>
            <button type="button" class="btn btn-ghost btn-xs" id="jq-toggle-qr">${showQR ? t("收起二维码", "Hide QR") : t("二维码", "QR code")}</button>
          </div>
          ${showQR ? `<div class="gm-qr-box">
            ${qrSVG(inviteUrl())}
            <div class="gm-qr-cap">${t("微信或相机扫码直接进入房间", "Scan to join this room")}</div>
          </div>` : ""}
        </div>

        <div class="gm-card">
          ${controlsHTML()}
          <div class="gm-toggles">
            <label><input type="checkbox" id="jq-opt-sound" ${soundOn ? "checked" : ""}><span>${t("音效", "Sound")}</span></label>
          </div>
          <div class="gm-footer-row" style="margin-top:10px">
            <span><span class="gm-conn-dot ${realtimeLive ? "live" : ""}"></span><span class="gm-conn-text">${realtimeLive ? t("实时已连接", "Live") : t("同步中", "Syncing")}</span></span>
            ${room.role === "spectator" ? `<button type="button" class="btn btn-ghost btn-xs" id="jq-leave-btn">${t("退出观战", "Leave")}</button>` : ""}
          </div>
        </div>

        ${chatCardHTML()}

        <div class="gm-card">
          <details class="jq-rules-details">
            <summary>${t("军棋暗棋规则速查 ▾", "Rules quick guide ▾")}</summary>
            <ul>
              <li>${t("大小顺序：司令 > 军长 > 师长 > 旅长 > 团长 > 营长 > 连长 > 排长 > 工兵（同级同归于尽）。", "Ranks: Cmd > Crp > Div > Brg > Reg > Bat > Cmp > Plt > Eng (equal = mutual KO).")}</li>
              <li>${t("工兵可挖地雷，且在铁路线上可自由拐弯；其他棋子沿铁路仅直行。", "Engineers defuse Mines and turn corners on railways; others move straight on rails.")}</li>
              <li>${t("炸弹与任何棋子（含司令、地雷）均同归于尽；布阵时炸弹不能放第一排。", "Bombs destroy both sides; cannot start on the front row.")}</li>
              <li>${t("地雷仅限后两排且不可移动；军旗仅限大本营；大本营内棋子不可移出；行营内免疫攻击。", "Mines stay in back 2 rows; HQ pieces cannot move out; Camps protect from attack.")}</li>
              <li>${t("司令阵亡时己方军旗自动亮出；扛走敌方军旗或逼对手无子可动即胜，终局全盘亮牌。", "Flag is revealed when Commander falls; capture Flag or leave opponent with no moves to win.")}</li>
            </ul>
          </details>
        </div>
      </aside>
    </div>`;

    bindRoomEvents();
    const listEl = $("jq-chat-list");
    if (listEl) listEl.scrollTop = listEl.scrollHeight;
    if (keepChatFocus) {
      const nextChatEl = $("jq-chat-in");
      if (nextChatEl) {
        nextChatEl.focus();
        if (selStart !== null && selEnd !== null) {
          try { nextChatEl.setSelectionRange(selStart, selEnd); } catch (_) {}
        }
      }
    }
  }

  function handleNodeClick(r, c) {
    if (!room || busy) return;
    const cell = room.board && room.board[r] ? room.board[r][c] : null;

    // 1. Setup swap mode
    if ((room.status === "waiting" || room.status === "setup") && (room.role === "red" || room.role === "blue")) {
      const myReady = room.role === "red" ? room.red_ready : room.blue_ready;
      if (myReady) {
        toast(t("请先点「取消准备」再调整布阵", "Cancel ready first to edit formation"));
        return;
      }
      if (!cell || cell.side !== room.role) return;
      if (!selected) {
        selected = [r, c];
        render();
      } else if (selected[0] === r && selected[1] === c) {
        selected = null;
        render();
      } else {
        swapSetupPieces(selected[0], selected[1], r, c);
      }
      return;
    }

    // 2. Playing mode
    if (room.status !== "playing" || room.role !== room.turn) return;

    if (selected) {
      if (selected[0] === r && selected[1] === c) {
        selected = null;
        render();
        return;
      }
      const targets = legalTargets(room.board, selected[0], selected[1]);
      if (targets.some((tg) => tg.r === r && tg.c === c)) {
        submitMove(selected[0], selected[1], r, c);
        return;
      }
    }

    if (cell && cell.side === room.role) {
      if (!canMovePiece(room.board, r, c)) {
        toast(t("该棋子不可移动（地雷 / 军旗 / 大本营内）", "This piece cannot move (Mine / Flag / inside HQ)"));
        return;
      }
      selected = [r, c];
      render();
    } else if (selected) {
      selected = null;
      render();
    }
  }

  function bindRoomEvents() {
    const nodes = $("jq-nodes");
    if (nodes) {
      nodes.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-r][data-c]");
        if (!btn) return;
        handleNodeClick(Number(btn.dataset.r), Number(btn.dataset.c));
      });
    }

    document.querySelectorAll("[data-preset]").forEach((b) => {
      b.addEventListener("click", () => applySetupPreset(b.dataset.preset));
    });

    const bind = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", fn); };
    bind("jq-ready-btn", () => {
      const myReady = room.role === "red" ? room.red_ready : room.blue_ready;
      toggleReady(!myReady);
    });
    bind("jq-copy-code", () => copyText(room.code, t("已复制房间号", "Room code copied")));
    bind("jq-copy-link", () => copyText(inviteUrl(), t("已复制邀请链接", "Invite link copied")));
    bind("jq-toggle-qr", () => { showQR = !showQR; render(); });
    bind("jq-draw-req", () => sendDraw("offer"));
    bind("jq-draw-cancel", () => sendDraw("cancel"));
    bind("jq-draw-accept", () => sendDraw("accept"));
    bind("jq-draw-reject", () => sendDraw("reject"));
    bind("jq-resign-btn", () => { confirmResign = !confirmResign; render(); });
    bind("jq-resign-yes", sendResign);
    bind("jq-resign-no", () => { confirmResign = false; render(); });
    bind("jq-rematch-btn", sendRematch);
    bind("jq-leave-btn", leaveRoom);

    const snd = $("jq-opt-sound");
    if (snd) snd.addEventListener("change", () => { soundOn = snd.checked; });

    const chatForm = $("jq-chat-form");
    const chatIn = $("jq-chat-in");
    if (chatIn) chatIn.addEventListener("input", () => { chatDraft = chatIn.value; });
    if (chatForm) {
      chatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (chatIn) sendChat(chatIn.value, true);
      });
    }
    document.querySelectorAll("[data-quick-chat]").forEach((b) => {
      b.addEventListener("click", () => sendChat(b.dataset.quickChat, false));
    });
  }

  /* ---------- Init ---------- */
  let initialized = false;
  function init() {
    if (!$("jq-root")) return;
    roomCode = readUrlCode();
    if (window.OpenPH && window.OpenPH.setActiveRender) {
      window.OpenPH.setActiveRender(render);
    }
    if (!initialized) {
      initialized = true;
      const onAuth = () => {
        if (room) refreshNow();
        else render();
      };
      if (api()) api().onAuthChange(onAuth);
      document.addEventListener("openph:auth", onAuth);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshNow(); });
      window.addEventListener("online", refreshNow);
      window.addEventListener("beforeunload", stopSync);
    }
    if (roomCode && (!room || room.code !== roomCode)) {
      joinRoom(roomCode);
    } else {
      render();
    }
  }

  if (window.OpenPH && window.OpenPH.registerPage) {
    window.OpenPH.registerPage("junqi", init);
  }
  if (document.readyState !== "loading") {
    init();
  }
})();
