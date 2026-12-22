(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    unlocked: 'neonArrowEscape_unlocked',
    stars: 'neonArrowEscape_stars',
    hints: 'neonArrowEscape_hints',
    theme: 'neonArrowEscape_theme',
    sound: 'neonArrowEscape_sound',
    dailyDone: 'neonArrowEscape_dailyDone',
  };

  const SHAPES = ['square', 'heart', 'star', 'house', 'tree', 'cat'];
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const FIXED_DT = 1 / 60;

  const THEMES = {
    cyan: { name: 'Neon Cyan', bg: '#050816', dot: 'rgba(0,243,255,0.18)', palette: ['#00f3ff', '#38bdf8', '#a855f7', '#ec4899', '#7dff6a'] },
    magenta: { name: 'Magenta Pulse', bg: '#0c0518', dot: 'rgba(255,42,133,0.2)', palette: ['#ff2a85', '#f472b6', '#c084fc', '#00f3ff', '#ffd23f'] },
    lime: { name: 'Reactor Lime', bg: '#04120c', dot: 'rgba(125,255,106,0.18)', palette: ['#7dff6a', '#22c55e', '#00f3ff', '#a3e635', '#ffd23f'] },
    gold: { name: 'Solar Gold', bg: '#120d04', dot: 'rgba(255,210,63,0.18)', palette: ['#ffd23f', '#f59e0b', '#fb7185', '#00f3ff', '#c084fc'] },
    classic: { name: 'Classic Light', bg: '#f8fafc', dot: 'rgba(15,23,42,0.16)', palette: ['#0f172a', '#2563eb', '#db2777', '#059669', '#d97706'] },
  };

  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function dailySeedFromDate(dateStr) {
    let h = 2166136261;
    for (let i = 0; i < dateStr.length; i++) {
      h ^= dateStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 1337;
  }

  function isInShape(r, c, size, shape) {
    if (shape === 'square') return true;
    const nx = ((c + 0.5) / size) * 2 - 1;
    const ny = ((r + 0.5) / size) * 2 - 1;
    if (shape === 'heart') {
      const x = nx * 1.15;
      const y = -ny * 1.15 + 0.1;
      return Math.pow(x * x + y * y - 0.72, 3) - x * x * Math.pow(y, 3) <= 0;
    }
    if (shape === 'star') {
      const ang = Math.atan2(ny, nx) + Math.PI / 2;
      const rad = Math.hypot(nx, ny);
      return rad <= 0.52 + 0.42 * Math.cos(5 * ang);
    }
    if (shape === 'house') {
      if (ny < -0.1) return Math.abs(nx) <= (ny + 0.95) * 1.05;
      return Math.abs(nx) <= 0.76 && ny <= 0.88;
    }
    if (shape === 'tree') {
      if (ny > 0.48) return Math.abs(nx) <= 0.22;
      if (ny > 0.0) return Math.abs(nx) <= 0.85 * ((ny + 0.35) / 0.85);
      return Math.abs(nx) <= 0.65 * ((ny + 0.95) / 0.95);
    }
    if (shape === 'cat') {
      if (Math.hypot(nx, ny + 0.25) <= 0.52) return true;
      if (ny >= -0.88 && ny <= -0.35 && (Math.abs(nx + 0.35) <= 0.22 || Math.abs(nx - 0.35) <= 0.22)) return true;
      return Math.abs(nx) <= 0.58 && ny >= 0.12 && ny <= 0.86;
    }
    return true;
  }

  function isRayClear(hr, hc, dr, dc, size, occupiedSet, ownSet) {
    let r = hr + dr;
    let c = hc + dc;
    while (r >= 0 && r < size && c >= 0 && c < size) {
      const key = `${r},${c}`;
      if (ownSet.has(key) || occupiedSet.has(key)) return false;
      r += dr;
      c += dc;
    }
    return true;
  }

  function generateArrowLevel(levelNum, customSeed) {
    const size = Math.min(20, 6 + Math.floor((levelNum - 1) / 10));
    let shape = levelNum <= 5 ? 'square' : SHAPES[(levelNum - 1) % SHAPES.length];
    const seed = customSeed !== undefined ? customSeed >>> 0 : Math.imul(levelNum, 2654435761) >>> 0;
    const rng = createRng(seed);

    let validCells = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isInShape(r, c, size, shape)) validCells.push([r, c]);
      }
    }
    if (validCells.length < 16) {
      shape = 'square';
      validCells = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) validCells.push([r, c]);
      }
    }
    const validSet = new Set(validCells.map(([r, c]) => `${r},${c}`));
    const targetLines = Math.min(Math.floor(validCells.length / 3), 5 + Math.floor(levelNum / 3));
    const maxLen = Math.min(30, 4 + Math.floor(levelNum / 8));
    const occupied = new Set();
    const linesRev = [];

    let attempts = 0;
    while (linesRev.length < targetLines && attempts < targetLines * 30) {
      attempts++;
      const free = validCells.filter(([r, c]) => !occupied.has(`${r},${c}`));
      if (free.length < 2) break;
      const [hr, hc] = free[Math.floor(rng() * free.length)];
      const dirOrder = DIRS.slice();
      for (let i = dirOrder.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = dirOrder[i];
        dirOrder[i] = dirOrder[j];
        dirOrder[j] = tmp;
      }

      for (const [dr, dc] of dirOrder) {
        const desiredLen = 2 + Math.floor(rng() * Math.max(1, maxLen - 1));
        const path = [[hr, hc]];
        const pathSet = new Set([`${hr},${hc}`]);
        let cr = hr;
        let cc = hc;
        for (let step = 0; step < desiredLen - 1; step++) {
          const nbrs = [];
          for (const [ndr, ndc] of DIRS) {
            const nr = cr + ndr;
            const nc = cc + ndc;
            const k = `${nr},${nc}`;
            if (!validSet.has(k) || occupied.has(k) || pathSet.has(k)) continue;
            let onRay = false;
            if (dr !== 0 && nc === hc && (nr - hr) * dr > 0) onRay = true;
            if (dc !== 0 && nr === hr && (nc - hc) * dc > 0) onRay = true;
            if (!onRay) nbrs.push([nr, nc]);
          }
          if (!nbrs.length) break;
          const [nr, nc] = nbrs[Math.floor(rng() * nbrs.length)];
          path.push([nr, nc]);
          pathSet.add(`${nr},${nc}`);
          cr = nr;
          cc = nc;
        }
        if (path.length >= 2 && isRayClear(hr, hc, dr, dc, size, occupied, pathSet)) {
          linesRev.push({ cells: path.slice().reverse(), dir: [dr, dc] });
          pathSet.forEach((k) => occupied.add(k));
          break;
        }
      }
    }

    return { level: levelNum, seed, size, shape, lines: linesRev.slice().reverse() };
  }

  function isLineClear(line, allLines, size) {
    const ownSet = new Set(line.cells.map(([r, c]) => `${r},${c}`));
    const occSet = new Set();
    for (const ln of allLines) {
      if (ln === line || ln.removed) continue;
      for (const [r, c] of ln.cells) occSet.add(`${r},${c}`);
    }
    const [hr, hc] = line.cells[line.cells.length - 1];
    const [dr, dc] = line.dir;
    return isRayClear(hr, hc, dr, dc, size, occSet, ownSet);
  }

  function solveArrowLevel(lvl) {
    const remaining = lvl.lines.map((ln) => ({ cells: ln.cells, dir: ln.dir, removed: false }));
    let freeAtStart = 0;
    for (const ln of remaining) {
      if (isLineClear(ln, remaining, lvl.size)) freeAtStart++;
    }
    let left = remaining.length;
    while (left > 0) {
      let moved = false;
      for (const ln of remaining) {
        if (!ln.removed && isLineClear(ln, remaining, lvl.size)) {
          ln.removed = true;
          left--;
          moved = true;
          break;
        }
      }
      if (!moved) return { solvable: false, freeAtStart };
    }
    return { solvable: true, freeAtStart };
  }

  function safeJsonParse(str, fallback) {
    try {
      const p = JSON.parse(str);
      return p !== null && typeof p === 'object' ? p : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function createAudioSynth() {
    let ctx = null;
    let enabled = true;
    try {
      enabled = localStorage.getItem(STORAGE_KEYS.sound) !== 'false';
    } catch (_) {}

    function ensureCtx() {
      if (!enabled || typeof window === 'undefined') return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function tone(freq, dur, type, vol, endFreq) {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      gain.gain.setValueAtTime(vol || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    return {
      isEnabled: () => enabled,
      toggle() {
        enabled = !enabled;
        try {
          localStorage.setItem(STORAGE_KEYS.sound, String(enabled));
        } catch (_) {}
        return enabled;
      },
      tap: () => tone(520, 0.05, 'sine', 0.06),
      slide: () => tone(420, 0.14, 'triangle', 0.08, 760),
      whoosh: () => tone(780, 0.18, 'sine', 0.07, 1180),
      bump: () => tone(170, 0.16, 'sawtooth', 0.08, 95),
      lifeLost: () => tone(240, 0.22, 'sawtooth', 0.09, 110),
      hint: () => tone(660, 0.16, 'sine', 0.08, 880),
      click: () => tone(460, 0.04, 'triangle', 0.05),
      win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.09), i * 75)),
      lose: () => {
        tone(280, 0.2, 'sawtooth', 0.08, 150);
        setTimeout(() => tone(160, 0.28, 'sawtooth', 0.08, 90), 140);
      },
    };
  }

  function createNeonArrowEscapeGame(container, options) {
    const opts = options || {};
    const audio = createAudioSynth();
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let unlocked = 1;
    let starsMap = {};
    let hintsLeft = 3;
    let themeKey = 'cyan';
    try {
      const u = parseInt(localStorage.getItem(STORAGE_KEYS.unlocked) || '1', 10);
      if (!Number.isNaN(u) && u >= 1 && u <= 150) unlocked = u;
      starsMap = safeJsonParse(localStorage.getItem(STORAGE_KEYS.stars), {});
      const h = parseInt(localStorage.getItem(STORAGE_KEYS.hints) || '3', 10);
      if (!Number.isNaN(h) && h >= 0) hintsLeft = h;
      const t = localStorage.getItem(STORAGE_KEYS.theme);
      if (t && THEMES[t]) themeKey = t;
    } catch (_) {}

    function saveData() {
      try {
        localStorage.setItem(STORAGE_KEYS.unlocked, String(unlocked));
        localStorage.setItem(STORAGE_KEYS.stars, JSON.stringify(starsMap));
        localStorage.setItem(STORAGE_KEYS.hints, String(hintsLeft));
        localStorage.setItem(STORAGE_KEYS.theme, themeKey);
      } catch (_) {}
    }

    container.innerHTML = `
      <div class="nae-shell">
        <div class="nae-topbar">
          <div class="nae-title">
            <h2>NEON ARROW ESCAPE</h2>
            <span class="nae-sub" id="nae-mode-lbl">LEVEL 1 / 150</span>
          </div>
          <div class="nae-actions">
            <button type="button" class="nae-btn" id="nae-btn-levels">150 Levels</button>
            <button type="button" class="nae-btn" id="nae-btn-fit" title="Fit board to screen">Fit</button>
            <button type="button" class="nae-btn" id="nae-btn-sound" aria-pressed="true">🔊 Sound</button>
            <button type="button" class="nae-btn" id="nae-btn-pause">⏸ Pause</button>
            <button type="button" class="nae-btn" id="nae-btn-restart">↻</button>
            <button type="button" class="nae-btn" id="nae-btn-exit">Exit</button>
          </div>
        </div>
        <div class="nae-hud">
          <div class="nae-hud-card"><span class="nae-hud-lbl">LEVEL</span><span class="nae-hud-val" id="nae-lvl">1</span></div>
          <div class="nae-hud-card"><span class="nae-hud-lbl">LIVES</span><span class="nae-hud-val" id="nae-lives">➤➤➤</span></div>
          <div class="nae-hud-card"><span class="nae-hud-lbl">PROGRESS</span><span class="nae-hud-val" id="nae-prog">0%</span></div>
          <div class="nae-hud-card"><span class="nae-hud-lbl">STARS</span><span class="nae-hud-val" id="nae-stars">★ 0</span></div>
        </div>
        <div class="nae-progress-bar"><div class="nae-progress-fill" id="nae-prog-fill"></div></div>
        <div class="nae-stage">
          <canvas class="nae-canvas" id="nae-canvas" width="640" height="640" aria-label="Neon Arrow Escape Board"></canvas>
          <div class="nae-overlay active" id="nae-ov-menu">
            <div class="nae-card">
              <h3>NEON ARROW ESCAPE</h3>
              <p>Tap arrow-lines to slide them out of the maze without colliding into other lines across 150 shaped puzzles.</p>
              <div class="nae-stack">
                <button type="button" class="nae-btn primary" id="nae-play">Play Level ${unlocked}</button>
                <button type="button" class="nae-btn" id="nae-daily">Daily Puzzle (${getTodayKey()})</button>
                <button type="button" class="nae-btn" id="nae-relax">Relax Mode (No Lives)</button>
                <button type="button" class="nae-btn" id="nae-menu-levels">All 150 Levels</button>
              </div>
            </div>
          </div>
          <div class="nae-overlay" id="nae-ov-levels">
            <div class="nae-card">
              <h3>SELECT LEVEL (1–150)</h3>
              <div class="nae-levels-grid" id="nae-levels-grid"></div>
              <button type="button" class="nae-btn primary" id="nae-close-levels">Back</button>
            </div>
          </div>
          <div class="nae-overlay" id="nae-ov-pause">
            <div class="nae-card">
              <h3>PAUSED</h3>
              <p>Take a breath—your grid is waiting.</p>
              <div class="nae-stack">
                <button type="button" class="nae-btn primary" id="nae-resume">Resume</button>
                <button type="button" class="nae-btn" id="nae-pause-menu">Main Menu</button>
              </div>
            </div>
          </div>
          <div class="nae-overlay" id="nae-ov-win">
            <div class="nae-card">
              <h3>MAZE CLEARED!</h3>
              <div class="nae-stars" id="nae-win-stars">★★★</div>
              <p id="nae-win-msg">All lines escaped cleanly!</p>
              <div class="nae-stack">
                <button type="button" class="nae-btn primary" id="nae-next-lvl">Next Level →</button>
                <button type="button" class="nae-btn" id="nae-win-replay">Replay</button>
              </div>
            </div>
          </div>
          <div class="nae-overlay" id="nae-ov-lose">
            <div class="nae-card">
              <h3>OUT OF LIVES</h3>
              <p>Too many blocked collisions! Study the outer arrows and try again.</p>
              <div class="nae-stack">
                <button type="button" class="nae-btn primary" id="nae-retry">Retry Level</button>
                <button type="button" class="nae-btn" id="nae-lose-menu">Main Menu</button>
              </div>
            </div>
          </div>
        </div>
        <div class="nae-bottom-bar">
          <button type="button" class="nae-btn" id="nae-btn-hint">💡 Hint (<span id="nae-hint-cnt">${hintsLeft}</span>)</button>
          <label style="font-size:0.8rem;font-weight:700;color:var(--muted);">Theme:
            <select id="nae-theme-sel">
              <option value="cyan">Neon Cyan</option>
              <option value="magenta">Magenta Pulse</option>
              <option value="lime">Reactor Lime</option>
              <option value="gold">Solar Gold</option>
              <option value="classic">Classic Light</option>
            </select>
          </label>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#nae-canvas');
    const ctx = canvas.getContext('2d');
    const els = {
      modeLbl: container.querySelector('#nae-mode-lbl'),
      lvl: container.querySelector('#nae-lvl'),
      lives: container.querySelector('#nae-lives'),
      prog: container.querySelector('#nae-prog'),
      progFill: container.querySelector('#nae-prog-fill'),
      stars: container.querySelector('#nae-stars'),
      hintCnt: container.querySelector('#nae-hint-cnt'),
      hintBtn: container.querySelector('#nae-btn-hint'),
      themeSel: container.querySelector('#nae-theme-sel'),
      soundBtn: container.querySelector('#nae-btn-sound'),
      levelsGrid: container.querySelector('#nae-levels-grid'),
      winStars: container.querySelector('#nae-win-stars'),
      winMsg: container.querySelector('#nae-win-msg'),
      nextBtn: container.querySelector('#nae-next-lvl'),
      ovMenu: container.querySelector('#nae-ov-menu'),
      ovLevels: container.querySelector('#nae-ov-levels'),
      ovPause: container.querySelector('#nae-ov-pause'),
      ovWin: container.querySelector('#nae-ov-win'),
      ovLose: container.querySelector('#nae-ov-lose'),
    };
    els.themeSel.value = themeKey;

    let cachedLevels = null;
    fetch('levels.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length >= 150) cachedLevels = data;
      })
      .catch(() => {});

    let state = {
      screen: 'menu', // menu | playing | paused | win | lose
      mode: 'levels', // levels | daily | relax
      levelNum: unlocked,
      size: 6,
      shape: 'square',
      lines: [],
      totalCells: 0,
      clearedCells: 0,
      lives: 3,
      hintLineIdx: -1,
      focusLineIdx: -1,
      zoom: 1,
      panX: 0,
      panY: 0,
      shake: 0,
      particles: [],
      confetti: [],
      destroyed: false,
    };

    function showOverlay(ov) {
      [els.ovMenu, els.ovLevels, els.ovPause, els.ovWin, els.ovLose].forEach((el) => el.classList.toggle('active', el === ov));
    }

    function syncSoundBtn() {
      const on = audio.isEnabled();
      els.soundBtn.setAttribute('aria-pressed', String(on));
      els.soundBtn.textContent = on ? '🔊 Sound' : '🔇 Muted';
    }

    function totalStars() {
      return Object.values(starsMap).reduce((s, v) => s + (Number(v) || 0), 0);
    }

    function fitBoard() {
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
    }

    function updateHud() {
      const pct = state.totalCells > 0 ? Math.round((state.clearedCells / state.totalCells) * 100) : 0;
      els.lvl.textContent = state.mode === 'daily' ? 'DAILY' : String(state.levelNum);
      els.lives.textContent = state.mode === 'relax' ? '∞' : '➤'.repeat(Math.max(0, state.lives)) || '✕';
      els.prog.textContent = `${pct}%`;
      els.progFill.style.width = `${pct}%`;
      els.stars.textContent = `★ ${totalStars()}`;
      els.hintCnt.textContent = String(hintsLeft);
      els.hintBtn.disabled = state.screen !== 'playing' || hintsLeft <= 0;
      els.modeLbl.textContent =
        state.mode === 'daily'
          ? `DAILY · ${state.shape.toUpperCase()}`
          : state.mode === 'relax'
          ? `RELAX · STAGE ${state.levelNum} (${state.size}×${state.size})`
          : `LEVEL ${state.levelNum} / 150 · ${state.shape.toUpperCase()}`;
    }

    function startLevel(num, mode) {
      state.mode = mode || 'levels';
      state.levelNum = num;
      let lvlData;
      if (state.mode === 'daily') {
        lvlData = generateArrowLevel(18, dailySeedFromDate(getTodayKey()));
      } else if (state.mode === 'levels' && cachedLevels && cachedLevels[num - 1]) {
        lvlData = cachedLevels[num - 1];
      } else {
        lvlData = generateArrowLevel(num);
      }

      const pal = THEMES[themeKey].palette;
      state.size = lvlData.size;
      state.shape = lvlData.shape;
      state.lines = lvlData.lines.map((ln, idx) => ({
        id: idx,
        cells: ln.cells.map(([r, c]) => [r, c]),
        dir: ln.dir.slice(),
        color: pal[idx % pal.length],
        removed: false,
        exiting: false,
        exitProgress: 0,
        bumpTimer: 0,
      }));
      state.totalCells = state.lines.reduce((s, ln) => s + ln.cells.length, 0);
      state.clearedCells = 0;
      state.lives = 3;
      state.hintLineIdx = -1;
      state.focusLineIdx = -1;
      state.particles = [];
      state.confetti = [];
      state.screen = 'playing';
      fitBoard();
      showOverlay(null);
      updateHud();
    }

    function triggerLine(idx) {
      if (state.screen !== 'playing') return;
      const ln = state.lines[idx];
      if (!ln || ln.removed || ln.exiting) return;

      audio.tap();
      if (isLineClear(ln, state.lines, state.size)) {
        ln.exiting = true;
        ln.exitProgress = 0;
        state.hintLineIdx = -1;
        audio.slide();
        setTimeout(() => audio.whoosh(), 90);
      } else {
        ln.bumpTimer = 1;
        state.shake = 1;
        audio.bump();
        if (state.mode !== 'relax') {
          state.lives--;
          audio.lifeLost();
          updateHud();
          if (state.lives <= 0) {
            state.screen = 'lose';
            audio.lose();
            if (opts.onGameOver) opts.onGameOver({ won: false, level: state.levelNum });
            showOverlay(els.ovLose);
          }
        }
      }
    }

    function handleWin() {
      state.screen = 'win';
      audio.win();
      const stars = state.mode === 'relax' ? 3 : state.lives === 3 ? 3 : state.lives === 2 ? 2 : 1;
      if (state.mode === 'levels') {
        if ((starsMap[state.levelNum] || 0) < stars) starsMap[state.levelNum] = stars;
        if (state.levelNum === unlocked && unlocked < 150) unlocked++;
        if (state.levelNum % 3 === 0) hintsLeft = Math.min(9, hintsLeft + 1);
        saveData();
      } else if (state.mode === 'daily') {
        try {
          localStorage.setItem(STORAGE_KEYS.dailyDone, getTodayKey());
        } catch (_) {}
      }
      const pal = THEMES[themeKey].palette;
      if (!reducedMotion) {
        for (let i = 0; i < 42; i++) {
          state.confetti.push({
            x: 320 + (Math.random() - 0.5) * 240,
            y: 260,
            vx: (Math.random() - 0.5) * 320,
            vy: -140 - Math.random() * 200,
            color: pal[i % pal.length],
            life: 1.5,
          });
        }
      }
      els.winStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      els.winMsg.textContent = state.mode === 'relax' ? 'Relax stage cleared!' : `Cleared with ${state.lives} lives left!`;
      els.nextBtn.textContent = state.mode === 'daily' ? 'Play Endless →' : 'Next Level →';
      if (opts.onGameOver) opts.onGameOver({ won: true, level: state.levelNum, stars });
      if (opts.onScoreChange) opts.onScoreChange(totalStars());
      updateHud();
      showOverlay(els.ovWin);
    }

    function update(dt) {
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 4);
      let newlyCompleted = false;
      for (const ln of state.lines) {
        if (ln.bumpTimer > 0) ln.bumpTimer = Math.max(0, ln.bumpTimer - dt * 4.5);
        if (ln.exiting && !ln.removed) {
          ln.exitProgress += dt * (reducedMotion ? 8 : 3.2);
          if (ln.exitProgress >= 1) {
            ln.removed = true;
            ln.exiting = false;
            state.clearedCells += ln.cells.length;
            const [hr, hc] = ln.cells[ln.cells.length - 1];
            const pad = 34;
            const cellPx = (640 - pad * 2) / state.size;
            const ex = pad + (hc + 0.5) * cellPx;
            const ey = pad + (hr + 0.5) * cellPx;
            if (!reducedMotion) {
              for (let k = 0; k < 8; k++) {
                state.particles.push({ x: ex, y: ey, vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.5) * 180, life: 0.7, color: ln.color });
              }
            }
            updateHud();
            if (state.lines.every((x) => x.removed)) newlyCompleted = true;
          }
        }
      }
      if (newlyCompleted && state.screen === 'playing') handleWin();

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.confetti.length - 1; i >= 0; i--) {
        const cf = state.confetti[i];
        cf.x += cf.vx * dt;
        cf.y += cf.vy * dt;
        cf.vy += 380 * dt;
        cf.life -= dt;
        if (cf.life <= 0) state.confetti.splice(i, 1);
      }
    }

    function gridToPx(r, c, cellPx, pad) {
      return { x: pad + (c + 0.5) * cellPx, y: pad + (r + 0.5) * cellPx };
    }

    function draw() {
      const th = THEMES[themeKey] || THEMES.cyan;
      ctx.fillStyle = th.bg;
      ctx.fillRect(0, 0, 640, 640);

      ctx.save();
      ctx.translate(320 + state.panX, 320 + state.panY);
      ctx.scale(state.zoom, state.zoom);
      ctx.translate(-320, -320);

      if (state.shake > 0 && !reducedMotion) {
        ctx.translate((Math.random() - 0.5) * 8 * state.shake, (Math.random() - 0.5) * 6 * state.shake);
      }

      const pad = 34;
      const cellPx = (640 - pad * 2) / state.size;

      // Grid dots inside shape
      ctx.fillStyle = th.dot;
      for (let r = 0; r < state.size; r++) {
        for (let c = 0; c < state.size; c++) {
          if (!isInShape(r, c, state.size, state.shape)) continue;
          const pt = gridToPx(r, c, cellPx, pad);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(1.5, cellPx * 0.08), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw each arrow-line
      state.lines.forEach((ln, idx) => {
        if (ln.removed) return;
        const pts = ln.cells.map(([r, c]) => gridToPx(r, c, cellPx, pad));
        const [dr, dc] = ln.dir;
        const shift = ln.exiting ? ln.exitProgress * (state.size * cellPx * 1.1) : ln.bumpTimer > 0 ? Math.sin(ln.bumpTimer * Math.PI) * cellPx * 0.35 : 0;

        ctx.save();
        // Snake-like slide along its own path + exit ray
        let drawPts = pts;
        if (ln.exiting && pts.length >= 2) {
          const stepsMoved = ln.exitProgress * (pts.length + state.size * 0.8);
          const whole = Math.floor(stepsMoved);
          const frac = stepsMoved - whole;
          const headPt = pts[pts.length - 1];
          drawPts = [];
          for (let i = Math.min(pts.length - 1, whole); i < pts.length; i++) {
            drawPts.push(pts[i]);
          }
          // Extend head forward along dir
          const ext = stepsMoved * cellPx;
          drawPts.push({ x: headPt.x + dc * ext, y: headPt.y + dr * ext });
          if (drawPts.length < 2) {
            drawPts = [
              { x: headPt.x + dc * (ext - cellPx), y: headPt.y + dr * (ext - cellPx) },
              { x: headPt.x + dc * ext, y: headPt.y + dr * ext },
            ];
          }
          void frac;
        } else if (shift !== 0) {
          drawPts = pts.map((p) => ({ x: p.x + dc * shift, y: p.y + dr * shift }));
        }

        const isFlashRed = ln.bumpTimer > 0.2;
        const isHint = idx === state.hintLineIdx || idx === state.focusLineIdx;
        const strokeCol = isFlashRed ? '#ef4444' : ln.color;
        ctx.strokeStyle = strokeCol;
        ctx.fillStyle = strokeCol;
        ctx.lineWidth = Math.max(4, cellPx * 0.34);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (themeKey !== 'classic') {
          ctx.shadowColor = strokeCol;
          ctx.shadowBlur = isHint ? 18 : 8;
        }

        ctx.beginPath();
        drawPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        // Arrowhead at head
        const tip = drawPts[drawPts.length - 1];
        const headSize = Math.max(6, cellPx * 0.32);
        ctx.beginPath();
        if (dc === 1) {
          ctx.moveTo(tip.x + headSize, tip.y);
          ctx.lineTo(tip.x - headSize * 0.4, tip.y - headSize * 0.75);
          ctx.lineTo(tip.x - headSize * 0.4, tip.y + headSize * 0.75);
        } else if (dc === -1) {
          ctx.moveTo(tip.x - headSize, tip.y);
          ctx.lineTo(tip.x + headSize * 0.4, tip.y - headSize * 0.75);
          ctx.lineTo(tip.x + headSize * 0.4, tip.y + headSize * 0.75);
        } else if (dr === 1) {
          ctx.moveTo(tip.x, tip.y + headSize);
          ctx.lineTo(tip.x - headSize * 0.75, tip.y - headSize * 0.4);
          ctx.lineTo(tip.x + headSize * 0.75, tip.y - headSize * 0.4);
        } else {
          ctx.moveTo(tip.x, tip.y - headSize);
          ctx.lineTo(tip.x - headSize * 0.75, tip.y + headSize * 0.4);
          ctx.lineTo(tip.x + headSize * 0.75, tip.y + headSize * 0.4);
        }
        ctx.closePath();
        ctx.fill();

        if (isHint) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, headSize * 1.45, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      });

      state.particles.forEach((pt) => {
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });
      state.confetti.forEach((cf) => {
        ctx.globalAlpha = Math.max(0, cf.life);
        ctx.fillStyle = cf.color;
        ctx.fillRect(cf.x, cf.y, 7, 7);
        ctx.globalAlpha = 1;
      });
      ctx.restore();
    }

    function findHitLine(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const cx = ((clientX - rect.left) / rect.width) * 640;
      const cy = ((clientY - rect.top) / rect.height) * 640;
      // Inverse transform zoom & pan
      const bx = (cx - 320 - state.panX) / state.zoom + 320;
      const by = (cy - 320 - state.panY) / state.zoom + 320;
      const pad = 34;
      const cellPx = (640 - pad * 2) / state.size;
      const hitDist = Math.max(18, cellPx * 0.65);

      let bestIdx = -1;
      let bestD = Infinity;
      state.lines.forEach((ln, idx) => {
        if (ln.removed || ln.exiting) return;
        for (const [r, c] of ln.cells) {
          const pt = gridToPx(r, c, cellPx, pad);
          const d = Math.hypot(bx - pt.x, by - pt.y);
          if (d <= hitDist && d < bestD) {
            bestD = d;
            bestIdx = idx;
          }
        }
      });
      return bestIdx;
    }

    // Pointer / Touch Pan & Pinch-Zoom
    let dragInfo = null;
    let pinchDist0 = 0;
    let pinchZoom0 = 1;
    canvas.addEventListener('pointerdown', (e) => {
      if (state.screen !== 'playing') return;
      dragInfo = { x: e.clientX, y: e.clientY, px: state.panX, py: state.panY, moved: false };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragInfo) return;
      const dx = e.clientX - dragInfo.x;
      const dy = e.clientY - dragInfo.y;
      if (Math.hypot(dx, dy) > 8) {
        dragInfo.moved = true;
        if (state.zoom > 1) {
          state.panX = Math.max(-220, Math.min(220, dragInfo.px + dx));
          state.panY = Math.max(-220, Math.min(220, dragInfo.py + dy));
        }
      }
    });
    canvas.addEventListener('pointerup', (e) => {
      if (dragInfo && !dragInfo.moved && state.screen === 'playing') {
        const idx = findHitLine(e.clientX, e.clientY);
        if (idx !== -1) triggerLine(idx);
      }
      dragInfo = null;
    });
    canvas.addEventListener('wheel', (e) => {
      if (state.screen !== 'playing') return;
      e.preventDefault();
      state.zoom = Math.max(0.85, Math.min(2.8, state.zoom + (e.deltaY < 0 ? 0.15 : -0.15)));
    }, { passive: false });
    canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        pinchDist0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinchZoom0 = state.zoom;
      }
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && pinchDist0 > 0) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        state.zoom = Math.max(0.85, Math.min(2.8, pinchZoom0 * (d / pinchDist0)));
      }
    }, { passive: true });

    function renderLevelsGrid() {
      els.levelsGrid.innerHTML = '';
      for (let i = 1; i <= 150; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        const locked = i > unlocked;
        b.className = 'nae-lvl-btn' + (locked ? ' locked' : '');
        b.disabled = locked;
        const st = starsMap[i] || 0;
        b.textContent = locked ? `${i}🔒` : `${i}${st ? '★'.repeat(st) : ''}`;
        if (!locked) b.addEventListener('click', () => startLevel(i, 'levels'));
        els.levelsGrid.appendChild(b);
      }
    }

    function useHint() {
      if (state.screen !== 'playing' || hintsLeft <= 0) return;
      const idx = state.lines.findIndex((ln) => !ln.removed && !ln.exiting && isLineClear(ln, state.lines, state.size));
      if (idx === -1) return;
      hintsLeft--;
      state.hintLineIdx = idx;
      audio.hint();
      saveData();
      updateHud();
    }

    container.querySelector('#nae-play').addEventListener('click', () => { audio.click(); startLevel(unlocked, 'levels'); });
    container.querySelector('#nae-daily').addEventListener('click', () => { audio.click(); startLevel(18, 'daily'); });
    container.querySelector('#nae-relax').addEventListener('click', () => { audio.click(); startLevel(1, 'relax'); });
    container.querySelector('#nae-menu-levels').addEventListener('click', () => { renderLevelsGrid(); showOverlay(els.ovLevels); });
    container.querySelector('#nae-btn-levels').addEventListener('click', () => { renderLevelsGrid(); showOverlay(els.ovLevels); });
    container.querySelector('#nae-close-levels').addEventListener('click', () => showOverlay(state.screen === 'playing' ? null : els.ovMenu));
    container.querySelector('#nae-btn-fit').addEventListener('click', fitBoard);
    els.soundBtn.addEventListener('click', () => { audio.toggle(); syncSoundBtn(); });
    container.querySelector('#nae-btn-pause').addEventListener('click', () => {
      if (state.screen === 'playing') { state.screen = 'paused'; showOverlay(els.ovPause); }
      else if (state.screen === 'paused') { state.screen = 'playing'; showOverlay(null); }
    });
    container.querySelector('#nae-resume').addEventListener('click', () => { state.screen = 'playing'; showOverlay(null); });
    container.querySelector('#nae-pause-menu').addEventListener('click', () => { state.screen = 'menu'; showOverlay(els.ovMenu); });
    container.querySelector('#nae-btn-restart').addEventListener('click', () => startLevel(state.levelNum, state.mode));
    container.querySelector('#nae-retry').addEventListener('click', () => startLevel(state.levelNum, state.mode));
    container.querySelector('#nae-lose-menu').addEventListener('click', () => { state.screen = 'menu'; showOverlay(els.ovMenu); });
    container.querySelector('#nae-win-replay').addEventListener('click', () => startLevel(state.levelNum, state.mode));
    els.nextBtn.addEventListener('click', () => startLevel(state.mode === 'daily' ? 1 : Math.min(150, state.levelNum + 1), state.mode === 'daily' ? 'relax' : state.mode));
    container.querySelector('#nae-btn-exit').addEventListener('click', () => { if (opts.onExit) opts.onExit(); });
    els.hintBtn.addEventListener('click', useHint);
    els.themeSel.addEventListener('change', () => {
      themeKey = els.themeSel.value;
      const pal = THEMES[themeKey].palette;
      state.lines.forEach((ln, i) => { ln.color = pal[i % pal.length]; });
      saveData();
    });

    function onKeyDown(e) {
      if (state.screen !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'h') useHint();
      else if (k === 'r') startLevel(state.levelNum, state.mode);
      else if (k === 'p') container.querySelector('#nae-btn-pause').click();
      else if (k === 'm') els.soundBtn.click();
      else if (e.key === 'Tab' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        const active = state.lines.map((l, i) => (!l.removed && !l.exiting ? i : -1)).filter((i) => i !== -1);
        if (active.length) {
          const curPos = active.indexOf(state.focusLineIdx);
          state.focusLineIdx = active[(curPos + 1) % active.length];
        }
      } else if (e.key === 'Enter' && state.focusLineIdx !== -1) {
        triggerLine(state.focusLineIdx);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    function onVisChange() {
      if (document.hidden && state.screen === 'playing') { state.screen = 'paused'; showOverlay(els.ovPause); }
    }
    document.addEventListener('visibilitychange', onVisChange);

    let lastTs = performance.now();
    let acc = 0;
    let rafId = 0;
    function loop(ts) {
      if (state.destroyed) return;
      const elapsed = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      if (state.screen === 'playing' || state.screen === 'win') {
        acc += elapsed;
        while (acc >= FIXED_DT) {
          update(FIXED_DT);
          acc -= FIXED_DT;
        }
      }
      draw();
      rafId = requestAnimationFrame(loop);
    }
    syncSoundBtn();
    updateHud();
    rafId = requestAnimationFrame(loop);

    return {
      start: () => startLevel(unlocked, 'levels'),
      pause: () => { if (state.screen === 'playing') { state.screen = 'paused'; showOverlay(els.ovPause); } },
      resume: () => { if (state.screen === 'paused') { state.screen = 'playing'; showOverlay(null); } },
      restart: () => startLevel(state.levelNum, state.mode),
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('visibilitychange', onVisChange);
      },
      getState: () => state,
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { generateArrowLevel, solveArrowLevel, isLineClear, dailySeedFromDate, THEMES };
  } else {
    global.createNeonArrowEscapeGame = createNeonArrowEscapeGame;
  }
})(typeof window !== 'undefined' ? window : globalThis);
