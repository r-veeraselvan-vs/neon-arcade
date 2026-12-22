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

  const SHAPES = ['square', 'rect', 'tree', 'heart', 'house', 'cat', 'star', 'blocks'];
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const FIXED_DT = 1 / 60;

  const THEMES = {
    classic: { name: 'Classic', dark: false, bg: '#FFFFFF', dot: 'rgba(26,31,54,0.16)', line: '#111827', red: '#EF4444', glow: false },
    neon: { name: 'Neon', dark: true, bg: '#050816', dot: 'rgba(0,243,255,0.18)', line: '#00F3FF', red: '#FF2A85', glow: true },
    blue: { name: 'Blue', dark: false, bg: '#EFF6FF', dot: 'rgba(37,99,235,0.18)', line: '#1E3A8A', red: '#EF4444', glow: false },
    green: { name: 'Green', dark: false, bg: '#ECFDF5', dot: 'rgba(5,150,105,0.18)', line: '#065F46', red: '#EF4444', glow: false },
    dark: { name: 'Dark', dark: true, bg: '#0F172A', dot: 'rgba(148,163,184,0.2)', line: '#F8FAFC', red: '#FB7185', glow: false },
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
    if (shape === 'rect') return Math.abs(ny) <= 0.72;
    if (shape === 'heart') {
      const x = nx * 1.12;
      const y = -ny * 1.12 + 0.08;
      return Math.pow(x * x + y * y - 0.74, 3) - x * x * Math.pow(y, 3) <= 0;
    }
    if (shape === 'star') {
      const ang = Math.atan2(ny, nx) + Math.PI / 2;
      return Math.hypot(nx, ny) <= 0.54 + 0.4 * Math.cos(5 * ang);
    }
    if (shape === 'house') {
      if (ny < -0.1) return Math.abs(nx) <= (ny + 0.95) * 1.05;
      return Math.abs(nx) <= 0.76 && ny <= 0.88;
    }
    if (shape === 'tree') {
      if (ny > 0.52) return Math.abs(nx) <= 0.22;
      if (ny > 0) return Math.abs(nx) <= 0.86 * ((ny + 0.35) / 0.85);
      return Math.abs(nx) <= 0.65 * ((ny + 0.95) / 0.95);
    }
    if (shape === 'cat') {
      if (Math.hypot(nx, ny + 0.24) <= 0.52) return true;
      if (ny >= -0.88 && ny <= -0.35 && (Math.abs(nx + 0.35) <= 0.22 || Math.abs(nx - 0.35) <= 0.22)) return true;
      return Math.abs(nx) <= 0.58 && ny >= 0.12 && ny <= 0.86;
    }
    if (shape === 'blocks') {
      const mid = Math.floor(size / 2);
      return r !== mid && c !== mid;
    }
    return true;
  }

  function distanceToBlocker(hr, hc, dr, dc, size, occupiedSet, ownSet) {
    let r = hr + dr;
    let c = hc + dc;
    let dist = 1;
    while (r >= 0 && r < size && c >= 0 && c < size) {
      const k = `${r},${c}`;
      if (ownSet.has(k) || occupiedSet.has(k)) return dist;
      r += dr;
      c += dc;
      dist++;
    }
    return Infinity;
  }

  function generateArrowLevel(levelNum, customSeed) {
    const size = Math.min(30, 6 + Math.floor(((levelNum - 1) / 199) * 24));
    let shape = levelNum <= 3 ? 'square' : SHAPES[(levelNum - 1) % SHAPES.length];
    const seed = customSeed !== undefined ? customSeed >>> 0 : Math.imul(levelNum, 2654435761) >>> 0;
    const rng = createRng(seed);

    let validCells = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isInShape(r, c, size, shape)) validCells.push([r, c]);
      }
    }
    if (validCells.length < 20) {
      shape = 'square';
      validCells = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) validCells.push([r, c]);
      }
    }
    const validSet = new Set(validCells.map(([r, c]) => `${r},${c}`));
    const maxLen = Math.min(30, 5 + Math.floor(levelNum / 6));
    const occupied = new Set();
    const linesRev = [];

    let stagnant = 0;
    while (occupied.size < validCells.length && stagnant < validCells.length * 6) {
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

      let placed = false;
      for (const [dr, dc] of dirOrder) {
        const br = hr - dr;
        const bc = hc - dc;
        const bk = `${br},${bc}`;
        if (!validSet.has(bk) || occupied.has(bk)) continue;
        const desiredLen = 2 + Math.floor(rng() * Math.max(1, maxLen - 1));
        const path = [[hr, hc], [br, bc]];
        const pathSet = new Set([`${hr},${hc}`, bk]);
        let cr = br;
        let cc = bc;
        for (let step = 0; step < desiredLen - 2; step++) {
          const nbrs = [];
          for (const [ndr, ndc] of DIRS) {
            const nr = cr + ndr;
            const nc = cc + ndc;
            const k = `${nr},${nc}`;
            if (!validSet.has(k) || occupied.has(k) || pathSet.has(k)) continue;
            const onRay = (dr !== 0 && nc === hc && (nr - hr) * dr > 0) || (dc !== 0 && nr === hr && (nc - hc) * dc > 0);
            if (!onRay) nbrs.push([nr, nc]);
          }
          if (!nbrs.length) break;
          const [nr, nc] = nbrs[Math.floor(rng() * nbrs.length)];
          path.push([nr, nc]);
          pathSet.add(`${nr},${nc}`);
          cr = nr;
          cc = nc;
        }
        if (path.length >= 2 && distanceToBlocker(hr, hc, dr, dc, size, occupied, pathSet) === Infinity) {
          linesRev.push({ cells: path.slice().reverse(), dir: [dr, dc] });
          pathSet.forEach((k) => occupied.add(k));
          placed = true;
          stagnant = 0;
          break;
        }
      }
      if (!placed) stagnant++;
    }

    return { level: levelNum, seed, size, shape, lines: linesRev.slice().reverse() };
  }

  function blockerDistForLine(line, allLines, size) {
    const ownSet = new Set(line.cells.map(([r, c]) => `${r},${c}`));
    const occSet = new Set();
    for (const ln of allLines) {
      if (ln === line || ln.removed) continue;
      for (const [r, c] of ln.cells) occSet.add(`${r},${c}`);
    }
    const [hr, hc] = line.cells[line.cells.length - 1];
    const [dr, dc] = line.dir;
    return distanceToBlocker(hr, hc, dr, dc, size, occSet, ownSet);
  }

  function isLineClear(line, allLines, size) {
    return blockerDistForLine(line, allLines, size) === Infinity;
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
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      gain.gain.setValueAtTime(vol || 0.06, now);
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
      tap: () => tone(520, 0.05, 'sine', 0.05),
      whoosh: () => tone(440, 0.16, 'triangle', 0.06, 920),
      bump: () => tone(170, 0.15, 'sawtooth', 0.07, 95),
      lifeLost: () => tone(230, 0.2, 'sawtooth', 0.08, 105),
      win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.15, 'triangle', 0.08), i * 70)),
      lose: () => tone(210, 0.25, 'sawtooth', 0.07, 95),
    };
  }

  function createNeonArrowEscapeGame(container, options) {
    const opts = options || {};
    const audio = createAudioSynth();
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let unlocked = 1;
    let starsMap = {};
    let hintsLeft = 3;
    let themeKey = 'neon';
    try {
      const u = parseInt(localStorage.getItem(STORAGE_KEYS.unlocked) || '1', 10);
      if (!Number.isNaN(u) && u >= 1 && u <= 200) unlocked = u;
      starsMap = safeJsonParse(localStorage.getItem(STORAGE_KEYS.stars), {});
      const h = parseInt(localStorage.getItem(STORAGE_KEYS.hints) || '3', 10);
      if (!Number.isNaN(h) && h >= 0) hintsLeft = h;
      const migrated = localStorage.getItem('neonArrowEscape_themeMigratedV2');
      const t = localStorage.getItem(STORAGE_KEYS.theme);
      if (!migrated) {
        localStorage.setItem('neonArrowEscape_themeMigratedV2', '1');
        if (t === 'classic') {
          localStorage.setItem(STORAGE_KEYS.theme, 'neon');
        } else if (t && THEMES[t]) {
          themeKey = t;
        }
      } else if (t && THEMES[t]) {
        themeKey = t;
      }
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
      <div class="nae-phone-shell" id="nae-shell">
        <div class="nae-hud-row">
          <button type="button" class="nae-circle-btn" id="nae-btn-back" aria-label="Back to Menu">&lsaquo;</button>
          <div class="nae-pill" id="nae-level-pill" role="button" tabindex="0" title="Select Level">
            <span class="nae-pill-lbl" id="nae-mode-tag">Level</span>
            <span class="nae-pill-val" id="nae-lvl-val">1</span>
          </div>
          <div class="nae-pill">
            <div class="nae-lives-row" id="nae-lives-row" aria-label="Lives">
              <span class="nae-life-arrow">&#9650;</span>
              <span class="nae-life-arrow">&#9650;</span>
              <span class="nae-life-arrow">&#9650;</span>
            </div>
          </div>
          <div class="nae-pill nae-prog-pill">
            <div class="nae-prog-top"><span>Clear</span><span id="nae-prog-pct">0%</span></div>
            <div class="nae-prog-track"><div class="nae-prog-fill" id="nae-prog-fill"></div></div>
          </div>
          <button type="button" class="nae-circle-btn" id="nae-btn-restart" aria-label="Restart Level">&#8635;</button>
        </div>

        <div class="nae-stage">
          <canvas class="nae-canvas" id="nae-canvas" width="480" height="480" aria-label="Arrow Maze Board"></canvas>
          <button type="button" class="nae-fit-btn" id="nae-btn-fit" hidden>Fit</button>

          <div class="nae-overlay" id="nae-ov-menu">
            <div class="nae-card">
              <h3>Neon Arrow Escape</h3>
              <p>Tap any arrow-line to slide it off the board. Avoid collisions across 200 dense mazes.</p>
              <div class="nae-stack">
                <button type="button" class="nae-cta" id="nae-play">Play Level ${unlocked}</button>
                <button type="button" class="nae-cta-sec" id="nae-daily">Daily Puzzle (${getTodayKey()})</button>
                <button type="button" class="nae-cta-sec" id="nae-relax">Relax Mode (No Lives)</button>
                <button type="button" class="nae-cta-sec" id="nae-open-levels">All 200 Levels</button>
                <button type="button" class="nae-cta-sec" id="nae-btn-sound" aria-pressed="true">🔊 Sound: On</button>
              </div>
            </div>
          </div>

          <div class="nae-overlay" id="nae-ov-levels">
            <div class="nae-card">
              <h3>Select Level (1–200)</h3>
              <div class="nae-levels-grid" id="nae-levels-grid"></div>
              <button type="button" class="nae-cta-sec" id="nae-close-levels">Back</button>
            </div>
          </div>

          <div class="nae-overlay" id="nae-ov-theme">
            <div class="nae-card">
              <h3>Board Theme</h3>
              <div class="nae-theme-grid" id="nae-theme-grid"></div>
              <button type="button" class="nae-cta-sec" id="nae-close-theme">Done</button>
            </div>
          </div>

          <div class="nae-overlay" id="nae-ov-win">
            <div class="nae-card">
              <h3>Level Complete</h3>
              <div class="nae-stars" id="nae-win-stars">&#9733;&#9733;&#9733;</div>
              <p id="nae-win-msg">Well done! Board 100% cleared.</p>
              <div class="nae-stack">
                <button type="button" class="nae-cta" id="nae-next-lvl">Next Level</button>
                <button type="button" class="nae-cta-sec" id="nae-win-replay">Replay</button>
              </div>
            </div>
          </div>

          <div class="nae-overlay" id="nae-ov-lose">
            <div class="nae-card">
              <h3>Out of Lives</h3>
              <p>A blocked arrow bounced back and cost your last life.</p>
              <div class="nae-stack">
                <button type="button" class="nae-cta" id="nae-retry">Retry</button>
                <button type="button" class="nae-cta-sec" id="nae-lose-menu">Levels</button>
              </div>
            </div>
          </div>
        </div>

        <div class="nae-bottom-dock">
          <button type="button" class="nae-dock-btn" id="nae-btn-palette" aria-label="Change Theme">&#127912;</button>
          <button type="button" class="nae-dock-btn" id="nae-btn-hint" aria-label="Hint">&#128161;<span class="nae-hint-badge" id="nae-hint-cnt">${hintsLeft}</span></button>
        </div>
      </div>
    `;

    const shell = container.querySelector('#nae-shell');
    const canvas = container.querySelector('#nae-canvas');
    const ctx = canvas.getContext('2d');
    const els = {
      modeTag: container.querySelector('#nae-mode-tag'),
      lvlVal: container.querySelector('#nae-lvl-val'),
      livesRow: container.querySelector('#nae-lives-row'),
      progPct: container.querySelector('#nae-prog-pct'),
      progFill: container.querySelector('#nae-prog-fill'),
      fitBtn: container.querySelector('#nae-btn-fit'),
      hintBtn: container.querySelector('#nae-btn-hint'),
      hintCnt: container.querySelector('#nae-hint-cnt'),
      soundBtn: container.querySelector('#nae-btn-sound'),
      levelsGrid: container.querySelector('#nae-levels-grid'),
      themeGrid: container.querySelector('#nae-theme-grid'),
      winStars: container.querySelector('#nae-win-stars'),
      winMsg: container.querySelector('#nae-win-msg'),
      nextBtn: container.querySelector('#nae-next-lvl'),
      ovMenu: container.querySelector('#nae-ov-menu'),
      ovLevels: container.querySelector('#nae-ov-levels'),
      ovTheme: container.querySelector('#nae-ov-theme'),
      ovWin: container.querySelector('#nae-ov-win'),
      ovLose: container.querySelector('#nae-ov-lose'),
    };

    let cachedLevels = null;
    fetch('levels.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length >= 200) cachedLevels = data;
      })
      .catch(() => {});

    let state = {
      screen: 'playing', // menu | playing | paused | win | lose
      mode: 'levels', // levels | daily | relax
      levelNum: unlocked,
      size: 6,
      shape: 'square',
      lines: [],
      totalCells: 0,
      clearedCells: 0,
      lives: 3,
      hintLineIdx: -1,
      hintTimer: 0,
      tutorialIdx: -1,
      focusLineIdx: -1,
      zoom: 1,
      panX: 0,
      panY: 0,
      shake: 0,
      confetti: [],
      pulseT: 0,
      destroyed: false,
    };

    function applyShellTheme() {
      const th = THEMES[themeKey] || THEMES.neon;
      shell.classList.toggle('is-dark-shell', Boolean(th.dark));
      shell.classList.toggle('is-light-shell', !th.dark);
    }

    function showOverlay(ov) {
      [els.ovMenu, els.ovLevels, els.ovTheme, els.ovWin, els.ovLose].forEach((el) => el.classList.toggle('active', el === ov));
    }

    function syncSoundBtn() {
      const on = audio.isEnabled();
      els.soundBtn.setAttribute('aria-pressed', String(on));
      els.soundBtn.textContent = on ? '🔊 Sound: On' : '🔇 Sound: Muted';
    }

    function fitBoard() {
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
      els.fitBtn.hidden = true;
    }

    function updateHud() {
      const pct = state.totalCells > 0 ? Math.round((state.clearedCells / state.totalCells) * 100) : 0;
      els.modeTag.textContent = state.mode === 'daily' ? 'Daily' : state.mode === 'relax' ? 'Relax' : 'Level';
      els.lvlVal.textContent = String(state.levelNum);
      els.progPct.textContent = `${pct}%`;
      els.progFill.style.width = `${pct}%`;
      els.hintCnt.textContent = String(hintsLeft);
      els.hintBtn.disabled = state.screen !== 'playing' || hintsLeft <= 0;

      if (state.mode === 'relax') {
        els.livesRow.innerHTML = '<span class="nae-life-arrow" style="color:var(--blue);font-size:1.05rem;">&infin;</span>';
      } else {
        els.livesRow.innerHTML = [0, 1, 2]
          .map((idx) => `<span class="nae-life-arrow${idx >= state.lives ? ' is-lost' : ''}">&#9650;</span>`)
          .join('');
      }
      els.livesRow.style.opacity = '1';
    }

    function startLevel(num, mode) {
      state.mode = mode || 'levels';
      state.levelNum = num;
      let lvlData;
      if (state.mode === 'daily') {
        lvlData = generateArrowLevel(24, dailySeedFromDate(getTodayKey()));
      } else if (state.mode === 'levels' && cachedLevels && cachedLevels[num - 1]) {
        lvlData = cachedLevels[num - 1];
      } else {
        lvlData = generateArrowLevel(num);
      }

      state.size = lvlData.size;
      state.shape = lvlData.shape;
      state.lines = lvlData.lines.map((ln, idx) => ({
        id: idx,
        cells: ln.cells.map(([r, c]) => [r, c]),
        dir: ln.dir.slice(),
        removed: false,
        exiting: false,
        exitDist: 0,
        bumpPhase: 0,
        bumpMax: 0,
      }));
      state.totalCells = state.lines.reduce((s, ln) => s + ln.cells.length, 0);
      state.clearedCells = 0;
      state.lives = 3;
      state.hintLineIdx = -1;
      state.hintTimer = 0;
      state.focusLineIdx = -1;
      state.confetti = [];
      state.screen = 'playing';
      // Level 1 tutorial hand pointer on first free line
      state.tutorialIdx = num === 1 && state.mode === 'levels'
        ? state.lines.findIndex((ln) => isLineClear(ln, state.lines, state.size))
        : -1;
      fitBoard();
      showOverlay(null);
      updateHud();
    }

    function triggerLine(idx) {
      if (state.screen !== 'playing') return;
      const ln = state.lines[idx];
      if (!ln || ln.removed || ln.exiting || ln.bumpPhase > 0) return;

      audio.tap();
      state.tutorialIdx = -1;
      const blocker = blockerDistForLine(ln, state.lines, state.size);

      if (blocker === Infinity) {
        ln.exiting = true;
        ln.exitDist = 0;
        state.hintLineIdx = -1;
        state.hintTimer = 0;
        audio.whoosh();
      } else {
        ln.bumpPhase = 1;
        ln.bumpMax = Math.max(0.35, blocker - 0.35);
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
        if (state.levelNum === unlocked && unlocked < 200) unlocked++;
        if (state.levelNum % 3 === 0) hintsLeft = Math.min(9, hintsLeft + 1);
        saveData();
      } else if (state.mode === 'daily') {
        try {
          localStorage.setItem(STORAGE_KEYS.dailyDone, getTodayKey());
        } catch (_) {}
      }
      if (!reducedMotion) {
        const cols = ['#EF4444', '#F59E0B', '#22C55E', '#2563EB', '#A855F7'];
        for (let i = 0; i < 40; i++) {
          state.confetti.push({
            x: 240 + (Math.random() - 0.5) * 180,
            y: 220,
            vx: (Math.random() - 0.5) * 260,
            vy: -130 - Math.random() * 180,
            color: cols[i % cols.length],
            life: 1.4,
          });
        }
      }
      els.winStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      els.winMsg.textContent = state.mode === 'relax' ? 'Relax stage cleared!' : `Board 100% cleared with ${state.lives} lives left!`;
      els.nextBtn.textContent = state.mode === 'daily' ? 'Play Endless' : `Level ${Math.min(200, state.levelNum + 1)}`;
      if (opts.onGameOver) opts.onGameOver({ won: true, level: state.levelNum, stars });
      if (opts.onScoreChange) opts.onScoreChange(state.levelNum);
      updateHud();
      showOverlay(els.ovWin);
    }

    function update(dt) {
      state.pulseT += dt * 4;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 4.5);
      if (state.hintTimer > 0) {
        state.hintTimer -= dt;
        if (state.hintTimer <= 0) state.hintLineIdx = -1;
      }

      let newlyWon = false;
      for (const ln of state.lines) {
        if (ln.bumpPhase > 0) {
          ln.bumpPhase = Math.max(0, ln.bumpPhase - dt * 3.8);
        }
        if (ln.exiting && !ln.removed) {
          const speedCellsPerSec = Math.max(18, (ln.cells.length + state.size) * 2.6);
          ln.exitDist += dt * speedCellsPerSec;
          if (ln.exitDist >= ln.cells.length + state.size + 1) {
            ln.removed = true;
            ln.exiting = false;
            state.clearedCells += ln.cells.length;
            updateHud();
            if (state.lines.every((x) => x.removed)) newlyWon = true;
          }
        }
      }
      if (newlyWon && state.screen === 'playing') handleWin();

      for (let i = state.confetti.length - 1; i >= 0; i--) {
        const cf = state.confetti[i];
        cf.x += cf.vx * dt;
        cf.y += cf.vy * dt;
        cf.vy += 360 * dt;
        cf.life -= dt;
        if (cf.life <= 0) state.confetti.splice(i, 1);
      }
    }

    // Build snake-like points along the line's own path + exit ray
    function getSnakePoints(ln, advanceCells, cellPx, pad) {
      const cells = ln.cells;
      const k = cells.length;
      const [dr, dc] = ln.dir;
      const whole = Math.floor(advanceCells);
      const frac = advanceCells - whole;

      function posAt(idx) {
        if (idx < k) {
          const [r, c] = cells[idx];
          return { x: pad + (c + 0.5) * cellPx, y: pad + (r + 0.5) * cellPx };
        }
        const extra = idx - (k - 1);
        const [hr, hc] = cells[k - 1];
        return { x: pad + (hc + extra * dc + 0.5) * cellPx, y: pad + (hr + extra * dr + 0.5) * cellPx };
      }

      const pts = [];
      // Tail interpolated point
      const tA = posAt(whole);
      const tB = posAt(whole + 1);
      pts.push({ x: tA.x + (tB.x - tA.x) * frac, y: tA.y + (tB.y - tA.y) * frac });
      for (let i = whole + 1; i <= whole + k - 1; i++) {
        pts.push(posAt(i));
      }
      const hA = posAt(whole + k - 1);
      const hB = posAt(whole + k);
      pts.push({ x: hA.x + (hB.x - hA.x) * frac, y: hA.y + (hB.y - hA.y) * frac });
      return pts;
    }

    function draw() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(300, Math.round(rect.width * dpr));
      const targetH = Math.max(300, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const W = 480;
      const th = THEMES[themeKey] || THEMES.neon;
      ctx.save();
      ctx.scale(targetW / W, targetH / W);
      ctx.fillStyle = th.bg;
      ctx.fillRect(0, 0, W, W);

      ctx.translate(W / 2 + state.panX, W / 2 + state.panY);
      ctx.scale(state.zoom, state.zoom);
      ctx.translate(-W / 2, -W / 2);

      if (state.shake > 0 && !reducedMotion) {
        ctx.translate((Math.random() - 0.5) * 6 * state.shake, (Math.random() - 0.5) * 5 * state.shake);
      }

      const pad = 20;
      const cellPx = (W - pad * 2) / state.size;

      // Subtle light gray-blue dot grid
      ctx.fillStyle = th.dot;
      for (let r = 0; r < state.size; r++) {
        for (let c = 0; c < state.size; c++) {
          if (!isInShape(r, c, state.size, state.shape)) continue;
          ctx.beginPath();
          ctx.arc(pad + (c + 0.5) * cellPx, pad + (r + 0.5) * cellPx, Math.max(1, cellPx * 0.06), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Crisp neon lines scaled with grid, sharp 90-deg corners, coaxial intact arrowheads
      const strokeW = Math.max(1.8, Math.min(3.5, cellPx * 0.16));
      const headSize = Math.max(4.5, strokeW * 2.25);

      state.lines.forEach((ln, idx) => {
        if (ln.removed) return;
        const adv = ln.exiting ? ln.exitDist : ln.bumpPhase > 0 ? Math.sin(ln.bumpPhase * Math.PI) * ln.bumpMax : 0;
        const pts = adv > 0
          ? getSnakePoints(ln, adv, cellPx, pad)
          : ln.cells.map(([r, c]) => ({ x: pad + (c + 0.5) * cellPx, y: pad + (r + 0.5) * cellPx }));

        const isRed = ln.exiting || ln.bumpPhase > 0 || idx === state.hintLineIdx;
        const col = isRed ? th.red : th.line;

        ctx.save();
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        ctx.lineWidth = strokeW;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'miter';
        if (th.glow) {
          ctx.shadowColor = col;
          ctx.shadowBlur = 10;
        }

        const tip = pts[pts.length - 1];
        const [dr, dc] = ln.dir;
        const prevPt = pts.length >= 2 ? pts[pts.length - 2] : null;
        const segLen = prevPt ? Math.hypot(tip.x - prevPt.x, tip.y - prevPt.y) : 0;
        const trim = segLen > headSize * 0.5 ? headSize * 0.3 : 0;

        ctx.beginPath();
        pts.forEach((p, i) => {
          if (i === 0) {
            ctx.moveTo(p.x, p.y);
          } else if (i === pts.length - 1 && trim > 0) {
            ctx.lineTo(p.x - dc * trim, p.y - dr * trim);
          } else {
            ctx.lineTo(p.x, p.y);
          }
        });
        ctx.stroke();

        // Coaxial symmetric triangle arrowhead joined cleanly to the final segment
        const tipX = tip.x + dc * (headSize * 0.72);
        const tipY = tip.y + dr * (headSize * 0.72);
        const baseX = tip.x - dc * (headSize * 0.42);
        const baseY = tip.y - dr * (headSize * 0.42);
        const wing = headSize * 0.62;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(baseX - dr * wing, baseY + dc * wing);
        ctx.lineTo(baseX + dr * wing, baseY - dc * wing);
        ctx.closePath();
        ctx.fill();

        if (idx === state.focusLineIdx) {
          ctx.strokeStyle = th.red;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, headSize * 1.4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Tutorial hand pointer on Level 1 or active Hint
      const handIdx = state.hintLineIdx !== -1 ? state.hintLineIdx : state.tutorialIdx;
      if (handIdx !== -1 && state.lines[handIdx] && !state.lines[handIdx].removed) {
        const [hr, hc] = state.lines[handIdx].cells[state.lines[handIdx].cells.length - 1];
        const hx = pad + (hc + 0.5) * cellPx;
        const hy = pad + (hr + 0.5) * cellPx + Math.sin(state.pulseT) * 5;
        ctx.font = '24px system-ui, sans-serif';
        ctx.fillText('👆', hx - 6, hy + 24);
      }

      state.confetti.forEach((cf) => {
        ctx.globalAlpha = Math.max(0, cf.life);
        ctx.fillStyle = cf.color;
        ctx.fillRect(cf.x, cf.y, 6, 6);
        ctx.globalAlpha = 1;
      });
      ctx.restore();
    }

    function findHitLine(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const cx = ((clientX - rect.left) / rect.width) * 480;
      const cy = ((clientY - rect.top) / rect.height) * 480;
      const bx = (cx - 240 - state.panX) / state.zoom + 240;
      const by = (cy - 240 - state.panY) / state.zoom + 240;
      const pad = 20;
      const cellPx = (480 - pad * 2) / state.size;
      const hitDist = Math.max(16, cellPx * 0.68);

      let bestIdx = -1;
      let bestD = Infinity;
      state.lines.forEach((ln, idx) => {
        if (ln.removed || ln.exiting) return;
        for (const [r, c] of ln.cells) {
          const px = pad + (c + 0.5) * cellPx;
          const py = pad + (r + 0.5) * cellPx;
          const d = Math.hypot(bx - px, by - py);
          if (d <= hitDist && d < bestD) {
            bestD = d;
            bestIdx = idx;
          }
        }
      });
      return bestIdx;
    }

    // Pointer / Pinch-Zoom / Pan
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
      state.zoom = Math.max(0.85, Math.min(3, state.zoom + (e.deltaY < 0 ? 0.15 : -0.15)));
      els.fitBtn.hidden = Math.abs(state.zoom - 1) < 0.05;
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
        state.zoom = Math.max(0.85, Math.min(3, pinchZoom0 * (d / pinchDist0)));
        els.fitBtn.hidden = Math.abs(state.zoom - 1) < 0.05;
      }
    }, { passive: true });

    function renderLevelsGrid() {
      els.levelsGrid.innerHTML = '';
      for (let i = 1; i <= 200; i++) {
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

    function renderThemesGrid() {
      els.themeGrid.innerHTML = '';
      Object.keys(THEMES).forEach((k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = themeKey === k ? 'nae-cta' : 'nae-cta-sec';
        b.textContent = THEMES[k].name;
        b.addEventListener('click', () => {
          themeKey = k;
          applyShellTheme();
          saveData();
          renderThemesGrid();
        });
        els.themeGrid.appendChild(b);
      });
    }

    function useHint() {
      if (state.screen !== 'playing' || hintsLeft <= 0) return;
      const idx = state.lines.findIndex((ln) => !ln.removed && !ln.exiting && isLineClear(ln, state.lines, state.size));
      if (idx === -1) return;
      hintsLeft--;
      state.hintLineIdx = idx;
      state.hintTimer = 2.0;
      saveData();
      updateHud();
    }

    container.querySelector('#nae-btn-back').addEventListener('click', () => {
      state.screen = 'menu';
      showOverlay(els.ovMenu);
    });
    container.querySelector('#nae-level-pill').addEventListener('click', () => {
      renderLevelsGrid();
      showOverlay(els.ovLevels);
    });
    container.querySelector('#nae-btn-restart').addEventListener('click', () => startLevel(state.levelNum, state.mode));
    container.querySelector('#nae-btn-fit').addEventListener('click', fitBoard);
    container.querySelector('#nae-play').addEventListener('click', () => startLevel(unlocked, 'levels'));
    container.querySelector('#nae-daily').addEventListener('click', () => startLevel(24, 'daily'));
    container.querySelector('#nae-relax').addEventListener('click', () => startLevel(1, 'relax'));
    container.querySelector('#nae-open-levels').addEventListener('click', () => { renderLevelsGrid(); showOverlay(els.ovLevels); });
    container.querySelector('#nae-close-levels').addEventListener('click', () => showOverlay(state.screen === 'playing' ? null : els.ovMenu));
    container.querySelector('#nae-btn-palette').addEventListener('click', () => { renderThemesGrid(); showOverlay(els.ovTheme); });
    container.querySelector('#nae-close-theme').addEventListener('click', () => showOverlay(state.screen === 'playing' ? null : els.ovMenu));
    els.soundBtn.addEventListener('click', () => { audio.toggle(); syncSoundBtn(); });
    container.querySelector('#nae-retry').addEventListener('click', () => startLevel(state.levelNum, state.mode));
    container.querySelector('#nae-lose-menu').addEventListener('click', () => { renderLevelsGrid(); showOverlay(els.ovLevels); });
    container.querySelector('#nae-win-replay').addEventListener('click', () => startLevel(state.levelNum, state.mode));
    els.nextBtn.addEventListener('click', () => startLevel(state.mode === 'daily' ? 1 : Math.min(200, state.levelNum + 1), state.mode === 'daily' ? 'relax' : state.mode));
    els.hintBtn.addEventListener('click', useHint);

    function onKeyDown(e) {
      if (state.screen !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'h') useHint();
      else if (k === 'r') startLevel(state.levelNum, state.mode);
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
      if (document.hidden && state.screen === 'playing') { state.screen = 'paused'; showOverlay(els.ovMenu); }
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

    applyShellTheme();
    syncSoundBtn();
    startLevel(unlocked, 'levels'); // Start directly on Level 1 (with tutorial hand) like reference
    rafId = requestAnimationFrame(loop);

    return {
      start: () => startLevel(unlocked, 'levels'),
      pause: () => { if (state.screen === 'playing') { state.screen = 'paused'; showOverlay(els.ovMenu); } },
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
