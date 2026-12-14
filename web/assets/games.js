/* ==========================================================================
   OpenPH — Break Room (games.html)
   Hub + 4 instant solo games: 2048 · Minesweeper · Schulte Grid · Reaction
   Online multiplayer games (Gomoku, Connect Four) live on their own pages.
   ========================================================================== */

(function () {
  "use strict";

  const t = (zh, en) => (window.OpenPH ? window.OpenPH.t(zh, en) : zh);
  const esc = (v) => (window.OpenPH ? window.OpenPH.esc(v) : String(v || ""));
  const api = () => window.OpenPHApi;
  const $ = (id) => document.getElementById(id);

  let currentGame = ""; // "" | "2048" | "minesweeper" | "schulte" | "reaction" | "gomoku-stats"
  let activeCleanup = null;
  let activeDraw = null;

  /* ---------- Local best score helpers ---------- */
  function readBest(key) {
    try { return localStorage.getItem(key) || ""; } catch { return ""; }
  }
  function writeBest(key, val) {
    try { localStorage.setItem(key, String(val)); } catch {}
  }

  function readGameParam() {
    const g = (new URLSearchParams(location.search).get("game") || "").toLowerCase();
    return ["2048", "minesweeper", "schulte", "reaction", "gomoku-stats"].includes(g) ? g : "";
  }

  function openGame(name, push = true) {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    currentGame = name || "";
    const u = new URL(location.href);
    if (currentGame) u.searchParams.set("game", currentGame);
    else u.searchParams.delete("game");
    if (push) history.pushState(null, "", u.pathname + u.search);
    render();
  }

  /* ---------- Hub View ---------- */
  function renderHub() {
    const root = $("br-root");
    if (!root) return;

    const best2048 = readBest("openph_g_2048_best");
    const bestMine = readBest("openph_g_mine_best_easy");
    const bestSchulte = readBest("openph_g_schulte_best_5");
    const bestReact = readBest("openph_g_react_best");

    root.innerHTML = `
      <section class="br-group">
        <div class="br-group-head">
          <span class="br-group-title">${t("好友联机 · 凭房间号直连", "Multiplayer · Room code")}</span>
          <span class="br-group-note">${t("不设大厅 · 需登录 OpenPH 账号", "No lobby · OpenPH account required")}</span>
        </div>
        <div class="br-grid">
          <a class="br-card" href="gomoku.html">
            <span class="br-icon tone-green" aria-hidden="true">五</span>
            <div class="br-card-body">
              <div class="br-card-top">
                <span class="br-card-name">${t("五子棋", "Gomoku")}</span>
                <span class="br-card-badge live">${t("在线对战", "Online 2P")}</span>
              </div>
              <p class="br-card-desc">${t("15×15 棋盘，房间号或扫码邀请好友。支持悔棋、认输、换先手再来一局和观战。", "15×15 board with room code & QR invite, undo requests, rematch side-swap, and spectating.")}</p>
            </div>
          </a>
          <a class="br-card" href="connect4.html">
            <span class="br-icon tone-signal" aria-hidden="true">四</span>
            <div class="br-card-body">
              <div class="br-card-top">
                <span class="br-card-name">${t("四子棋", "Connect Four")}</span>
                <span class="br-card-badge live">${t("在线对战", "Online 2P")}</span>
              </div>
              <p class="br-card-desc">${t("7×6 竖版重力棋盘，红黄棋子下落连成四子即胜。同样支持房间号、悔棋、再来一局和观战。", "7×6 vertical drop board. First to connect four wins — with room codes, undo, rematch & spectating.")}</p>
            </div>
          </a>
          <button type="button" class="br-card" data-open-game="gomoku-stats">
            <span class="br-icon tone-indigo" aria-hidden="true">%</span>
            <div class="br-card-body">
              <div class="br-card-top">
                <span class="br-card-name">${t("五子棋战绩统计", "Gomoku Stats")}</span>
                <span class="br-card-badge">${t("仅自己可见", "Private")}</span>
              </div>
              <p class="br-card-desc">${t("查看你的五子棋总胜率、执黑先手 / 执白后手胜率、连胜纪录、手数分布、开局倾向、交手对手和历史对局。", "Your private Gomoku dashboard: overall, first/second-move win rates, streaks, pace, openings, opponents & history.")}</p>
            </div>
          </button>
        </div>
      </section>

      <section class="br-group">
        <div class="br-group-head">
          <span class="br-group-title">${t("单人小游戏 · 点开就能玩", "Solo classics · Instant play")}</span>
          <span class="br-group-note">${t("免登录 · 纪录只保存在本机", "No sign-in · Best scores saved locally")}</span>
        </div>
        <div class="br-grid">
          <button type="button" class="br-card" data-open-game="2048">
            <span class="br-icon tone-signal" aria-hidden="true">2048</span>
            <div class="br-card-body">
              <div class="br-card-top">
                <span class="br-card-name">2048</span>
                <span class="br-card-badge">${t("益智", "Puzzle")}</span>
              </div>
              <p class="br-card-desc">${t("合并相同数字拼出 2048。支持方向键、WASD 和手机滑动，可撤回一步。", "Slide and merge tiles to reach 2048. Supports arrow keys, WASD, touch swipe & undo.")}</p>
              ${best2048 ? `<div class="br-card-best">${t("最高分", "Best")}: ${esc(best2048)}</div>` : ""}
            </div>
          </button>

          <button type="button" class="br-card" data-open-game="minesweeper">
            <span class="br-icon tone-slate" aria-hidden="true">⚑</span>
            <div class="br-card-body">
              <div class="br-card-top">
                <span class="br-card-name">${t("扫雷", "Minesweeper")}</span>
                <span class="br-card-badge">${t("经典", "Classic")}</span>
              </div>
              <p class="br-card-desc">${t("9×9 / 12×12 / 16×16 三档难度，第一下保证安全。支持插旗和快速展开。", "Three board sizes, safe first click, flag mode for mobile, and chord reveal.")}</p>
              ${bestMine ? `<div class="br-card-best">${t("初级最快", "Easy best")}: ${esc(bestMine)}s</div>` : ""}
            </div>
          </button>

          <button type="button" class="br-card" data-open-game="schulte">
            <span class="br-icon tone-indigo" aria-hidden="true">1–25</span>
            <div class="br-card-body">
              <div class="br-card-top">
                <span class="br-card-name">${t("舒尔特方格", "Schulte Grid")}</span>
                <span class="br-card-badge">${t("专注力", "Focus")}</span>
              </div>
              <p class="br-card-desc">${t("按顺序最快点完 1 到 25（或 1 到 16），练眼力与专注力的 30 秒课间热身。", "Tap 1 through 25 (or 16) in order as fast as you can. Great 30-second focus warm-up.")}</p>
              ${bestSchulte ? `<div class="br-card-best">5×5 ${t("最快", "Best")}: ${esc(bestSchulte)}s</div>` : ""}
            </div>
          </button>

          <button type="button" class="br-card" data-open-game="reaction">
            <span class="br-icon tone-green" aria-hidden="true">ms</span>
            <div class="br-card-body">
              <div class="br-card-top">
                <span class="br-card-name">${t("反应力测试", "Reaction Test")}</span>
                <span class="br-card-badge">${t("手速", "Reflex")}</span>
              </div>
              <p class="br-card-desc">${t("等屏幕变绿的瞬间点击，5 轮测平均反应毫秒数，和同桌比比谁更快。", "Tap the instant the pad turns green. 5-round average reaction time in milliseconds.")}</p>
              ${bestReact ? `<div class="br-card-best">${t("最佳平均", "Best avg")}: ${esc(bestReact)} ms</div>` : ""}
            </div>
          </button>
        </div>
      </section>
    `;

    root.querySelectorAll("[data-open-game]").forEach((btn) => {
      btn.addEventListener("click", () => openGame(btn.dataset.openGame, true));
    });
  }

  /* ========================================================================
     GAME 1: 2048 (persistent-ID tiles with smooth GPU slide, merge pop & appear)
     ======================================================================== */
  function mount2048() {
    const root = $("br-root");
    let grid = [];        // 4×4 matrix of tile objects or null
    let tileEls = new Map(); // tile.id -> DOM element
    let ghostTimers = [];
    let nextId = 1;
    let score = 0;
    let best = parseInt(readBest("openph_g_2048_best") || "0", 10) || 0;
    let prevState = null;
    let won = false;
    let keepGoing = false;
    let over = false;
    let shellBuilt = false;

    function emptyGrid() {
      return Array.from({ length: 4 }, () => [null, null, null, null]);
    }
    function snapshotGrid(g) {
      return g.map((row) => row.map((tObj) => (tObj ? tObj.value : 0)));
    }
    function valClass(v) {
      return v <= 2048 ? `v${v}` : "vhi";
    }

    function clearGhosts() {
      ghostTimers.forEach((id) => clearTimeout(id));
      ghostTimers = [];
      const layer = $("g2048-tiles");
      if (layer) {
        layer.querySelectorAll(".is-ghost").forEach((el) => el.remove());
      }
    }

    function createTileEl(tile, extraCls) {
      const el = document.createElement("div");
      el.className = "g2048-tile" + (extraCls ? ` ${extraCls}` : "");
      el.style.setProperty("--r", tile.row);
      el.style.setProperty("--c", tile.col);
      const inner = document.createElement("div");
      inner.className = `g2048-tile-inner ${valClass(tile.value)}`;
      inner.textContent = String(tile.value);
      el.appendChild(inner);
      return el;
    }

    function spawn() {
      const empties = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) if (!grid[r][c]) empties.push([r, c]);
      }
      if (!empties.length) return null;
      const [r, c] = empties[Math.floor(Math.random() * empties.length)];
      const tile = { id: nextId++, value: Math.random() < 0.9 ? 2 : 4, row: r, col: c, isNew: true };
      grid[r][c] = tile;
      return tile;
    }

    function canMove() {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const cur = grid[r][c];
          if (!cur) return true;
          if (c < 3 && grid[r][c + 1] && grid[r][c + 1].value === cur.value) return true;
          if (r < 3 && grid[r + 1][c] && grid[r + 1][c].value === cur.value) return true;
        }
      }
      return false;
    }

    function slideLine(tiles) {
      const list = tiles.filter(Boolean);
      const out = [];
      let gained = 0;
      for (let i = 0; i < list.length; i++) {
        if (i + 1 < list.length && list[i].value === list[i + 1].value) {
          const a = list[i];
          const b = list[i + 1];
          const val = a.value * 2;
          out.push({ id: nextId++, value: val, row: 0, col: 0, mergedFrom: [a, b] });
          gained += val;
          if (val === 2048 && !won) won = true;
          i++;
        } else {
          out.push(list[i]);
        }
      }
      while (out.length < 4) out.push(null);
      return { line: out, gained };
    }

    function showScoreDelta(gained) {
      if (!gained) return;
      const box = $("g2048-score-box");
      if (!box) return;
      const pop = document.createElement("span");
      pop.className = "g2048-delta";
      pop.textContent = `+${gained}`;
      box.appendChild(pop);
      setTimeout(() => pop.remove(), 620);
    }

    function syncBoardDOM(animate) {
      const layer = $("g2048-tiles");
      if (!layer) return;
      clearGhosts();

      const nextMap = new Map();
      const ghostsToSlide = [];
      const freshTiles = [];

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const tile = grid[r][c];
          if (!tile) continue;

          if (tile.mergedFrom && animate) {
            // Slide both source tiles into (r, c) underneath the popping merged tile
            tile.mergedFrom.forEach((src) => {
              const srcEl = tileEls.get(src.id);
              if (srcEl) {
                srcEl.classList.remove("is-new", "is-merged");
                srcEl.classList.add("is-ghost");
                ghostsToSlide.push({ el: srcEl, r, c });
                tileEls.delete(src.id);
              }
            });
            const mergedEl = createTileEl(tile, "is-merged");
            layer.appendChild(mergedEl);
            nextMap.set(tile.id, mergedEl);
            tile.mergedFrom = null;
          } else {
            let el = tileEls.get(tile.id);
            if (el) {
              el.classList.remove("is-new", "is-merged", "is-ghost");
              el.style.setProperty("--r", r);
              el.style.setProperty("--c", c);
              nextMap.set(tile.id, el);
              tileEls.delete(tile.id);
            } else {
              el = createTileEl(tile, tile.isNew && animate ? "is-new" : "");
              freshTiles.push(el);
              nextMap.set(tile.id, el);
            }
            tile.isNew = false;
            tile.mergedFrom = null;
          }
        }
      }

      // Remove any orphaned elements
      tileEls.forEach((el) => el.remove());
      tileEls = nextMap;

      // Append fresh tiles and kick off ghost slides on the next frame
      freshTiles.forEach((el) => layer.appendChild(el));
      if (ghostsToSlide.length) {
        // Trigger transition from current position to merge target
        ghostsToSlide.forEach(({ el, r, c }) => {
          el.style.setProperty("--r", r);
          el.style.setProperty("--c", c);
        });
        const tid = setTimeout(() => {
          ghostsToSlide.forEach(({ el }) => el.remove());
        }, 150);
        ghostTimers.push(tid);
      }
    }

    function updateChrome() {
      const sEl = $("g2048-score");
      const bEl = $("g2048-best");
      const uBtn = $("g2048-undo");
      const ovSlot = $("g2048-ov-slot");
      if (sEl) sEl.textContent = String(score);
      if (bEl) bEl.textContent = String(best);
      if (uBtn) uBtn.disabled = !prevState;
      if (ovSlot) {
        if (over) {
          ovSlot.innerHTML = `<div class="g2048-overlay">
            <h3>${t("没有可移动的步了", "Game over")}</h3>
            <button type="button" class="btn btn-primary btn-sm" id="g2048-retry">${t("再来一局", "Play again")}</button>
          </div>`;
          $("g2048-retry").addEventListener("click", reset);
        } else if (won && !keepGoing) {
          ovSlot.innerHTML = `<div class="g2048-overlay">
            <h3>${t("拼出 2048 了！", "You reached 2048!")}</h3>
            <div style="display:flex;gap:8px">
              <button type="button" class="btn btn-primary btn-sm" id="g2048-cont">${t("继续挑战", "Keep going")}</button>
              <button type="button" class="btn btn-secondary btn-sm" id="g2048-retry">${t("重新开始", "New game")}</button>
            </div>
          </div>`;
          $("g2048-retry").addEventListener("click", reset);
          $("g2048-cont").addEventListener("click", () => { keepGoing = true; updateChrome(); });
        } else {
          ovSlot.innerHTML = "";
        }
      }
    }

    function updateLabels() {
      const back = $("br-back");
      if (back) back.textContent = `← ${t("课间小憩", "Break Room")}`;
      const sl = $("g2048-score-lbl");
      if (sl) sl.textContent = t("分数", "Score");
      const bl = $("g2048-best-lbl");
      if (bl) bl.textContent = t("最高", "Best");
      const ub = $("g2048-undo");
      if (ub) ub.textContent = t("撤回一步", "Undo");
      const nb = $("g2048-new");
      if (nb) nb.textContent = t("重开", "Restart");
      const hi = $("g2048-hint");
      if (hi) hi.textContent = t("方向键 / WASD 或在棋盘上滑动操作", "Use arrow keys, WASD, or swipe on the board");
      updateChrome();
    }

    function buildShell() {
      const slots = Array.from({ length: 16 }, () => '<div class="g2048-slot"></div>').join("");
      root.innerHTML = `
        <div class="br-play-bar">
          <div class="br-play-left">
            <button type="button" class="btn btn-ghost btn-sm" id="br-back">← ${t("课间小憩", "Break Room")}</button>
            <h2 class="br-play-title">2048</h2>
          </div>
          <div class="br-stats">
            <div class="br-stat g2048-stat-score" id="g2048-score-box"><small id="g2048-score-lbl">${t("分数", "Score")}</small><strong id="g2048-score">0</strong></div>
            <div class="br-stat"><small id="g2048-best-lbl">${t("最高", "Best")}</small><strong id="g2048-best">${best}</strong></div>
          </div>
        </div>
        <div class="br-stage-card">
          <div class="g2048-wrap" id="g2048-board">
            <div class="g2048-board-inner">
              <div class="g2048-grid" aria-hidden="true">${slots}</div>
              <div class="g2048-tiles" id="g2048-tiles"></div>
            </div>
            <div id="g2048-ov-slot"></div>
          </div>
          <div class="br-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="g2048-undo" disabled>${t("撤回一步", "Undo")}</button>
            <button type="button" class="btn btn-ghost btn-sm" id="g2048-new">${t("重开", "Restart")}</button>
          </div>
          <p class="br-hint" id="g2048-hint">${t("方向键 / WASD 或在棋盘上滑动操作", "Use arrow keys, WASD, or swipe on the board")}</p>
        </div>
      `;

      $("br-back").addEventListener("click", () => openGame("", true));
      $("g2048-undo").addEventListener("click", undo);
      $("g2048-new").addEventListener("click", reset);

      const boardEl = $("g2048-board");
      let sx = 0, sy = 0;
      boardEl.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1) return;
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }, { passive: true });
      boardEl.addEventListener("touchend", (e) => {
        if (!e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
        else move(dy > 0 ? "down" : "up");
      }, { passive: true });

      shellBuilt = true;
    }

    function move(dir) {
      if (over || (won && !keepGoing)) return;
      const beforeVals = snapshotGrid(grid);
      const beforeScore = score;
      let moved = false;
      let totalGained = 0;

      if (dir === "left" || dir === "right") {
        for (let r = 0; r < 4; r++) {
          const src = dir === "right" ? grid[r].slice().reverse() : grid[r].slice();
          const { line, gained } = slideLine(src);
          const next = dir === "right" ? line.reverse() : line;
          for (let c = 0; c < 4; c++) {
            const tile = next[c];
            if (tile) {
              if (tile.mergedFrom || tile.row !== r || tile.col !== c) moved = true;
              tile.row = r;
              tile.col = c;
            }
          }
          grid[r] = next;
          totalGained += gained;
        }
      } else {
        for (let c = 0; c < 4; c++) {
          const col = [grid[0][c], grid[1][c], grid[2][c], grid[3][c]];
          const src = dir === "down" ? col.reverse() : col;
          const { line, gained } = slideLine(src);
          const next = dir === "down" ? line.reverse() : line;
          for (let r = 0; r < 4; r++) {
            const tile = next[r];
            if (tile) {
              if (tile.mergedFrom || tile.row !== r || tile.col !== c) moved = true;
              tile.row = r;
              tile.col = c;
            }
            grid[r][c] = tile;
          }
          totalGained += gained;
        }
      }

      if (!moved) return;
      prevState = { vals: beforeVals, score: beforeScore };
      score += totalGained;
      if (score > best) {
        best = score;
        writeBest("openph_g_2048_best", best);
      }
      spawn();
      if (!canMove()) over = true;
      syncBoardDOM(true);
      updateChrome();
      showScoreDelta(totalGained);
    }

    function reset() {
      if (!shellBuilt) buildShell();
      clearGhosts();
      tileEls.forEach((el) => el.remove());
      tileEls.clear();
      grid = emptyGrid();
      score = 0;
      prevState = null;
      won = false;
      keepGoing = false;
      over = false;
      spawn();
      spawn();
      syncBoardDOM(true);
      updateChrome();
    }

    function undo() {
      if (!prevState) return;
      clearGhosts();
      tileEls.forEach((el) => el.remove());
      tileEls.clear();
      grid = emptyGrid();
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const v = prevState.vals[r][c];
          if (v > 0) grid[r][c] = { id: nextId++, value: v, row: r, col: c, isNew: false };
        }
      }
      score = prevState.score;
      prevState = null;
      over = false;
      syncBoardDOM(false);
      updateChrome();
    }

    const onKey = (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const map = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down", A: "left", D: "right", W: "up", S: "down" };
      const dir = map[e.key];
      if (!dir) return;
      e.preventDefault();
      move(dir);
    };
    window.addEventListener("keydown", onKey);
    activeCleanup = () => {
      clearGhosts();
      window.removeEventListener("keydown", onKey);
    };
    activeDraw = updateLabels;
    reset();
  }

  /* ========================================================================
     GAME 2: MINESWEEPER
     ======================================================================== */
  function mountMinesweeper() {
    const root = $("br-root");
    const LEVELS = {
      easy: { size: 9, mines: 10, zh: "初级 9×9", en: "Easy 9×9", cell: 34, font: 15 },
      med: { size: 12, mines: 22, zh: "中级 12×12", en: "Medium 12×12", cell: 30, font: 14 },
      hard: { size: 16, mines: 40, zh: "高级 16×16", en: "Hard 16×16", cell: 26, font: 13 }
    };

    let levelKey = "easy";
    let cells = [];
    let started = false;
    let status = "ready"; // ready | playing | won | lost
    let flagMode = false;
    let elapsed = 0;
    let timer = null;
    let boomIdx = -1;

    function stopTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function neighbors(idx, size) {
      const r = Math.floor(idx / size);
      const c = idx % size;
      const out = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size) out.push(nr * size + nc);
        }
      }
      return out;
    }

    function placeMines(safeIdx) {
      const { size, mines } = LEVELS[levelKey];
      const safeSet = new Set([safeIdx].concat(neighbors(safeIdx, size)));
      const pool = [];
      for (let i = 0; i < size * size; i++) if (!safeSet.has(i)) pool.push(i);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      for (let i = 0; i < mines; i++) cells[pool[i]].mine = true;
      for (let i = 0; i < size * size; i++) {
        if (!cells[i].mine) {
          cells[i].adj = neighbors(i, size).filter((n) => cells[n].mine).length;
        }
      }
    }

    function reveal(idx) {
      const { size, mines } = LEVELS[levelKey];
      if (status === "won" || status === "lost") return;
      const cell = cells[idx];
      if (cell.flag) return;

      if (!started) {
        started = true;
        status = "playing";
        placeMines(idx);
        timer = setInterval(() => {
          elapsed += 1;
          const el = $("mine-time");
          if (el) el.textContent = `${elapsed}s`;
        }, 1000);
      }

      if (cell.open) {
        // Chord reveal if surrounding flags match adj number
        if (cell.adj > 0) {
          const ns = neighbors(idx, size);
          const flags = ns.filter((n) => cells[n].flag).length;
          if (flags === cell.adj) {
            ns.forEach((n) => { if (!cells[n].open && !cells[n].flag) reveal(n); });
          }
        }
        return;
      }

      if (cell.mine) {
        cell.open = true;
        boomIdx = idx;
        status = "lost";
        stopTimer();
        cells.forEach((c) => { if (c.mine) c.open = true; });
        draw();
        return;
      }

      // BFS flood-fill for 0s
      const queue = [idx];
      while (queue.length) {
        const cur = queue.shift();
        const cc = cells[cur];
        if (cc.open || cc.flag) continue;
        cc.open = true;
        if (cc.adj === 0) {
          neighbors(cur, size).forEach((n) => {
            if (!cells[n].open && !cells[n].flag && !cells[n].mine) queue.push(n);
          });
        }
      }

      const openCount = cells.filter((c) => c.open && !c.mine).length;
      if (openCount === size * size - mines) {
        status = "won";
        stopTimer();
        cells.forEach((c) => { if (c.mine) c.flag = true; });
        const bestKey = `openph_g_mine_best_${levelKey}`;
        const prevBest = parseInt(readBest(bestKey) || "0", 10);
        if (!prevBest || elapsed < prevBest) writeBest(bestKey, elapsed);
      }
      draw();
    }

    function toggleFlag(idx) {
      if (status === "won" || status === "lost") return;
      const cell = cells[idx];
      if (cell.open) return;
      cell.flag = !cell.flag;
      draw();
    }

    function reset(newLevel) {
      if (newLevel) levelKey = newLevel;
      stopTimer();
      const { size } = LEVELS[levelKey];
      cells = Array.from({ length: size * size }, () => ({ mine: false, open: false, flag: false, adj: 0 }));
      started = false;
      status = "ready";
      elapsed = 0;
      boomIdx = -1;
      draw();
    }

    function draw() {
      const cfg = LEVELS[levelKey];
      const flagged = cells.filter((c) => c.flag).length;
      const left = cfg.mines - flagged;
      const best = readBest(`openph_g_mine_best_${levelKey}`);

      const gridHtml = cells.map((c, i) => {
        let cls = "mine-cell";
        let label = "";
        if (c.open) {
          cls += " is-open";
          if (c.mine) {
            cls += i === boomIdx ? " is-boom" : " is-mine";
            label = "✹";
          } else if (c.adj > 0) {
            cls += ` n${c.adj}`;
            label = String(c.adj);
          }
        } else if (c.flag) {
          cls += " is-flag";
          label = "⚑";
        }
        return `<button type="button" class="${cls}" data-idx="${i}" aria-label="${i}">${label}</button>`;
      }).join("");

      root.innerHTML = `
        <div class="br-play-bar">
          <div class="br-play-left">
            <button type="button" class="btn btn-ghost btn-sm" id="br-back">← ${t("课间小憩", "Break Room")}</button>
            <h2 class="br-play-title">${t("扫雷", "Minesweeper")}</h2>
          </div>
          <div class="br-stats">
            <div class="br-stat"><small>${t("剩余雷", "Mines")}</small><strong>${left}</strong></div>
            <div class="br-stat"><small>${t("用时", "Time")}</small><strong id="mine-time">${elapsed}s</strong></div>
            ${best ? `<div class="br-stat"><small>${t("最快", "Best")}</small><strong>${esc(best)}s</strong></div>` : ""}
          </div>
        </div>
        <div class="br-stage-card wide">
          <div class="mine-toolbar">
            <div class="segmented seg-sm" role="tablist">
              ${Object.keys(LEVELS).map((k) => `<button type="button" class="${k === levelKey ? "active" : ""}" data-lv="${k}">${t(LEVELS[k].zh, LEVELS[k].en)}</button>`).join("")}
            </div>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn ${flagMode ? "btn-primary" : "btn-secondary"} btn-xs" id="mine-mode">${flagMode ? t("当前：插旗 ⚑", "Mode: Flag ⚑") : t("当前：翻开", "Mode: Reveal")}</button>
              <button type="button" class="btn btn-ghost btn-xs" id="mine-reset">${t("重开", "Restart")}</button>
            </div>
          </div>
          <div class="mine-board-scroll">
            <div class="mine-grid" id="mine-grid" style="grid-template-columns:repeat(${cfg.size}, ${cfg.cell}px);--mc-size:${cfg.cell}px;--mc-font:${cfg.font}px">
              ${gridHtml}
            </div>
          </div>
          ${status === "won" ? `<div class="mine-status">${t(`排雷成功！用时 ${elapsed} 秒`, `Cleared in ${elapsed}s!`)}</div>` : ""}
          ${status === "lost" ? `<div class="mine-status is-lost">${t("踩雷了，点「重开」再来一局", "Boom! Hit Restart to try again.")}</div>` : ""}
          <p class="br-hint">${t("左键翻开，右键插旗（手机可切换插旗模式）；点击已翻开的数字可自动展开周围安全格", "Left click to reveal, right click to flag (or toggle Flag mode). Click a satisfied number to chord-reveal.")}</p>
        </div>
      `;

      $("br-back").addEventListener("click", () => openGame("", true));
      $("mine-reset").addEventListener("click", () => reset());
      $("mine-mode").addEventListener("click", () => { flagMode = !flagMode; draw(); });
      root.querySelectorAll("[data-lv]").forEach((b) => b.addEventListener("click", () => reset(b.dataset.lv)));

      const g = $("mine-grid");
      g.addEventListener("click", (e) => {
        const b = e.target.closest("[data-idx]");
        if (!b) return;
        const idx = Number(b.dataset.idx);
        if (flagMode && !cells[idx].open) toggleFlag(idx);
        else reveal(idx);
      });
      g.addEventListener("contextmenu", (e) => {
        const b = e.target.closest("[data-idx]");
        if (!b) return;
        e.preventDefault();
        toggleFlag(Number(b.dataset.idx));
      });
    }

    activeCleanup = stopTimer;
    activeDraw = draw;
    reset("easy");
  }

  /* ========================================================================
     GAME 3: SCHULTE GRID (舒尔特方格)
     ======================================================================== */
  function mountSchulte() {
    const root = $("br-root");
    let size = 5;
    let nums = [];
    let next = 1;
    let startTs = 0;
    let elapsed = 0;
    let raf = null;
    let finished = false;
    let wrongNum = 0;

    function stopClock() {
      if (raf) { cancelAnimationFrame(raf); raf = null; }
    }

    function tick() {
      if (!startTs || finished) return;
      elapsed = (performance.now() - startTs) / 1000;
      const el = $("sc-time");
      if (el) el.textContent = `${elapsed.toFixed(2)}s`;
      raf = requestAnimationFrame(tick);
    }

    function reset(newSize) {
      if (newSize) size = newSize;
      stopClock();
      nums = Array.from({ length: size * size }, (_, i) => i + 1);
      for (let i = nums.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [nums[i], nums[j]] = [nums[j], nums[i]];
      }
      next = 1;
      startTs = 0;
      elapsed = 0;
      finished = false;
      wrongNum = 0;
      draw();
    }

    function tap(val) {
      if (finished) return;
      if (val === next) {
        wrongNum = 0;
        if (next === 1) {
          startTs = performance.now();
          tick();
        }
        if (next === size * size) {
          elapsed = (performance.now() - startTs) / 1000;
          finished = true;
          stopClock();
          const key = `openph_g_schulte_best_${size}`;
          const prev = parseFloat(readBest(key) || "0");
          if (!prev || elapsed < prev) writeBest(key, elapsed.toFixed(2));
        }
        next += 1;
        draw();
      } else if (val > next) {
        wrongNum = val;
        draw();
        setTimeout(() => { if (wrongNum === val) { wrongNum = 0; draw(); } }, 220);
      }
    }

    function draw() {
      const best = readBest(`openph_g_schulte_best_${size}`);
      root.innerHTML = `
        <div class="br-play-bar">
          <div class="br-play-left">
            <button type="button" class="btn btn-ghost btn-sm" id="br-back">← ${t("课间小憩", "Break Room")}</button>
            <h2 class="br-play-title">${t("舒尔特方格", "Schulte Grid")}</h2>
          </div>
          <div class="br-stats">
            <div class="br-stat"><small>${t("下一个", "Next")}</small><strong>${finished ? "✓" : next}</strong></div>
            <div class="br-stat"><small>${t("用时", "Time")}</small><strong id="sc-time">${elapsed.toFixed(2)}s</strong></div>
            ${best ? `<div class="br-stat"><small>${t("最快", "Best")}</small><strong>${esc(best)}s</strong></div>` : ""}
          </div>
        </div>
        <div class="br-stage-card">
          <div class="mine-toolbar">
            <div class="segmented seg-sm" role="tablist">
              <button type="button" class="${size === 4 ? "active" : ""}" data-sc-size="4">4×4 (1–16)</button>
              <button type="button" class="${size === 5 ? "active" : ""}" data-sc-size="5">5×5 (1–25)</button>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" id="sc-reset">${t("重新打乱", "Shuffle")}</button>
          </div>
          <div class="schulte-grid" id="sc-grid" style="grid-template-columns:repeat(${size}, 1fr)">
            ${nums.map((n) => {
              const cls = n < next ? "schulte-cell is-done" : n === wrongNum ? "schulte-cell is-wrong" : "schulte-cell";
              return `<button type="button" class="${cls}" data-num="${n}">${n}</button>`;
            }).join("")}
          </div>
          ${finished ? `<div class="mine-status">${t(`完成！总用时 ${elapsed.toFixed(2)} 秒`, `Finished in ${elapsed.toFixed(2)}s!`)}</div>` : ""}
          <p class="br-hint">${t("点击 1 自动开始计时，按从小到大顺序点完所有数字", "Timer starts when you tap 1. Tap all numbers in ascending order.")}</p>
        </div>
      `;

      $("br-back").addEventListener("click", () => openGame("", true));
      $("sc-reset").addEventListener("click", () => reset());
      root.querySelectorAll("[data-sc-size]").forEach((b) => b.addEventListener("click", () => reset(Number(b.dataset.scSize))));
      $("sc-grid").addEventListener("pointerdown", (e) => {
        const b = e.target.closest("[data-num]");
        if (!b) return;
        e.preventDefault();
        tap(Number(b.dataset.num));
      });
    }

    activeCleanup = stopClock;
    activeDraw = draw;
    reset(5);
  }

  /* ========================================================================
     GAME 4: REACTION TEST (反应力测试)
     ======================================================================== */
  function mountReaction() {
    const root = $("br-root");
    const TOTAL = 5;
    let phase = "idle"; // idle | wait | go | soon | round | done
    let rounds = [];
    let goTs = 0;
    let lastMs = 0;
    let waitTimer = null;

    function clearWait() {
      if (waitTimer) { clearTimeout(waitTimer); waitTimer = null; }
    }

    function startRound() {
      clearWait();
      phase = "wait";
      draw();
      const delay = 1400 + Math.floor(Math.random() * 2600);
      waitTimer = setTimeout(() => {
        phase = "go";
        goTs = performance.now();
        draw();
      }, delay);
    }

    function reset() {
      clearWait();
      rounds = [];
      phase = "idle";
      lastMs = 0;
      draw();
    }

    function trigger() {
      if (phase === "idle" || phase === "soon" || phase === "round") {
        startRound();
        return;
      }
      if (phase === "wait") {
        clearWait();
        phase = "soon";
        draw();
        return;
      }
      if (phase === "go") {
        lastMs = Math.max(1, Math.round(performance.now() - goTs));
        rounds.push(lastMs);
        if (rounds.length >= TOTAL) {
          phase = "done";
          const avg = Math.round(rounds.reduce((a, b) => a + b, 0) / rounds.length);
          const prev = parseInt(readBest("openph_g_react_best") || "0", 10);
          if (!prev || avg < prev) writeBest("openph_g_react_best", avg);
        } else {
          phase = "round";
        }
        draw();
        return;
      }
      if (phase === "done") {
        reset();
        startRound();
      }
    }

    function draw() {
      const best = readBest("openph_g_react_best");
      const avg = rounds.length ? Math.round(rounds.reduce((a, b) => a + b, 0) / rounds.length) : 0;

      let padCls = "react-pad";
      let h = "";
      let p = "";
      if (phase === "idle") {
        h = t("点击开始测试", "Tap to start");
        p = t("共 5 轮，看到方块变绿立刻点击（也可按空格键）", "5 rounds. Tap or press Space the instant it turns green.");
      } else if (phase === "wait") {
        padCls += " is-wait";
        h = t("稳住，等它变绿…", "Wait for green…");
        p = t(`第 ${rounds.length + 1} / ${TOTAL} 轮`, `Round ${rounds.length + 1} / ${TOTAL}`);
      } else if (phase === "go") {
        padCls += " is-go";
        h = t("现在点！", "TAP NOW!");
        p = "";
      } else if (phase === "soon") {
        padCls += " is-soon";
        h = t("太早了！", "Too soon!");
        p = t("还没变绿就点了，点这里重测这一轮", "Tap to retry this round");
      } else if (phase === "round") {
        h = `${lastMs} ms`;
        p = t(`第 ${rounds.length} / ${TOTAL} 轮完成 · 点击进入下一轮`, `Round ${rounds.length}/${TOTAL} · Tap for next`);
      } else if (phase === "done") {
        h = `${t("平均", "Avg")} ${avg} ms`;
        p = t("5 轮完成！点击再来一轮", "All 5 rounds done! Tap to try again.");
      }

      root.innerHTML = `
        <div class="br-play-bar">
          <div class="br-play-left">
            <button type="button" class="btn btn-ghost btn-sm" id="br-back">← ${t("课间小憩", "Break Room")}</button>
            <h2 class="br-play-title">${t("反应力测试", "Reaction Test")}</h2>
          </div>
          <div class="br-stats">
            <div class="br-stat"><small>${t("进度", "Round")}</small><strong>${rounds.length}/${TOTAL}</strong></div>
            ${best ? `<div class="br-stat"><small>${t("最佳平均", "Best avg")}</small><strong>${esc(best)} ms</strong></div>` : ""}
          </div>
        </div>
        <div class="br-stage-card">
          <div class="${padCls}" id="react-pad" role="button" tabindex="0">
            <h3>${h}</h3>
            ${p ? `<p>${p}</p>` : ""}
          </div>
          ${rounds.length ? `<div class="react-rounds">${rounds.map((ms, i) => `<span class="react-chip">#${i + 1} · ${ms} ms</span>`).join("")}</div>` : ""}
          <div class="br-actions">
            <button type="button" class="btn btn-ghost btn-sm" id="react-reset">${t("重置", "Reset")}</button>
          </div>
        </div>
      `;

      $("br-back").addEventListener("click", () => openGame("", true));
      $("react-reset").addEventListener("click", reset);
      $("react-pad").addEventListener("pointerdown", (e) => {
        e.preventDefault();
        trigger();
      });
    }

    const onKey = (e) => {
      if (e.code !== "Space" || e.repeat) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      e.preventDefault();
      trigger();
    };
    window.addEventListener("keydown", onKey);
    activeCleanup = () => {
      clearWait();
      window.removeEventListener("keydown", onKey);
    };
    activeDraw = draw;
    draw();
  }

  /* ========================================================================
     VIEW 5: PRIVATE GOMOKU STATISTICS (仅自己可见)
     ======================================================================== */
  function mountGomokuStats() {
    const root = $("br-root");
    let state = "loading"; // auth | loading | ready | error | rollout
    let stats = null;
    let errText = "";
    let filter = "all"; // all | black | white | win | loss

    function fmtDuration(sec) {
      if (!sec || sec <= 0) return "–";
      if (sec < 60) return `${sec}s`;
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      if (m < 60) return s ? `${m}m ${s}s` : `${m}m`;
      const h = Math.floor(m / 60);
      const rm = m % 60;
      return rm ? `${h}h ${rm}m` : `${h}h`;
    }

    function fmtTime(raw) {
      if (!raw) return "–";
      const ms = Date.parse(String(raw).replace(" ", "T"));
      if (isNaN(ms)) return String(raw).slice(0, 16);
      const d = new Date(ms);
      const p = (n) => String(n).padStart(2, "0");
      return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    }

    function openSignIn() {
      if (window.OpenPH && window.OpenPH.openAuthModal) {
        window.OpenPH.openAuthModal();
        return;
      }
      const btn = document.querySelector("[data-auth-btn]");
      if (btn) btn.click();
    }

    function renderTrendSVG(trend) {
      if (!trend || trend.length < 2) {
        return `<p class="br-hint" style="margin:24px 0">${t("至少完成 2 局后显示累计胜率走势曲线", "Complete at least 2 games to see your win-rate curve")}</p>`;
      }
      const W = 520, H = 156, padL = 34, padR = 12, padT = 14, padB = 22;
      const cw = W - padL - padR;
      const ch = H - padT - padB;
      const pts = trend.map((p, i) => {
        const x = padL + (i / (trend.length - 1)) * cw;
        const y = padT + (1 - p.win_rate / 100) * ch;
        return { x, y, p };
      });
      const linePath = pts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ");
      const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${(padT + ch).toFixed(1)} L${pts[0].x.toFixed(1)},${(padT + ch).toFixed(1)} Z`;
      const y50 = (padT + ch * 0.5).toFixed(1);
      const dots = pts.map((pt) => {
        const fill = pt.p.result === "W" ? "var(--brand)" : pt.p.result === "L" ? "var(--signal)" : "var(--ink-3)";
        return `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="3" fill="${fill}"><title>#${pt.p.idx} · ${pt.p.win_rate}%</title></circle>`;
      }).join("");
      return `<svg class="gs-svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t("胜率走势图", "Win rate trend"))}">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--line-1)" stroke-width="1"/>
        <line x1="${padL}" y1="${y50}" x2="${W - padR}" y2="${y50}" stroke="var(--line-2)" stroke-dasharray="4 4" stroke-width="1"/>
        <line x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}" stroke="var(--line-1)" stroke-width="1"/>
        <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="10" fill="var(--ink-3)" font-family="var(--font-mono)">100%</text>
        <text x="${padL - 6}" y="${Number(y50) + 3.5}" text-anchor="end" font-size="10" fill="var(--ink-3)" font-family="var(--font-mono)">50%</text>
        <text x="${padL - 6}" y="${padT + ch + 3}" text-anchor="end" font-size="10" fill="var(--ink-3)" font-family="var(--font-mono)">0%</text>
        <path d="${areaPath}" fill="var(--brand-soft)"/>
        <path d="${linePath}" fill="none" stroke="var(--brand)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        ${dots}
        <text x="${padL}" y="${H - 4}" font-size="10" fill="var(--ink-3)" font-family="var(--font-mono)">#${trend[0].idx}</text>
        <text x="${W - padR}" y="${H - 4}" text-anchor="end" font-size="10" fill="var(--ink-3)" font-family="var(--font-mono)">#${trend[trend.length - 1].idx}</text>
      </svg>`;
    }

    function headerBar() {
      return `<div class="br-play-bar">
        <div class="br-play-left">
          <button type="button" class="btn btn-ghost btn-sm" id="br-back">← ${t("课间小憩", "Break Room")}</button>
          <h2 class="br-play-title">${t("我的五子棋战绩", "My Gomoku Stats")}</h2>
          <span class="gs-priv-tag">${t("仅自己可见", "Private to you")}</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <a class="btn btn-primary btn-sm" href="gomoku.html">${t("去下五子棋", "Play Gomoku")}</a>
          ${state === "ready" ? `<button type="button" class="btn btn-ghost btn-sm" id="gs-refresh">${t("刷新", "Refresh")}</button>` : ""}
        </div>
      </div>`;
    }

    function draw() {
      if (state === "auth") {
        root.innerHTML = `${headerBar()}
          <div class="gs-empty">
            <h3>${t("登录后查看你的五子棋战绩", "Sign in to view your stats")}</h3>
            <p>${t("战绩数据严格按你的 OpenPH 账号单独统计，别人无法查看。", "Gomoku statistics are private to your OpenPH account and never visible to others.")}</p>
            <button type="button" class="btn btn-primary btn-sm" id="gs-signin">${t("登录 OpenPH", "Sign in")}</button>
          </div>`;
        $("br-back").addEventListener("click", () => openGame("", true));
        $("gs-signin").addEventListener("click", openSignIn);
        return;
      }

      if (state === "loading") {
        root.innerHTML = `${headerBar()}<div class="gs-empty"><p style="margin:0">${t("正在加载你的五子棋战绩…", "Loading your Gomoku stats…")}</p></div>`;
        $("br-back").addEventListener("click", () => openGame("", true));
        return;
      }

      if (state === "rollout" || state === "error") {
        root.innerHTML = `${headerBar()}
          <div class="gs-empty">
            <h3>${state === "rollout" ? t("统计服务正在更新", "Stats service is updating") : t("暂时无法加载战绩", "Couldn't load stats")}</h3>
            <p>${esc(errText)}</p>
            <button type="button" class="btn btn-secondary btn-sm" id="gs-retry">${t("重试", "Retry")}</button>
          </div>`;
        $("br-back").addEventListener("click", () => openGame("", true));
        $("gs-retry").addEventListener("click", load);
        return;
      }

      const ov = stats.overview;
      if (!ov || ov.total === 0) {
        root.innerHTML = `${headerBar()}
          <div class="gs-empty">
            <h3>${t("还没有已完成的五子棋对局", "No completed Gomoku games yet")}</h3>
            <p>${t("下完第一盘（分出胜负、认输或平局）后，这里会自动记录你的先手/后手胜率、连胜纪录、手数分布、开局倾向与对手战绩。", "Finish your first game (win, resign, or draw) and your detailed stats will appear here automatically.")}</p>
            <a class="btn btn-primary btn-sm" href="gomoku.html">${t("现在去开一局", "Start a game")}</a>
          </div>`;
        $("br-back").addEventListener("click", () => openGame("", true));
        if ($("gs-refresh")) $("gs-refresh").addEventListener("click", load);
        return;
      }

      const bk = stats.black;
      const wh = stats.white;
      const rs = stats.reasons;
      const pc = stats.pace;
      const op = stats.openings;
      const cs = ov.current_streak || { type: "none", count: 0 };
      const streakText = cs.type === "win"
        ? t(`当前 ${cs.count} 连胜`, `${cs.count}W streak`)
        : cs.type === "loss"
          ? t(`当前 ${cs.count} 连败`, `${cs.count}L streak`)
          : cs.type === "draw"
            ? t("上一局平局", "Last: draw")
            : "–";

      const sideDelta = bk.total > 0 && wh.total > 0 ? Math.round((bk.win_rate - wh.win_rate) * 10) / 10 : null;
      const deltaMsg = sideDelta === null
        ? t("先手和后手都至少完成 1 局后，将展示你的先后手胜率差。", "Play at least one game as both Black and White to compare side advantage.")
        : sideDelta > 0
          ? t(`你的执黑先手胜率比后手高 +${sideDelta}%`, `Your Black (first-move) win rate is +${sideDelta}% higher than White`)
          : sideDelta < 0
            ? t(`你很擅长防守反击：执白后手胜率反而比先手高 +${Math.abs(sideDelta)}%`, `Strong counter-player: White win rate is +${Math.abs(sideDelta)}% higher than Black`)
            : t("你的先手与后手胜率完全持平！", "Your Black and White win rates are tied!");

      const segPct = (n) => (ov.total > 0 ? ((n / ov.total) * 100).toFixed(2) : "0");
      const bucketNames = {
        blitz: t("闪击 ≤20 手", "Blitz ≤20"),
        mid: t("中盘 21–40", "Mid 21–40"),
        long: t("焦灼 41–70", "Long 41–70"),
        marathon: t("持久 71+", "Deep 71+")
      };

      const maxDaily = Math.max(1, ...(stats.daily || []).map((d) => d.total));
      const dailyBars = (stats.daily || []).map((d) => {
        const h = d.total > 0 ? Math.max(8, Math.round((d.total / maxDaily) * 68)) : 4;
        const winH = d.total > 0 ? Math.round((d.wins / d.total) * h) : 0;
        const lossH = d.total > 0 ? Math.round((d.losses / d.total) * h) : 0;
        const drawH = Math.max(0, h - winH - lossH);
        const tip = `${d.day}: ${d.total} (${d.wins}W ${d.losses}L ${d.draws}D)`;
        return `<div class="gs-day-col" title="${esc(tip)}">
          <div class="gs-day-bar" style="height:${h}px">
            ${winH ? `<div class="gs-day-win" style="height:${winH}px"></div>` : ""}
            ${drawH && d.draws ? `<div class="gs-day-draw" style="height:${drawH}px"></div>` : ""}
            ${lossH ? `<div class="gs-day-loss" style="height:${lossH}px"></div>` : ""}
          </div>
          <span class="gs-day-lbl">${esc(d.day.slice(8))}</span>
        </div>`;
      }).join("");

      const filteredRecent = (stats.recent || []).filter((m) => {
        if (filter === "black") return m.color === "black";
        if (filter === "white") return m.color === "white";
        if (filter === "win") return m.result === "win";
        if (filter === "loss") return m.result === "loss";
        return true;
      });

      const reasonLabel = (r) => r === "five" ? t("五子连珠", "Five") : r === "resign" ? t("认输", "Resign") : t("平局", "Draw");
      const resLabel = (r) => r === "win" ? t("胜", "Win") : r === "loss" ? t("负", "Loss") : t("平", "Draw");

      root.innerHTML = `${headerBar()}
        <div class="gs-wrap">
          <div class="gs-kpi-grid">
            <div class="gs-kpi">
              <div class="gs-kpi-label">${t("总胜率", "Overall win rate")}</div>
              <div class="gs-kpi-val accent">${ov.win_rate}%</div>
              <div class="gs-kpi-sub">${ov.wins}${t("胜", "W")} · ${ov.losses}${t("负", "L")}${ov.draws ? ` · ${ov.draws}${t("平", "D")}` : ""}</div>
            </div>
            <div class="gs-kpi">
              <div class="gs-kpi-label">${t("总对局数", "Total games")}</div>
              <div class="gs-kpi-val">${ov.total}</div>
              <div class="gs-kpi-sub">${t(`累计落子约 ${pc.my_total_stones} 枚`, `~${pc.my_total_stones} stones placed`)}</div>
            </div>
            <div class="gs-kpi">
              <div class="gs-kpi-label">${t("最长连胜", "Best win streak")}</div>
              <div class="gs-kpi-val">${ov.best_win_streak}</div>
              <div class="gs-kpi-sub">${esc(streakText)} · ${t(`最长连败 ${ov.worst_loss_streak}`, `Worst loss: ${ov.worst_loss_streak}`)}</div>
            </div>
            <div class="gs-kpi">
              <div class="gs-kpi-label">${t("平均每局手数", "Avg moves / game")}</div>
              <div class="gs-kpi-val">${pc.avg_moves}</div>
              <div class="gs-kpi-sub">${t(`胜局 ${pc.avg_win_moves || "–"} 手 · 败局 ${pc.avg_loss_moves || "–"} 手`, `Win ${pc.avg_win_moves || "–"} · Loss ${pc.avg_loss_moves || "–"}`)}</div>
            </div>
          </div>

          <div class="gs-form-row">
            <span style="font-size:13px;font-weight:600;color:var(--ink-2)">${t("最近 10 局走势（左旧右新）", "Last 10 games (oldest → newest)")}</span>
            <div class="gs-form-pills">
              ${(ov.recent_form || []).map((f) => `<span class="gs-pill ${f}">${f === "W" ? t("胜", "W") : f === "L" ? t("负", "L") : t("平", "D")}</span>`).join("")}
            </div>
          </div>

          <div class="gs-two">
            <div class="gs-card">
              <div class="gs-card-head">
                <h3 class="gs-card-title">${t("先手 vs 后手胜率", "First (Black) vs Second (White)")}</h3>
                <span class="gs-card-note">${t("按执棋颜色分拆", "By side")}</span>
              </div>
              <div class="gs-side-row">
                <div class="gs-side-item">
                  <div class="gs-side-top">
                    <span class="gs-side-name"><span class="gs-dot black"></span>${t("执黑先手", "Black · First")}</span>
                    <span class="gs-side-rate">${bk.total ? `${bk.win_rate}%` : "–"}</span>
                  </div>
                  <div class="gs-bar-track"><div class="gs-bar-fill" style="width:${bk.win_rate}%"></div></div>
                  <div class="gs-side-meta">
                    <span>${bk.total}${t("局", "G")}（${bk.wins}${t("胜", "W")} ${bk.losses}${t("负", "L")}${bk.draws ? ` ${bk.draws}${t("平", "D")}` : ""}）</span>
                    <span>${t(`均 ${bk.avg_moves || "–"} 手`, `Avg ${bk.avg_moves || "–"} moves`)}</span>
                  </div>
                </div>
                <div class="gs-side-item">
                  <div class="gs-side-top">
                    <span class="gs-side-name"><span class="gs-dot white"></span>${t("执白后手", "White · Second")}</span>
                    <span class="gs-side-rate">${wh.total ? `${wh.win_rate}%` : "–"}</span>
                  </div>
                  <div class="gs-bar-track"><div class="gs-bar-fill alt" style="width:${wh.win_rate}%"></div></div>
                  <div class="gs-side-meta">
                    <span>${wh.total}${t("局", "G")}（${wh.wins}${t("胜", "W")} ${wh.losses}${t("负", "L")}${wh.draws ? ` ${wh.draws}${t("平", "D")}` : ""}）</span>
                    <span>${t(`均 ${wh.avg_moves || "–"} 手`, `Avg ${wh.avg_moves || "–"} moves`)}</span>
                  </div>
                </div>
              </div>
              <div class="gs-delta">${esc(deltaMsg)}</div>
            </div>

            <div class="gs-card">
              <div class="gs-card-head">
                <h3 class="gs-card-title">${t("胜负方式拆解", "Outcome breakdown")}</h3>
                <span class="gs-card-note">${ov.total} ${t("局", "games")}</span>
              </div>
              <div class="gs-stack-bar" aria-hidden="true">
                <div class="gs-seg-wf" style="width:${segPct(rs.win_five)}%"></div>
                <div class="gs-seg-wr" style="width:${segPct(rs.win_resign)}%"></div>
                <div class="gs-seg-dr" style="width:${segPct(rs.draws)}%"></div>
                <div class="gs-seg-lf" style="width:${segPct(rs.loss_five)}%"></div>
                <div class="gs-seg-lr" style="width:${segPct(rs.loss_resign)}%"></div>
              </div>
              <div class="gs-legend">
                <div class="gs-legend-item"><span><i class="gs-swatch gs-seg-wf"></i>${t("五子连珠胜", "Win · 5-in-a-row")}</span><strong>${rs.win_five}</strong></div>
                <div class="gs-legend-item"><span><i class="gs-swatch gs-seg-wr"></i>${t("对手认输胜", "Win · Opponent resigned")}</span><strong>${rs.win_resign}</strong></div>
                <div class="gs-legend-item"><span><i class="gs-swatch gs-seg-lf"></i>${t("被五子击败", "Loss · 5-in-a-row")}</span><strong>${rs.loss_five}</strong></div>
                <div class="gs-legend-item"><span><i class="gs-swatch gs-seg-lr"></i>${t("主动认输", "Loss · Resigned")}</span><strong>${rs.loss_resign}</strong></div>
                <div class="gs-legend-item"><span><i class="gs-swatch gs-seg-dr"></i>${t("平局", "Draw")}</span><strong>${rs.draws}</strong></div>
              </div>
              <div class="gs-facts" style="margin-top:14px">
                <div class="gs-fact"><small>${t("最快获胜", "Fastest win")}</small><strong>${pc.fastest_win_moves ? `${pc.fastest_win_moves}${t("手", "m")}${pc.fastest_win_sec ? ` / ${fmtDuration(pc.fastest_win_sec)}` : ""}` : "–"}</strong></div>
                <div class="gs-fact"><small>${t("最长鏖战", "Longest game")}</small><strong>${pc.longest_moves ? `${pc.longest_moves} ${t("手", "moves")}` : "–"}</strong></div>
                <div class="gs-fact"><small>${t("平均单局时长", "Avg duration")}</small><strong>${fmtDuration(pc.avg_duration_sec)}</strong></div>
                <div class="gs-fact"><small>${t("累计对弈时长", "Total time")}</small><strong>${fmtDuration(pc.total_duration_sec)}</strong></div>
              </div>
            </div>
          </div>

          <div class="gs-two">
            <div class="gs-card">
              <div class="gs-card-head">
                <h3 class="gs-card-title">${t("累计胜率走势", "Cumulative win rate")}</h3>
                <span class="gs-card-note">${t("最近 30 局", "Last 30 games")}</span>
              </div>
              ${renderTrendSVG(stats.trend)}
            </div>

            <div class="gs-card">
              <div class="gs-card-head">
                <h3 class="gs-card-title">${t("手数区间胜率 & 开局偏好", "Move length & openings")}</h3>
              </div>
              <div class="gs-buckets">
                ${(stats.buckets || []).map((b) => `<div class="gs-bucket-row">
                  <span class="gs-bucket-lbl">${bucketNames[b.key] || b.key}</span>
                  <div class="gs-bar-track"><div class="gs-bar-fill" style="width:${b.win_rate}%"></div></div>
                  <span class="gs-bucket-val">${b.total ? `${b.win_rate}% (${b.total})` : "–"}</span>
                </div>`).join("")}
              </div>
              <div class="gs-facts" style="margin-top:14px">
                <div class="gs-fact"><small>${t("先手天元（H8）胜率", "Black H8 (center) win%")}</small><strong>${op.tianyuan.total ? `${op.tianyuan.win_rate}% (${op.tianyuan.wins}/${op.tianyuan.total})` : "–"}</strong></div>
                <div class="gs-fact"><small>${t("先手非天元胜率", "Black non-H8 win%")}</small><strong>${op.other.total ? `${op.other.win_rate}% (${op.other.wins}/${op.other.total})` : "–"}</strong></div>
              </div>
              ${op.top && op.top.length ? `<div class="gs-openings-list">${op.top.map((o) => `<span class="gs-opening-chip">${esc(o.coord)} · ${o.wins}/${o.total} (${o.win_rate}%)</span>`).join("")}</div>` : ""}
            </div>
          </div>

          <div class="gs-two">
            <div class="gs-card">
              <div class="gs-card-head">
                <h3 class="gs-card-title">${t("近 14 天对局活跃", "14-day activity")}</h3>
                <span class="gs-card-note">${t("绿=胜 · 橙=负", "Green=W · Orange=L")}</span>
              </div>
              <div class="gs-daily">${dailyBars}</div>
            </div>

            <div class="gs-card">
              <div class="gs-card-head">
                <h3 class="gs-card-title">${t("常遇对手交手战绩", "Head-to-head opponents")}</h3>
                <span class="gs-card-note">Top 10</span>
              </div>
              <div class="gs-table-wrap">
                <table class="gs-table">
                  <thead>
                    <tr>
                      <th>${t("对手", "Opponent")}</th>
                      <th>${t("局数", "G")}</th>
                      <th>${t("胜/负/平", "W/L/D")}</th>
                      <th>${t("胜率", "Win%")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${(stats.opponents || []).map((o) => `<tr>
                      <td><strong>${esc(o.name)}</strong></td>
                      <td>${o.total}</td>
                      <td>${o.wins} / ${o.losses}${o.draws ? ` / ${o.draws}` : ""}</td>
                      <td style="font-family:var(--font-mono);color:var(--brand);font-weight:600">${o.win_rate}%</td>
                    </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div class="gs-card">
            <div class="gs-card-head" style="flex-wrap:wrap">
              <div>
                <h3 class="gs-card-title">${t("最近对局记录", "Recent matches")}</h3>
              </div>
              <div class="segmented seg-sm" role="tablist">
                <button type="button" class="${filter === "all" ? "active" : ""}" data-gs-flt="all">${t("全部", "All")}</button>
                <button type="button" class="${filter === "black" ? "active" : ""}" data-gs-flt="black">${t("先手", "Black")}</button>
                <button type="button" class="${filter === "white" ? "active" : ""}" data-gs-flt="white">${t("后手", "White")}</button>
                <button type="button" class="${filter === "win" ? "active" : ""}" data-gs-flt="win">${t("胜局", "Wins")}</button>
                <button type="button" class="${filter === "loss" ? "active" : ""}" data-gs-flt="loss">${t("败局", "Losses")}</button>
              </div>
            </div>
            <div class="gs-table-wrap">
              <table class="gs-table">
                <thead>
                  <tr>
                    <th>${t("时间", "Time")}</th>
                    <th>${t("执棋", "Side")}</th>
                    <th>${t("对手", "Opponent")}</th>
                    <th>${t("结果", "Result")}</th>
                    <th>${t("方式", "Reason")}</th>
                    <th>${t("手数", "Moves")}</th>
                    <th>${t("首手", "1st")}</th>
                    <th>${t("用时", "Time")}</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredRecent.length ? filteredRecent.map((m) => `<tr>
                    <td style="font-family:var(--font-mono);font-size:12px;color:var(--ink-3)">${esc(fmtTime(m.created))}</td>
                    <td><span class="gs-side-name" style="font-weight:500"><span class="gs-dot ${m.color}"></span>${m.color === "black" ? t("黑·先", "Black") : t("白·后", "White")}</span></td>
                    <td>${esc(m.opp_name)}</td>
                    <td><span class="gs-res-badge ${m.result}">${resLabel(m.result)}</span></td>
                    <td>${reasonLabel(m.reason)}</td>
                    <td style="font-family:var(--font-mono)">${m.move_count}</td>
                    <td style="font-family:var(--font-mono);color:var(--ink-2)">${esc(m.opening || "–")}</td>
                    <td style="font-family:var(--font-mono);color:var(--ink-2)">${fmtDuration(m.duration_sec)}</td>
                  </tr>`).join("") : `<tr><td colspan="8" style="text-align:center;color:var(--ink-3);padding:20px">${t("该筛选条件下没有对局记录", "No matches for this filter")}</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      $("br-back").addEventListener("click", () => openGame("", true));
      if ($("gs-refresh")) $("gs-refresh").addEventListener("click", load);
      root.querySelectorAll("[data-gs-flt]").forEach((b) => {
        b.addEventListener("click", () => {
          filter = b.dataset.gsFlt;
          draw();
        });
      });
    }

    async function load() {
      const me = api() && api().currentUser();
      if (!me) {
        state = "auth";
        stats = null;
        draw();
        return;
      }
      state = "loading";
      draw();
      try {
        stats = await api().gomokuStats();
        state = "ready";
      } catch (err) {
        if (err && err.status === 404) {
          state = "rollout";
          errText = t("新接口刚发布，后端正在重启同步（约 5–10 秒），稍后点重试即可。", "Backend is restarting with the new stats endpoint (~5–10s). Please retry shortly.");
        } else if (err && err.status === 401) {
          state = "auth";
        } else {
          state = "error";
          errText = api() ? api().friendlyError(err) : t("加载失败，请稍后重试。", "Failed to load stats.");
        }
      }
      draw();
    }

    const onAuth = () => load();
    const unsubAuth = api() ? api().onAuthChange(onAuth) : null;
    document.addEventListener("openph:auth", onAuth);
    activeCleanup = () => {
      document.removeEventListener("openph:auth", onAuth);
      if (typeof unsubAuth === "function") unsubAuth();
    };
    activeDraw = draw;
    load();
  }

  /* ---------- Router ---------- */
  function render() {
    if (!$("br-root")) return;
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    activeDraw = null;
    if (currentGame === "2048") mount2048();
    else if (currentGame === "minesweeper") mountMinesweeper();
    else if (currentGame === "schulte") mountSchulte();
    else if (currentGame === "reaction") mountReaction();
    else if (currentGame === "gomoku-stats") mountGomokuStats();
    else renderHub();
  }

  let initialized = false;
  function init() {
    if (!$("br-root")) return;
    currentGame = readGameParam();
    if (window.OpenPH && window.OpenPH.setActiveRender) {
      window.OpenPH.setActiveRender(() => {
        if (activeDraw) activeDraw();
        else renderHub();
      });
    }
    if (!initialized) {
      initialized = true;
      window.addEventListener("popstate", () => {
        currentGame = readGameParam();
        render();
      });
      window.addEventListener("beforeunload", () => {
        if (activeCleanup) activeCleanup();
      });
    }
    render();
  }

  if (window.OpenPH && window.OpenPH.registerPage) {
    window.OpenPH.registerPage("games", init);
  }
  if (document.readyState !== "loading") {
    init();
  }
})();
