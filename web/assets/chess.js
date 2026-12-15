/* ==========================================================================
   OpenPH — Online Chess (chess.html)
   No login required (guest or OpenPH account) · Room-code pairing · Full rules
   ========================================================================== */

(function () {
  "use strict";

  const INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const FILES = "abcdefgh";
  const PIECE_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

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
  let flipped = false;
  let flippedManual = false;
  let confirmResign = false;
  let selectedSq = "";
  let pendingPromo = null; // { from, to }
  let subscribedId = "";
  let realtimeLive = false;
  let pollTimer = null;
  let lastChatId = "";
  let chatDraft = "";
  let audioCtx = null;

  const QUICK_CHATS = [
    ["你好", "Hi!"],
    ["好棋！", "Nice move!"],
    ["将军！", "Check!"],
    ["再来一局", "Rematch?"]
  ];

  /* ---------- Crisp Vector SVG Chess Pieces ---------- */
  function pieceSVG(code, cls) {
    if (!code) return "";
    const isW = code === code.toUpperCase();
    const low = code.toLowerCase();
    const fill = isW ? "#FFFDF7" : "#22211F";
    const stroke = isW ? "#22211F" : "#111110";
    const detail = isW ? "#22211F" : "#EAE6DC";
    let body = "";
    if (low === "p") {
      body = `<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
    } else if (low === "r") {
      body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round">
        <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>
        <path d="M34 14l-3 3H14l-3-3"/>
        <path d="M31 17v12.5H14V17"/>
        <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
        <path d="M11 14h23" fill="none" stroke="${detail}" stroke-width="1.2"/>
      </g>`;
    } else if (low === "n") {
      body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/>
        <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"/>
        <circle cx="15" cy="15.5" r="1.2" fill="${detail}" stroke="none"/>
      </g>`;
    } else if (low === "b") {
      body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
        <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
        <circle cx="22.5" cy="8" r="2.5"/>
        <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="${detail}" stroke-width="1.3"/>
      </g>`;
    } else if (low === "q") {
      body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="6" cy="12" r="2.3"/><circle cx="14" cy="9" r="2.3"/><circle cx="22.5" cy="8" r="2.3"/><circle cx="31" cy="9" r="2.3"/><circle cx="39" cy="12" r="2.3"/>
        <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
        <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
        <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="${detail}" stroke-width="1.2"/>
      </g>`;
    } else if (low === "k") {
      body = `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22.5 11.63V6M20 8h5" fill="none" stroke="${stroke}" stroke-width="2"/>
        <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
        <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>
        <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0" fill="none" stroke="${detail}" stroke-width="1.2"/>
      </g>`;
    }
    return `<svg class="${cls || "ch-piece"}" viewBox="0 0 45 45" aria-hidden="true">${body}</svg>`;
  }

  /* ---------- Client-side Legal Move Engine (mirrors server chess.js for instant UX) ---------- */
  function isUpper(ch) { return ch >= "A" && ch <= "Z"; }
  function pColor(ch) { return !ch ? "" : (isUpper(ch) ? "w" : "b"); }
  function rcToSq(r, c) { return FILES[c] + String(8 - r); }
  function cloneB(b) { return b.map((row) => row.slice()); }

  function parseFen(fen) {
    const parts = String(fen || INITIAL_FEN).trim().split(/\s+/);
    const rows = parts[0].split("/");
    const board = [];
    for (let r = 0; r < 8; r++) {
      const line = [];
      const src = rows[r] || "8";
      for (let i = 0; i < src.length; i++) {
        const ch = src[i];
        if (ch >= "1" && ch <= "8") {
          for (let k = 0; k < parseInt(ch, 10); k++) line.push("");
        } else {
          line.push(ch);
        }
      }
      while (line.length < 8) line.push("");
      board.push(line);
    }
    return {
      board,
      turn: parts[1] === "b" ? "b" : "w",
      castling: parts[2] && parts[2] !== "-" ? parts[2] : "",
      ep: parts[3] && parts[3] !== "-" ? parts[3] : ""
    };
  }

  function findKing(board, color) {
    const k = color === "w" ? "K" : "k";
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (board[r][c] === k) return [r, c];
    return null;
  }

  function isSqAttacked(board, r, c, byColor) {
    const pDir = byColor === "w" ? 1 : -1;
    const pCh = byColor === "w" ? "P" : "p";
    for (let dc = -1; dc <= 1; dc += 2) {
      const pr = r + pDir, pc = c + dc;
      if (pr >= 0 && pr < 8 && pc >= 0 && pc < 8 && board[pr][pc] === pCh) return true;
    }
    const nCh = byColor === "w" ? "N" : "n";
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === nCh) return true;
    }
    const kCh = byColor === "w" ? "K" : "k";
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === kCh) return true;
    }
    const bCh = byColor === "w" ? "B" : "b", qCh = byColor === "w" ? "Q" : "q", rCh = byColor === "w" ? "R" : "r";
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr][nc];
        if (p) { if (p === bCh || p === qCh) return true; break; }
        nr += dr; nc += dc;
      }
    }
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr][nc];
        if (p) { if (p === rCh || p === qCh) return true; break; }
        nr += dr; nc += dc;
      }
    }
    return false;
  }

  function legalMovesFrom(st, fromSq) {
    const color = st.turn;
    const opp = color === "w" ? "b" : "w";
    const b = st.board;
    const fc = FILES.indexOf(fromSq[0]);
    const fr = 8 - parseInt(fromSq[1], 10);
    if (fc < 0 || fr < 0 || fr > 7) return [];
    const p = b[fr][fc];
    if (!p || pColor(p) !== color) return [];
    const low = p.toLowerCase();
    const pseudo = [];
    const add = (tr, tc, extra) => {
      const isPromo = low === "p" && (tr === 0 || tr === 7);
      pseudo.push(Object.assign({ fr, fc, tr, tc, from: fromSq, to: rcToSq(tr, tc), isPromo }, extra || {}));
    };

    if (low === "p") {
      const dir = color === "w" ? -1 : 1;
      const startRow = color === "w" ? 6 : 1;
      const r1 = fr + dir;
      if (r1 >= 0 && r1 < 8 && !b[r1][fc]) {
        add(r1, fc);
        const r2 = fr + dir * 2;
        if (fr === startRow && !b[r2][fc]) add(r2, fc);
      }
      for (const dc of [-1, 1]) {
        const nc = fc + dc;
        if (r1 < 0 || r1 > 7 || nc < 0 || nc > 7) continue;
        if (b[r1][nc] && pColor(b[r1][nc]) === opp) add(r1, nc, { isCap: true });
        else if (st.ep && rcToSq(r1, nc) === st.ep) add(r1, nc, { isEp: true, isCap: true });
      }
    } else if (low === "n") {
      for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
        const nr = fr + dr, nc = fc + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && pColor(b[nr][nc]) !== color) {
          add(nr, nc, { isCap: !!b[nr][nc] });
        }
      }
    } else if (low === "b" || low === "r" || low === "q") {
      const dirs = [];
      if (low === "b" || low === "q") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      if (low === "r" || low === "q") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      for (const [dr, dc] of dirs) {
        let nr = fr + dr, nc = fc + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          if (!b[nr][nc]) add(nr, nc);
          else { if (pColor(b[nr][nc]) === opp) add(nr, nc, { isCap: true }); break; }
          nr += dr; nc += dc;
        }
      }
    } else if (low === "k") {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = fr + dr, nc = fc + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && pColor(b[nr][nc]) !== color) {
          add(nr, nc, { isCap: !!b[nr][nc] });
        }
      }
      const hr = color === "w" ? 7 : 0;
      if (fr === hr && fc === 4 && !isSqAttacked(b, hr, 4, opp)) {
        const kr = color === "w" ? "K" : "k", qr = color === "w" ? "Q" : "q", rk = color === "w" ? "R" : "r";
        if (st.castling.includes(kr) && b[hr][7] === rk && !b[hr][5] && !b[hr][6] && !isSqAttacked(b, hr, 5, opp) && !isSqAttacked(b, hr, 6, opp)) {
          add(hr, 6, { isCastle: "K" });
        }
        if (st.castling.includes(qr) && b[hr][0] === rk && !b[hr][1] && !b[hr][2] && !b[hr][3] && !isSqAttacked(b, hr, 3, opp) && !isSqAttacked(b, hr, 2, opp)) {
          add(hr, 2, { isCastle: "Q" });
        }
      }
    }

    return pseudo.filter((mv) => {
      const nb = cloneB(b);
      nb[mv.fr][mv.fc] = "";
      if (mv.isEp) nb[mv.fr][mv.tc] = "";
      nb[mv.tr][mv.tc] = mv.isPromo ? (color === "w" ? "Q" : "q") : p;
      if (mv.isCastle === "K") { nb[mv.fr][5] = nb[mv.fr][7]; nb[mv.fr][7] = ""; }
      if (mv.isCastle === "Q") { nb[mv.fr][3] = nb[mv.fr][0]; nb[mv.fr][0] = ""; }
      const k = findKing(nb, color);
      return k ? !isSqAttacked(nb, k[0], k[1], opp) : true;
    });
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
      } else if (kind === "win") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.18);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(kind === "check" ? 420 : 250, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.065);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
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

  function normalizeRecord(rec, prev) {
    if (!rec) return null;
    const role = rec.role || (prev && prev.round === (rec.round || 1) ? prev.role : "spectator");
    const meKey = rec.me_key || (prev ? prev.me_key : "");
    return {
      id: rec.id,
      code: rec.code,
      status: rec.status,
      white_joined: rec.white_joined !== undefined ? !!rec.white_joined : !!rec.white_name,
      black_joined: rec.black_joined !== undefined ? !!rec.black_joined : (rec.status !== "waiting" || !!rec.black_name),
      white_name: rec.white_name || "",
      black_name: rec.black_name || "",
      turn: rec.turn || "w",
      fen: rec.fen || INITIAL_FEN,
      moves: Array.isArray(rec.moves) ? rec.moves : [],
      winner: rec.winner || "none",
      win_reason: rec.win_reason || "none",
      in_check: !!rec.in_check,
      undo_by: rec.undo_by || "none",
      draw_by: rec.draw_by || "none",
      rematch_w: !!rec.rematch_w,
      rematch_b: !!rec.rematch_b,
      round: rec.round || 1,
      white_wins: rec.white_wins || 0,
      black_wins: rec.black_wins || 0,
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
    if (room && !flippedManual) flipped = room.role === "b";

    // Round swapped via Realtime: fetch authoritative role from custom endpoint
    if (fromRealtime && room && prevRound && room.round !== prevRound && api()) {
      api().chessGet(room.code).then((fresh) => {
        if (fresh) applyRoom(fresh, true, false);
      }).catch(() => {});
    }

    const newestMsg = room && room.chat.length ? room.chat[room.chat.length - 1] : null;
    lastChatId = newestMsg ? newestMsg.id : "";
    if (!silent && room) {
      if (room.moves.length > prevCount) {
        if (room.status === "finished" && prevStatus !== "finished") playTone("win");
        else if (room.in_check) playTone("check");
        else playTone("move");
        selectedSq = "";
        pendingPromo = null;
      } else if (room.status === "finished" && prevStatus !== "finished") {
        playTone("win");
      } else if (newestMsg && newestMsg.id && newestMsg.id !== prevChatId) {
        if (!room.me_key || newestMsg.uid !== room.me_key) playTone("chat");
      }
    }
    if (room && room.status !== "playing") {
      confirmResign = false;
      selectedSq = "";
      pendingPromo = null;
    }
    render();
  }

  /* ---------- Realtime & Resync ---------- */
  function stopSync() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (subscribedId && api()) {
      const id = subscribedId;
      subscribedId = "";
      realtimeLive = false;
      try { api().chessUnsubscribe(id); } catch (_) {}
    }
  }

  function refreshNow() {
    if (!room || !api()) return;
    api().chessGet(room.code).then((fresh) => {
      if (fresh && room && fresh.updated !== room.updated) applyRoom(fresh, false, false);
    }).catch(() => {});
  }

  function startSync(r) {
    if (!r || !r.id || !api()) return;
    if (subscribedId === r.id) return;
    stopSync();
    subscribedId = r.id;

    api().chessSubscribe(r.id, (ev) => {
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
      refreshNow();
    }, 2500);
  }

  function updateConnDot() {
    const dot = document.querySelector(".gm-conn-dot");
    const txt = document.querySelector(".gm-conn-text");
    if (dot) dot.classList.toggle("live", realtimeLive);
    if (txt) txt.textContent = realtimeLive ? t("实时已连接", "Live") : t("同步中", "Syncing");
  }

  function friendlyErr(err) {
    if (err && err.status === 404 && !roomCode) {
      return t("国际象棋后端接口正在部署同步中（约 5–10 秒），请稍后重试。", "Chess service is finishing deployment (~5–10s). Please try again shortly.");
    }
    return api() ? api().friendlyError(err) : t("出错了，请稍后再试。", "Something went wrong.");
  }

  /* ---------- API Actions ---------- */
  function readNickInput() {
    const el = $("ch-nick-in");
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
      const res = await api().chessCreate(nick);
      roomCode = res.code;
      setUrlCode(res.code);
      showQR = false;
      flippedManual = false;
      applyRoom(res, true, false);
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
      const res = await api().chessJoin(code, nick);
      roomCode = res.code;
      setUrlCode(res.code);
      showQR = false;
      flippedManual = false;
      applyRoom(res, true, false);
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

  async function submitMove(from, to, promo) {
    if (busy || !room || !api()) return;
    busy = true;
    selectedSq = "";
    pendingPromo = null;
    errorMsg = "";
    try {
      const res = await api().chessMove(room.code, from, to, promo);
      applyRoom(res, false, false);
    } catch (err) {
      errorMsg = friendlyErr(err);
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
      const res = await api().chessUndo(room.code, action);
      selectedSq = "";
      pendingPromo = null;
      applyRoom(res, true, false);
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
      const res = await api().chessDraw(room.code, action);
      applyRoom(res, false, false);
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
      const res = await api().chessResign(room.code);
      applyRoom(res, false, false);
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
      const res = await api().chessRematch(room.code);
      flippedManual = false;
      applyRoom(res, true, false);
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
    if (room.role !== "w" && room.role !== "b") return;
    chatBusy = true;
    errorMsg = "";
    if (fromInput) {
      chatDraft = "";
      const chatIn = $("ch-chat-in");
      if (chatIn) chatIn.value = "";
    }
    try {
      const res = await api().chessChat(room.code, text);
      applyRoom(res, true, false);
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
    selectedSq = "";
    pendingPromo = null;
    chatDraft = "";
    lastChatId = "";
    setUrlCode("");
    render();
  }

  /* ---------- Captured Pieces & Board HTML ---------- */
  function computeCaptures() {
    const capByWhite = []; // black pieces captured by white (lowercase)
    const capByBlack = []; // white pieces captured by black (uppercase)
    let wScore = 0, bScore = 0;
    const moves = room.moves || [];
    for (let i = 0; i < moves.length; i++) {
      const cap = moves[i].captured;
      if (!cap) continue;
      const v = PIECE_VAL[cap.toLowerCase()] || 0;
      if (isUpper(cap)) { capByBlack.push(cap); bScore += v; }
      else { capByWhite.push(cap); wScore += v; }
    }
    const order = (a, b) => (PIECE_VAL[b.toLowerCase()] || 0) - (PIECE_VAL[a.toLowerCase()] || 0);
    capByWhite.sort(order);
    capByBlack.sort(order);
    return { capByWhite, capByBlack, diff: wScore - bScore };
  }

  function renderBoardHTML() {
    const st = parseFen(room.fen);
    const canPlay = room.status === "playing" && room.role === room.turn;
    const legal = canPlay && selectedSq ? legalMovesFrom(st, selectedSq) : [];
    const targetMap = new Map();
    legal.forEach((m) => targetMap.set(m.to, m));

    const last = room.moves.length ? room.moves[room.moves.length - 1] : null;
    const checkKing = room.in_check ? findKing(st.board, st.turn) : null;
    const checkSq = checkKing ? rcToSq(checkKing[0], checkKing[1]) : "";

    const rowsOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const colsOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

    let squares = "";
    for (let ri = 0; ri < 8; ri++) {
      const r = rowsOrder[ri];
      for (let ci = 0; ci < 8; ci++) {
        const c = colsOrder[ci];
        const sq = rcToSq(r, c);
        const piece = st.board[r][c];
        const isDark = (r + c) % 2 === 1;
        const isLast = last && (last.from === sq || last.to === sq);
        const isSel = selectedSq === sq;
        const isCheck = checkSq === sq;
        const target = targetMap.get(sq);

        let cls = "ch-sq";
        if (isDark) cls += " is-dark";
        if (isLast) cls += " is-last";
        if (isSel) cls += " is-sel";
        if (isCheck) cls += " is-check";

        let inner = "";
        if (ci === 0) inner += `<span class="ch-coord-rank">${8 - r}</span>`;
        if (ri === 7) inner += `<span class="ch-coord-file">${FILES[c]}</span>`;
        if (piece) inner += pieceSVG(piece, "ch-piece");
        if (target) inner += target.isCap ? '<span class="ch-ring"></span>' : '<span class="ch-dot"></span>';

        squares += `<button type="button" class="${cls}" data-sq="${sq}" aria-label="${sq}">${inner}</button>`;
      }
    }

    const caps = computeCaptures();
    const topSide = flipped ? "w" : "b";
    const botSide = flipped ? "b" : "w";
    const capRow = (side) => {
      const name = side === "w" ? (room.white_name || t("白方", "White")) : (room.black_joined ? (room.black_name || t("黑方", "Black")) : t("等待加入…", "Waiting…"));
      const list = side === "w" ? caps.capByWhite : caps.capByBlack;
      const adv = side === "w" ? (caps.diff > 0 ? `+${caps.diff}` : "") : (caps.diff < 0 ? `+${-caps.diff}` : "");
      return `<div class="ch-cap-bar">
        <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;color:var(--ink-1)">
          <span class="gm-stone-dot ${side === "w" ? "white" : "black"}" style="width:12px;height:12px"></span>${esc(name)}
        </span>
        <span class="ch-cap-pieces">${list.map((p) => pieceSVG(p, "ch-cap-icon")).join("")}${adv ? `<span class="ch-cap-adv">${adv}</span>` : ""}</span>
      </div>`;
    };

    let promoHtml = "";
    if (pendingPromo) {
      const opts = room.role === "w" ? ["Q", "R", "B", "N"] : ["q", "r", "b", "n"];
      promoHtml = `<div class="ch-promo-mask" id="ch-promo-mask">
        <div class="ch-promo-card">
          <p>${t("选择兵升变棋子", "Promote pawn to")}</p>
          <div class="ch-promo-row">
            ${opts.map((p) => `<button type="button" class="ch-promo-btn" data-promo="${p.toLowerCase()}">${pieceSVG(p, "ch-piece")}</button>`).join("")}
          </div>
        </div>
      </div>`;
    }

    return `<div class="ch-board-shell">
      ${capRow(topSide)}
      <div class="ch-board-wrap">
        <div class="ch-board" id="ch-board" role="grid" aria-label="${esc(t("国际象棋棋盘", "Chess board"))}">${squares}</div>
        ${promoHtml}
      </div>
      ${capRow(botSide)}
    </div>`;
  }

  function statusBannerHTML() {
    if (room.status === "waiting") {
      return `<div class="gm-banner">${t("等待对手通过房间号加入…", "Waiting for an opponent to join…")}</div>`;
    }
    if (room.status === "finished") {
      if (room.winner === "draw") {
        const why = {
          stalemate: t("逼和", "stalemate"),
          insufficient: t("子力不足", "insufficient material"),
          fifty: t("50 回合规则", "50-move rule"),
          repetition: t("三次重复局面", "threefold repetition"),
          agreement: t("双方协议和棋", "by agreement")
        }[room.win_reason] || t("和棋", "draw");
        return `<div class="gm-banner is-win">${t("本局和棋 · ", "Draw · ")}${why}</div>`;
      }
      const winName = room.winner === "w" ? (room.white_name || t("白方", "White")) : (room.black_name || t("黑方", "Black"));
      const cLabel = room.winner === "w" ? t("白棋", "White") : t("黑棋", "Black");
      const why = room.win_reason === "resign" ? t("对手认输", "by resignation") : t("将杀", "checkmate");
      const pre = room.role === room.winner ? t("你赢了！", "You win! ") : "";
      return `<div class="gm-banner is-win">${esc(pre)}${esc(winName)}（${cLabel}）${t("获胜 · ", " wins · ")}${why}</div>`;
    }
    if (room.role === "spectator") {
      const turnName = room.turn === "w" ? (room.white_name || t("白方", "White")) : (room.black_name || t("黑方", "Black"));
      const tc = room.turn === "w" ? t("白棋", "White") : t("黑棋", "Black");
      return `<div class="gm-banner is-spec">${t("观战中 · 轮到 ", "Spectating · ")}${esc(turnName)}（${tc}）${room.in_check ? t(" · 将军！", " · Check!") : ""}</div>`;
    }
    if (room.role === room.turn) {
      return `<div class="gm-banner is-turn">${room.in_check ? t("你被将军了！请应将", "Check! Your move") : t("轮到你走子", "Your turn")}</div>`;
    }
    return `<div class="gm-banner">${t("等待对方走子…", "Opponent's turn…")}${room.in_check ? t("（将军）", " (Check)") : ""}</div>`;
  }

  function promptsHTML() {
    if (!room || room.status !== "playing") return "";
    let out = "";
    if (room.undo_by !== "none") {
      if (room.role === "spectator") {
        const who = room.undo_by === "w" ? t("白方", "White") : t("黑方", "Black");
        out += `<div class="gm-undo-box"><span>${who}${t("正在请求悔棋…", " requested an undo…")}</span></div>`;
      } else if (room.undo_by === room.role) {
        out += `<div class="gm-undo-box"><span>${t("已发起悔棋请求，等待对方同意…", "Undo requested…")}</span>
          <div class="gm-undo-actions"><button type="button" class="btn btn-secondary btn-xs" id="ch-undo-cancel">${t("取消请求", "Cancel")}</button></div></div>`;
      } else {
        out += `<div class="gm-undo-box"><span>${t("对方请求悔棋，是否同意？", "Opponent requested an undo. Allow?")}</span>
          <div class="gm-undo-actions">
            <button type="button" class="btn btn-primary btn-xs" id="ch-undo-accept">${t("同意悔棋", "Allow")}</button>
            <button type="button" class="btn btn-secondary btn-xs" id="ch-undo-reject">${t("拒绝", "Decline")}</button>
          </div></div>`;
      }
    }
    if (room.draw_by !== "none") {
      if (room.role === "spectator") {
        const who = room.draw_by === "w" ? t("白方", "White") : t("黑方", "Black");
        out += `<div class="gm-undo-box"><span>${who}${t("提出了和棋…", " offered a draw…")}</span></div>`;
      } else if (room.draw_by === room.role) {
        out += `<div class="gm-undo-box"><span>${t("已向对方提和，等待回应…", "Draw offered…")}</span>
          <div class="gm-undo-actions"><button type="button" class="btn btn-secondary btn-xs" id="ch-draw-cancel">${t("撤回提和", "Cancel")}</button></div></div>`;
      } else {
        out += `<div class="gm-undo-box"><span>${t("对方提出和棋，是否同意？", "Opponent offered a draw. Accept?")}</span>
          <div class="gm-undo-actions">
            <button type="button" class="btn btn-primary btn-xs" id="ch-draw-accept">${t("同意和棋", "Accept")}</button>
            <button type="button" class="btn btn-secondary btn-xs" id="ch-draw-reject">${t("拒绝", "Decline")}</button>
          </div></div>`;
      }
    }
    return out;
  }

  function controlsHTML() {
    if (room.role === "spectator") return "";
    if (room.status === "waiting") {
      return `<div class="gm-controls"><button type="button" class="btn btn-secondary btn-sm" id="ch-leave-btn">${t("退出房间", "Leave room")}</button></div>`;
    }
    if (room.status === "playing") {
      const minMoves = room.role === "w" ? 1 : 2;
      const canUndo = room.moves.length >= minMoves && room.undo_by === "none";
      const canDraw = room.draw_by === "none";
      return `<div class="gm-controls">
        <button type="button" class="btn btn-secondary btn-sm" id="ch-undo-req" ${canUndo ? "" : "disabled"}>${t("悔棋", "Undo")}</button>
        <button type="button" class="btn btn-secondary btn-sm" id="ch-draw-req" ${canDraw ? "" : "disabled"}>${t("提和", "Draw")}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="ch-resign-btn">${t("认输", "Resign")}</button>
      </div>
      ${confirmResign ? `<div class="gm-resign-confirm">
        <span>${t("确定要认输吗？", "Resign this game?")}</span>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn btn-primary btn-xs" id="ch-resign-yes">${t("确定", "Yes")}</button>
          <button type="button" class="btn btn-secondary btn-xs" id="ch-resign-no">${t("取消", "No")}</button>
        </div>
      </div>` : ""}`;
    }
    const meReady = room.role === "w" ? room.rematch_w : room.rematch_b;
    const oppReady = room.role === "w" ? room.rematch_b : room.rematch_w;
    let label = t("再来一局（换先手）", "Rematch (swap sides)");
    if (meReady) label = t("已准备，等待对方…", "Ready — waiting…");
    else if (oppReady) label = t("对方邀请再来一局 · 接受", "Accept rematch (swap)");
    return `<div class="gm-controls">
      <button type="button" class="btn btn-primary btn-sm" id="ch-rematch-btn" ${meReady ? "disabled" : ""}>${label}</button>
      <button type="button" class="btn btn-ghost btn-sm" id="ch-leave-btn">${t("离开", "Leave")}</button>
    </div>`;
  }

  function movesLogHTML() {
    const ms = room.moves || [];
    if (!ms.length) return "";
    const pairs = [];
    for (let i = 0; i < ms.length; i += 2) {
      const n = Math.floor(i / 2) + 1;
      const wSan = ms[i] ? ms[i].san : "";
      const bSan = ms[i + 1] ? ms[i + 1].san : "";
      pairs.push(`<span class="ch-move-pair"><span class="ch-move-num">${n}.</span><span>${esc(wSan)}</span>${bSan ? `<span>${esc(bSan)}</span>` : ""}</span>`);
    }
    return `<div class="gm-card" style="padding:12px 14px">
      <div class="gm-chat-head" style="margin-bottom:8px"><span>${t("着法记录", "Moves")}</span><span class="gm-chat-count">${ms.length}</span></div>
      <div class="ch-moves-list" id="ch-moves-list">${pairs.join("")}</div>
    </div>`;
  }

  function chatCardHTML() {
    const msgs = room.chat || [];
    const canSend = room.role === "w" || room.role === "b";
    const listHtml = msgs.length
      ? msgs.map((m) => {
        const isMe = room.me_key && m.uid === room.me_key;
        const dotCls = m.role === "w" ? "white" : "black";
        return `<div class="gm-chat-item ${isMe ? "is-me" : ""}">
          <div class="gm-chat-meta">
            <span class="gm-stone-dot ${dotCls}" aria-hidden="true"></span>
            <span>${esc(m.name || (m.role === "w" ? t("白方", "White") : t("黑方", "Black")))}</span>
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
      ? `<form class="gm-chat-form" id="ch-chat-form" autocomplete="off">
          <input type="text" class="gm-chat-input" id="ch-chat-in" maxlength="120" value="${esc(chatDraft)}" placeholder="${esc(t("发句话给对手…", "Message opponent…"))}" aria-label="${esc(t("聊天消息", "Chat message"))}">
          <button type="submit" class="btn btn-primary btn-xs">${t("发送", "Send")}</button>
        </form>`
      : `<p class="gm-chat-spec-note">${t("观战模式下仅可查看双方对话", "Spectators can view chat only")}</p>`;

    return `<div class="gm-card gm-chat-card">
      <div class="gm-chat-head"><span>${t("对局聊天", "Room chat")}</span><span class="gm-chat-count">${msgs.length}</span></div>
      <div class="gm-chat-list" id="ch-chat-list">${listHtml}</div>
      ${quickHtml}
      ${inputHtml}
    </div>`;
  }

  function render() {
    const root = $("ch-root");
    if (!root) return;

    const prevChatEl = $("ch-chat-in");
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
        ? `<div class="ch-nick-bar"><span>${t(`当前使用 OpenPH 账号：`, `Signed in as `)}<strong>${esc(me.name || t("同学", "Student"))}</strong></span></div>`
        : `<div class="ch-nick-bar">
            <label for="ch-nick-in">${t("你的昵称（选填）", "Nickname (optional)")}</label>
            <input type="text" class="ch-nick-input" id="ch-nick-in" maxlength="20" value="${esc(savedNick)}" placeholder="${esc(t("棋友", "Guest"))}">
          </div>`;

      root.innerHTML = `<div class="gm-gate">
        ${identityHtml}
        <div class="gm-entry-grid">
          <div class="gm-entry-box">
            <h3>${t("创建新房间", "Create a room")}</h3>
            <p>${t("免登录直接开局，生成 6 位房间号发给好友（创建者执白先手，再来一局自动换先手）。", "No sign-in needed. Create a 6-char room code and share it with a friend.")}</p>
            <button type="button" class="btn btn-primary btn-sm" id="ch-create-btn" ${busy ? "disabled" : ""}>${t("创建房间", "Create room")}</button>
          </div>
          <div class="gm-entry-box">
            <h3>${t("加入房间", "Join a room")}</h3>
            <p>${t("输入朋友发来的房间号。房间已有两人时自动进入观战模式。", "Enter a friend's room code. If two players are already seated, you'll spectate.")}</p>
            <form id="ch-join-form" class="gm-join-row" autocomplete="off">
              <input type="text" class="gm-code-input" id="ch-code-in" maxlength="10" value="${esc(roomCode)}" placeholder="Q4K8N2" aria-label="${esc(t("房间号", "Room code"))}">
              <button type="submit" class="btn btn-secondary btn-sm" ${busy ? "disabled" : ""}>${t("加入", "Join")}</button>
            </form>
          </div>
        </div>
        ${errorMsg ? `<div class="gm-error">${esc(errorMsg)}</div>` : ""}
      </div>`;

      $("ch-create-btn").addEventListener("click", createRoom);
      $("ch-join-form").addEventListener("submit", (e) => {
        e.preventDefault();
        joinRoom($("ch-code-in").value);
      });
      return;
    }

    const wActive = room.status === "playing" && room.turn === "w";
    const bActive = room.status === "playing" && room.turn === "b";
    const wTag = room.role === "w" ? ` · ${t("你", "You")}` : "";
    const bTag = room.role === "b" ? ` · ${t("你", "You")}` : "";

    root.innerHTML = `<div class="gm-layout">
      <div class="gm-stage">${renderBoardHTML()}</div>
      <aside class="gm-side">
        ${statusBannerHTML()}
        ${promptsHTML()}
        ${errorMsg ? `<div class="gm-error" style="margin-top:0">${esc(errorMsg)}</div>` : ""}

        <div class="gm-card">
          <div class="gm-players">
            <div class="gm-player ${wActive ? "is-active" : ""}">
              <div class="gm-player-left">
                <span class="gm-stone-dot white" aria-hidden="true"></span>
                <div style="min-width:0">
                  <div class="gm-player-name">${esc(room.white_name || t("白方", "White"))}</div>
                  <div class="gm-player-meta">${t("白棋先手", "White · First")}${wTag}</div>
                </div>
              </div>
              <span class="gm-wins">${room.white_wins} ${t("胜", "W")}</span>
            </div>
            <div class="gm-player ${bActive ? "is-active" : ""}">
              <div class="gm-player-left">
                <span class="gm-stone-dot black" aria-hidden="true"></span>
                <div style="min-width:0">
                  <div class="gm-player-name">${room.black_joined ? esc(room.black_name || t("黑方", "Black")) : t("等待加入…", "Waiting…")}</div>
                  <div class="gm-player-meta">${t("黑棋后手", "Black · Second")}${bTag}</div>
                </div>
              </div>
              <span class="gm-wins">${room.black_wins} ${t("胜", "W")}</span>
            </div>
          </div>
          <div class="gm-round-meta">
            <span>${t(`第 ${room.round} 局`, `Round ${room.round}`)}</span>
            <span>${t(`共 ${room.moves.length} 半回合`, `${room.moves.length} plies`)}</span>
          </div>
        </div>

        <div class="gm-card">
          <div class="gm-room-head">
            <span class="gm-room-label">${t("房间号", "Room code")}</span>
            <span class="gm-room-code">${esc(room.code)}</span>
          </div>
          <div class="gm-share-btns">
            <button type="button" class="btn btn-secondary btn-xs" id="ch-copy-code">${t("复制房间号", "Copy code")}</button>
            <button type="button" class="btn btn-secondary btn-xs" id="ch-copy-link">${t("复制邀请链接", "Copy link")}</button>
            <button type="button" class="btn btn-ghost btn-xs" id="ch-toggle-qr">${showQR ? t("收起二维码", "Hide QR") : t("二维码", "QR code")}</button>
          </div>
          ${showQR ? `<div class="gm-qr-box">
            ${qrSVG(inviteUrl())}
            <div class="gm-qr-cap">${t("微信或相机扫码直接进入房间", "Scan to join this room")}</div>
          </div>` : ""}
        </div>

        <div class="gm-card">
          ${controlsHTML()}
          <div class="gm-toggles">
            <button type="button" class="btn btn-ghost btn-xs" id="ch-flip-btn">${t("翻转棋盘", "Flip board")}</button>
            <label><input type="checkbox" id="ch-opt-sound" ${soundOn ? "checked" : ""}><span>${t("音效", "Sound")}</span></label>
          </div>
          <div class="gm-footer-row" style="margin-top:10px">
            <span><span class="gm-conn-dot ${realtimeLive ? "live" : ""}"></span><span class="gm-conn-text">${realtimeLive ? t("实时已连接", "Live") : t("同步中", "Syncing")}</span></span>
            ${room.role === "spectator" ? `<button type="button" class="btn btn-ghost btn-xs" id="ch-leave-btn">${t("退出观战", "Leave")}</button>` : ""}
          </div>
        </div>

        ${movesLogHTML()}
        ${chatCardHTML()}
      </aside>
    </div>`;

    bindRoomEvents();
    const listEl = $("ch-chat-list");
    if (listEl) listEl.scrollTop = listEl.scrollHeight;
    const mvEl = $("ch-moves-list");
    if (mvEl) mvEl.scrollTop = mvEl.scrollHeight;
    if (keepChatFocus) {
      const nextChatEl = $("ch-chat-in");
      if (nextChatEl) {
        nextChatEl.focus();
        if (selStart !== null && selEnd !== null) {
          try { nextChatEl.setSelectionRange(selStart, selEnd); } catch (_) {}
        }
      }
    }
  }

  function handleSquareClick(sq) {
    if (!room || room.status !== "playing" || room.role !== room.turn || busy) return;
    const st = parseFen(room.fen);
    const fc = FILES.indexOf(sq[0]);
    const fr = 8 - parseInt(sq[1], 10);
    const piece = st.board[fr][fc];

    if (selectedSq) {
      if (selectedSq === sq) {
        selectedSq = "";
        render();
        return;
      }
      const legal = legalMovesFrom(st, selectedSq);
      const hit = legal.find((m) => m.to === sq);
      if (hit) {
        if (hit.isPromo) {
          pendingPromo = { from: selectedSq, to: sq };
          render();
        } else {
          submitMove(selectedSq, sq, "");
        }
        return;
      }
    }

    if (piece && pColor(piece) === room.role) {
      selectedSq = sq;
      render();
    } else if (selectedSq) {
      selectedSq = "";
      render();
    }
  }

  function bindRoomEvents() {
    const board = $("ch-board");
    if (board) {
      board.addEventListener("click", (e) => {
        const sqBtn = e.target.closest("[data-sq]");
        if (!sqBtn) return;
        handleSquareClick(sqBtn.dataset.sq);
      });
    }
    const promoMask = $("ch-promo-mask");
    if (promoMask) {
      promoMask.addEventListener("click", (e) => {
        const pBtn = e.target.closest("[data-promo]");
        if (pBtn && pendingPromo) {
          submitMove(pendingPromo.from, pendingPromo.to, pBtn.dataset.promo);
        } else if (e.target === promoMask) {
          pendingPromo = null;
          render();
        }
      });
    }

    const bind = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", fn); };
    bind("ch-copy-code", () => copyText(room.code, t("已复制房间号", "Room code copied")));
    bind("ch-copy-link", () => copyText(inviteUrl(), t("已复制邀请链接", "Invite link copied")));
    bind("ch-toggle-qr", () => { showQR = !showQR; render(); });
    bind("ch-flip-btn", () => { flipped = !flipped; flippedManual = true; render(); });
    bind("ch-undo-req", () => sendUndo("request"));
    bind("ch-undo-cancel", () => sendUndo("cancel"));
    bind("ch-undo-accept", () => sendUndo("accept"));
    bind("ch-undo-reject", () => sendUndo("reject"));
    bind("ch-draw-req", () => sendDraw("offer"));
    bind("ch-draw-cancel", () => sendDraw("cancel"));
    bind("ch-draw-accept", () => sendDraw("accept"));
    bind("ch-draw-reject", () => sendDraw("reject"));
    bind("ch-resign-btn", () => { confirmResign = !confirmResign; render(); });
    bind("ch-resign-yes", sendResign);
    bind("ch-resign-no", () => { confirmResign = false; render(); });
    bind("ch-rematch-btn", sendRematch);
    bind("ch-leave-btn", leaveRoom);

    const snd = $("ch-opt-sound");
    if (snd) snd.addEventListener("change", () => { soundOn = snd.checked; });

    const chatForm = $("ch-chat-form");
    const chatIn = $("ch-chat-in");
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
    if (!$("ch-root")) return;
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
    window.OpenPH.registerPage("chess", init);
  }
  if (document.readyState !== "loading") {
    init();
  }
})();
