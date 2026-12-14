/* ==========================================================================
   OpenPH — Break Room (games.html)
   Hub + 4 instant solo games: 2048 · Minesweeper · Schulte Grid · Reaction
   Online multiplayer games (Gomoku, Connect Four) live on their own pages.
   ========================================================================== */

(function () {
  "use strict";

  const t = (zh, en) => (window.OpenPH ? window.OpenPH.t(zh, en) : zh);
  const esc = (v) => (window.OpenPH ? window.OpenPH.esc(v) : String(v || ""));
  const $ = (id) => document.getElementById(id);

  let currentGame = ""; // "" | "2048" | "minesweeper" | "schulte" | "reaction"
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
    return ["2048", "minesweeper", "schulte", "reaction"].includes(g) ? g : "";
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
     GAME 1: 2048
     ======================================================================== */
  function mount2048() {
    const root = $("br-root");
    let grid = [];
    let score = 0;
    let best = parseInt(readBest("openph_g_2048_best") || "0", 10) || 0;
    let prevState = null;
    let won = false;
    let keepGoing = false;
    let over = false;

    function emptyGrid() {
      return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    }
    function cloneGrid(g) { return g.map((r) => r.slice()); }

    function spawn() {
      const empties = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) if (grid[r][c] === 0) empties.push([r, c]);
      }
      if (!empties.length) return;
      const [r, c] = empties[Math.floor(Math.random() * empties.length)];
      grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    }

    function canMove() {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const v = grid[r][c];
          if (v === 0) return true;
          if (c < 3 && grid[r][c + 1] === v) return true;
          if (r < 3 && grid[r + 1][c] === v) return true;
        }
      }
      return false;
    }

    function slideRow(row) {
      const nums = row.filter((x) => x !== 0);
      const out = [];
      let gained = 0;
      for (let i = 0; i < nums.length; i++) {
        if (i + 1 < nums.length && nums[i] === nums[i + 1]) {
          const merged = nums[i] * 2;
          out.push(merged);
          gained += merged;
          if (merged === 2048 && !won) won = true;
          i++;
        } else {
          out.push(nums[i]);
        }
      }
      while (out.length < 4) out.push(0);
      return { row: out, gained };
    }

    function move(dir) {
      if (over || (won && !keepGoing)) return;
      const before = cloneGrid(grid);
      const beforeScore = score;
      let moved = false;

      if (dir === "left" || dir === "right") {
        for (let r = 0; r < 4; r++) {
          const src = dir === "right" ? grid[r].slice().reverse() : grid[r].slice();
          const { row, gained } = slideRow(src);
          const next = dir === "right" ? row.reverse() : row;
          if (next.some((v, i) => v !== grid[r][i])) moved = true;
          grid[r] = next;
          score += gained;
        }
      } else {
        for (let c = 0; c < 4; c++) {
          const col = [grid[0][c], grid[1][c], grid[2][c], grid[3][c]];
          const src = dir === "down" ? col.reverse() : col;
          const { row, gained } = slideRow(src);
          const next = dir === "down" ? row.reverse() : row;
          for (let r = 0; r < 4; r++) {
            if (grid[r][c] !== next[r]) moved = true;
            grid[r][c] = next[r];
          }
          score += gained;
        }
      }

      if (!moved) return;
      prevState = { grid: before, score: beforeScore };
      if (score > best) {
        best = score;
        writeBest("openph_g_2048_best", best);
      }
      spawn();
      if (!canMove()) over = true;
      draw();
    }

    function reset() {
      grid = emptyGrid();
      score = 0;
      prevState = null;
      won = false;
      keepGoing = false;
      over = false;
      spawn();
      spawn();
      draw();
    }

    function undo() {
      if (!prevState) return;
      grid = prevState.grid;
      score = prevState.score;
      prevState = null;
      over = false;
      draw();
    }

    function draw() {
      const cells = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const v = grid[r][c];
          const cls = v === 0 ? "v0" : v <= 2048 ? `v${v}` : "vhi";
          cells.push(`<div class="g2048-cell ${cls}">${v || ""}</div>`);
        }
      }
      let overlay = "";
      if (over) {
        overlay = `<div class="g2048-overlay">
          <h3>${t("没有可移动的步了", "Game over")}</h3>
          <button type="button" class="btn btn-primary btn-sm" id="g2048-retry">${t("再来一局", "Play again")}</button>
        </div>`;
      } else if (won && !keepGoing) {
        overlay = `<div class="g2048-overlay">
          <h3>${t("拼出 2048 了！", "You reached 2048!")}</h3>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-primary btn-sm" id="g2048-cont">${t("继续挑战", "Keep going")}</button>
            <button type="button" class="btn btn-secondary btn-sm" id="g2048-retry">${t("重新开始", "New game")}</button>
          </div>
        </div>`;
      }

      root.innerHTML = `
        <div class="br-play-bar">
          <div class="br-play-left">
            <button type="button" class="btn btn-ghost btn-sm" id="br-back">← ${t("课间小憩", "Break Room")}</button>
            <h2 class="br-play-title">2048</h2>
          </div>
          <div class="br-stats">
            <div class="br-stat"><small>${t("分数", "Score")}</small><strong>${score}</strong></div>
            <div class="br-stat"><small>${t("最高", "Best")}</small><strong>${best}</strong></div>
          </div>
        </div>
        <div class="br-stage-card">
          <div class="g2048-wrap" id="g2048-board">
            <div class="g2048-grid">${cells.join("")}</div>
            ${overlay}
          </div>
          <div class="br-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="g2048-undo" ${prevState ? "" : "disabled"}>${t("撤回一步", "Undo")}</button>
            <button type="button" class="btn btn-ghost btn-sm" id="g2048-new">${t("重开", "Restart")}</button>
          </div>
          <p class="br-hint">${t("方向键 / WASD 或在棋盘上滑动操作", "Use arrow keys, WASD, or swipe on the board")}</p>
        </div>
      `;

      $("br-back").addEventListener("click", () => openGame("", true));
      $("g2048-undo").addEventListener("click", undo);
      $("g2048-new").addEventListener("click", reset);
      if ($("g2048-retry")) $("g2048-retry").addEventListener("click", reset);
      if ($("g2048-cont")) $("g2048-cont").addEventListener("click", () => { keepGoing = true; draw(); });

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
    activeCleanup = () => window.removeEventListener("keydown", onKey);
    activeDraw = draw;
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
