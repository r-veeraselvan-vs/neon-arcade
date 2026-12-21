(function () {
  "use strict";

  var GRID = 8;
  var STORAGE_KEY = "jewelMash_state";
  var MAX_PARTICLES = 180;

  var GEMS = [
    { id: 0, name: "Cyan", fill: "#00f3ff", dark: "#064e63", shape: "diamond" },
    { id: 1, name: "Magenta", fill: "#ff2a85", dark: "#6b0d38", shape: "hexagon" },
    { id: 2, name: "Lime", fill: "#22c55e", dark: "#0d4a26", shape: "triangle" },
    { id: 3, name: "Yellow", fill: "#facc15", dark: "#5c4806", shape: "circle" },
    { id: 4, name: "Purple", fill: "#b026ff", dark: "#440b6b", shape: "square" },
    { id: 5, name: "Orange", fill: "#f97316", dark: "#612505", shape: "star" },
    { id: 6, name: "Blue", fill: "#3b82f6", dark: "#112f66", shape: "pentagon" }
  ];

  function buildLevels() {
    var list = [];
    var goalCycle = ["score", "color", "crystal", "orb"];
    for (var i = 1; i <= 30; i++) {
      var goalType = i === 1 ? "score" : goalCycle[(i - 1) % goalCycle.length];
      var gemTypes = i >= 16 ? 7 : 6;
      var moves = Math.max(16, 26 - Math.floor((i - 1) / 5));
      var targetScore = 1500 + (i - 1) * 420;
      var targetColor = (i - 1) % 6;
      var targetCount = goalType === "color" ? 18 + Math.floor(i * 1.1) : goalType === "orb" ? Math.min(6, 2 + Math.floor(i / 6)) : 0;
      var crystalCount = goalType === "crystal" ? Math.min(20, 8 + Math.floor(i * 0.6)) : 0;
      list.push({
        level: i,
        goalType: goalType,
        gemTypes: gemTypes,
        moves: moves,
        targetScore: targetScore,
        targetColor: targetColor,
        targetCount: targetCount,
        crystalCount: crystalCount
      });
    }
    return list;
  }

  var LEVELS = buildLevels();

  function todayKey() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function hashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      var t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function defaultState() {
    return {
      bestScore: 0,
      highestLevel: 1,
      stars: {},
      endlessBest: 0,
      dailyResults: {},
      soundEnabled: true,
      volume: 0.7
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaultState();
      var s = defaultState();
      s.bestScore = Number.isFinite(parsed.bestScore) && parsed.bestScore >= 0 ? Math.floor(parsed.bestScore) : 0;
      s.highestLevel = Number.isFinite(parsed.highestLevel) && parsed.highestLevel >= 1 && parsed.highestLevel <= 30
        ? Math.floor(parsed.highestLevel) : 1;
      s.endlessBest = Number.isFinite(parsed.endlessBest) && parsed.endlessBest >= 0 ? Math.floor(parsed.endlessBest) : 0;
      s.soundEnabled = typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true;
      s.volume = Number.isFinite(parsed.volume) && parsed.volume >= 0 && parsed.volume <= 1 ? parsed.volume : 0.7;
      if (parsed.stars && typeof parsed.stars === "object" && !Array.isArray(parsed.stars)) {
        Object.keys(parsed.stars).forEach(function (k) {
          var v = parsed.stars[k];
          if (Number.isFinite(v) && v >= 0 && v <= 3) s.stars[k] = Math.floor(v);
        });
      }
      if (parsed.dailyResults && typeof parsed.dailyResults === "object" && !Array.isArray(parsed.dailyResults)) {
        s.dailyResults = parsed.dailyResults;
      }
      return s;
    } catch (e) {
      return defaultState();
    }
  }

  function saveState(st) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (e) {
      /* Ignore storage quota errors */
    }
  }

  function AudioEngine(getState, isPaused) {
    this.ctx = null;
    this.getState = getState;
    this.isPaused = isPaused;
  }

  AudioEngine.prototype.unlock = function () {
    var st = this.getState();
    if (!st.soundEnabled) return;
    try {
      if (!this.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
    } catch (e) {}
  };

  AudioEngine.prototype.tone = function (f1, f2, dur, type, scale) {
    var st = this.getState();
    if (!st.soundEnabled || this.isPaused() || !this.ctx || this.ctx.state !== "running") return;
    try {
      var now = this.ctx.currentTime;
      var osc = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(f1, now);
      if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      var v = Math.max(0.01, Math.min(1, st.volume) * (scale || 0.2));
      g.gain.setValueAtTime(v, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch (e) {}
  };

  AudioEngine.prototype.click = function () { this.tone(560, 720, 0.06, "triangle", 0.14); };
  AudioEngine.prototype.swap = function () { this.tone(380, 520, 0.09, "sine", 0.15); };
  AudioEngine.prototype.invalid = function () { this.tone(240, 150, 0.14, "sawtooth", 0.14); };
  AudioEngine.prototype.match = function (cascade) {
    var f = Math.min(1100, 340 + cascade * 110);
    this.tone(f, f * 1.35, 0.16, "triangle", 0.2);
  };
  AudioEngine.prototype.special = function () { this.tone(520, 1080, 0.22, "sawtooth", 0.16); };
  AudioEngine.prototype.line = function () { this.tone(720, 260, 0.22, "triangle", 0.22); };
  AudioEngine.prototype.blast = function () { this.tone(170, 48, 0.3, "sawtooth", 0.26); };
  AudioEngine.prototype.prism = function () { this.tone(340, 1320, 0.36, "triangle", 0.25); };
  AudioEngine.prototype.lowMoves = function () { this.tone(220, 175, 0.14, "square", 0.12); };
  AudioEngine.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 1.03, 0.16, "triangle", 0.2); }, i * 90);
    });
  };
  AudioEngine.prototype.gameOver = function () {
    var self = this;
    [340, 260, 190].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 0.85, 0.2, "sawtooth", 0.16); }, i * 120);
    });
  };

  function createJewelMashGame(container, options) {
    var opts = options || {};
    var state = loadState();
    var mode = "level"; // level | endless | daily
    var currentLevel = Math.min(30, Math.max(1, state.highestLevel || 1));
    var rng = Math.random;

    var gemTypesCount = 6;
    var goalType = "score";
    var targetScore = 1500;
    var targetColor = 0;
    var targetCount = 0;
    var goalProgress = 0;
    var movesLeft = 26;
    var timerLeft = 90;
    var shufflesLeft = 2;
    var score = 0;

    var screenState = "start"; // start | levels | playing | paused | win | gameover | howto
    var isBusy = false;
    var grid = [];
    var crystals = [];
    var selectedCell = null;
    var focusCell = { r: 3, c: 3 };
    var keyboardActive = false;
    var hintPair = null;

    var dragStart = null;
    var particles = [];
    var effects = []; // { type: 'streakH'|'streakV'|'ring', ... }
    var floatingTexts = [];
    var shakeTimer = 0;
    var shakeIntensity = 0;
    var timers = [];
    var rafId = null;
    var lastFrame = performance.now();
    var destroyed = false;

    var audio = new AudioEngine(function () { return state; }, function () { return screenState === "paused"; });

    container.innerHTML = [
      '<div class="jm-shell">',
      '  <div class="jm-hud">',
      '    <div class="jm-hud-top">',
      '      <div class="jm-title-group">',
      '        <span class="jm-badge" id="jm-mode-badge">LEVEL 1</span>',
      '        <span class="jm-game-name">JEWEL MASH</span>',
      '      </div>',
      '      <div class="jm-hud-actions">',
      '        <button type="button" class="jm-icon-btn" id="jm-sound-btn" aria-label="Toggle sound">🔊 Sound</button>',
      '        <button type="button" class="jm-icon-btn" id="jm-restart-btn" aria-label="Restart">↻</button>',
      '        <button type="button" class="jm-icon-btn" id="jm-exit-btn" aria-label="Exit to arcade">Exit</button>',
      '      </div>',
      '    </div>',
      '    <div class="jm-stats">',
      '      <div class="jm-stat"><span class="jm-stat-label">Mode</span><span class="jm-stat-val" id="jm-level-val">L1</span></div>',
      '      <div class="jm-stat"><span class="jm-stat-label">Score</span><span class="jm-stat-val" id="jm-score-val">0</span></div>',
      '      <div class="jm-stat"><span class="jm-stat-label">Best</span><span class="jm-stat-val" id="jm-best-val">0</span></div>',
      '      <div class="jm-stat" id="jm-moves-box"><span class="jm-stat-label" id="jm-moves-label">Moves</span><span class="jm-stat-val" id="jm-moves-val">26</span></div>',
      '    </div>',
      '    <div class="jm-progress-wrap">',
      '      <div class="jm-progress-meta"><span id="jm-goal-label">Target: 1500</span><span id="jm-pct-label">0%</span></div>',
      '      <div class="jm-progress-bar"><div class="jm-progress-fill" id="jm-progress-fill"></div></div>',
      '    </div>',
      '  </div>',
      '  <div class="jm-board-stage">',
      '    <canvas class="jm-canvas" id="jm-canvas" aria-label="Jewel Mash 8x8 gem board"></canvas>',
      '    <div class="jm-overlay" id="jm-overlay">',
      '      <div class="jm-modal" id="jm-modal"></div>',
      '    </div>',
      '  </div>',
      '  <div class="jm-controls">',
      '    <button type="button" class="jm-ctrl-btn" id="jm-hint-btn">💡 Hint</button>',
      '    <button type="button" class="jm-ctrl-btn" id="jm-shuffle-btn">🔀 Shuffle (2)</button>',
      '    <button type="button" class="jm-ctrl-btn" id="jm-pause-btn">⏸ Pause</button>',
      '  </div>',
      '</div>'
    ].join("\n");

    var els = {
      modeBadge: container.querySelector("#jm-mode-badge"),
      soundBtn: container.querySelector("#jm-sound-btn"),
      restartBtn: container.querySelector("#jm-restart-btn"),
      exitBtn: container.querySelector("#jm-exit-btn"),
      levelVal: container.querySelector("#jm-level-val"),
      scoreVal: container.querySelector("#jm-score-val"),
      bestVal: container.querySelector("#jm-best-val"),
      movesBox: container.querySelector("#jm-moves-box"),
      movesLabel: container.querySelector("#jm-moves-label"),
      movesVal: container.querySelector("#jm-moves-val"),
      goalLabel: container.querySelector("#jm-goal-label"),
      pctLabel: container.querySelector("#jm-pct-label"),
      progressFill: container.querySelector("#jm-progress-fill"),
      canvas: container.querySelector("#jm-canvas"),
      overlay: container.querySelector("#jm-overlay"),
      modal: container.querySelector("#jm-modal"),
      hintBtn: container.querySelector("#jm-hint-btn"),
      shuffleBtn: container.querySelector("#jm-shuffle-btn"),
      pauseBtn: container.querySelector("#jm-pause-btn")
    };

    var ctx = els.canvas.getContext("2d");

    function schedule(fn, ms) {
      var id = window.setTimeout(function () {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
      return id;
    }

    function clearTimers() {
      for (var i = 0; i < timers.length; i++) window.clearTimeout(timers[i]);
      timers = [];
    }

    function updateSoundBtn() {
      els.soundBtn.textContent = state.soundEnabled ? "🔊 Sound" : "🔇 Muted";
      els.soundBtn.setAttribute("aria-pressed", state.soundEnabled ? "true" : "false");
    }

    function countRemainingCrystals() {
      var c = 0;
      for (var r = 0; r < GRID; r++) {
        for (var col = 0; col < GRID; col++) {
          if (crystals[r] && crystals[r][col]) c++;
        }
      }
      return c;
    }

    function updateHud() {
      els.scoreVal.textContent = String(score);
      if (mode === "endless") {
        els.modeBadge.textContent = "ENDLESS 90s";
        els.levelVal.textContent = "90s";
        els.bestVal.textContent = String(state.endlessBest);
        els.movesLabel.textContent = "Time";
        els.movesVal.textContent = Math.ceil(timerLeft) + "s";
        els.movesBox.classList.toggle("jm-stat--danger", timerLeft <= 15 && timerLeft > 0);
        els.goalLabel.textContent = "Score as high as you can!";
        var epct = Math.min(100, Math.round((timerLeft / 90) * 100));
        els.pctLabel.textContent = epct + "%";
        els.progressFill.style.width = epct + "%";
      } else {
        els.modeBadge.textContent = mode === "daily" ? "DAILY" : "LEVEL " + currentLevel;
        els.levelVal.textContent = mode === "daily" ? "DAY" : "L" + currentLevel;
        els.bestVal.textContent = String(state.bestScore);
        els.movesLabel.textContent = "Moves";
        els.movesVal.textContent = String(movesLeft);
        els.movesBox.classList.toggle("jm-stat--danger", movesLeft <= 5 && movesLeft > 0);

        var pct = 0;
        if (goalType === "score") {
          els.goalLabel.textContent = "Target Score: " + targetScore;
          pct = Math.min(100, Math.round((score / targetScore) * 100));
        } else if (goalType === "color") {
          els.goalLabel.textContent = "Clear " + GEMS[targetColor].name + " Gems: " + Math.min(goalProgress, targetCount) + "/" + targetCount;
          pct = Math.min(100, Math.round((goalProgress / targetCount) * 100));
        } else if (goalType === "crystal") {
          var rem = countRemainingCrystals();
          var done = Math.max(0, targetCount - rem);
          els.goalLabel.textContent = "Break Crystal Tiles: " + done + "/" + targetCount;
          pct = targetCount > 0 ? Math.min(100, Math.round((done / targetCount) * 100)) : 100;
        } else if (goalType === "orb") {
          els.goalLabel.textContent = "Drop Crystal Orbs: " + Math.min(goalProgress, targetCount) + "/" + targetCount;
          pct = Math.min(100, Math.round((goalProgress / targetCount) * 100));
        }
        els.pctLabel.textContent = pct + "%";
        els.progressFill.style.width = pct + "%";
      }

      els.shuffleBtn.textContent = "🔀 Shuffle (" + shufflesLeft + ")";
      els.shuffleBtn.disabled = shufflesLeft <= 0 || screenState !== "playing" || isBusy;
      els.hintBtn.disabled = screenState !== "playing" || isBusy;
      els.pauseBtn.disabled = screenState !== "playing" && screenState !== "paused";
      updateSoundBtn();
    }

    function makeGem(r, c, color, special, isOrb) {
      return {
        color: color,
        special: special || null, // null | lineH | lineV | blast | prism
        isOrb: !!isOrb,
        drawX: c,
        drawY: r,
        pulse: rng() * Math.PI * 2
      };
    }

    function initBoard() {
      grid = [];
      crystals = [];
      for (var r = 0; r < GRID; r++) {
        var row = [];
        var cRow = [];
        for (var c = 0; c < GRID; c++) {
          var color = Math.floor(rng() * gemTypesCount);
          while (
            (c >= 2 && row[c - 1].color === color && row[c - 2].color === color) ||
            (r >= 2 && grid[r - 1][c].color === color && grid[r - 2][c].color === color)
          ) {
            color = (color + 1) % gemTypesCount;
          }
          row.push(makeGem(r, c, color, null, false));
          cRow.push(false);
        }
        grid.push(row);
        crystals.push(cRow);
      }

      if (goalType === "crystal") {
        var coords = [];
        for (var rr = 1; rr < GRID; rr++) {
          for (var cc = 0; cc < GRID; cc++) coords.push({ r: rr, c: cc });
        }
        for (var i = coords.length - 1; i > 0; i--) {
          var j = Math.floor(rng() * (i + 1));
          var tmp = coords[i]; coords[i] = coords[j]; coords[j] = tmp;
        }
        for (var k = 0; k < targetCount && k < coords.length; k++) {
          crystals[coords[k].r][coords[k].c] = true;
        }
      } else if (goalType === "orb") {
        var orbCols = [1, 3, 5, 2, 4, 6];
        for (var o = 0; o < Math.min(2, targetCount); o++) {
          var oc = orbCols[o % orbCols.length];
          grid[0][oc] = makeGem(0, oc, -1, null, true);
        }
      }

      if (findValidSwaps().length === 0) {
        shuffleBoard(true);
      }
    }

    function findMatchRuns() {
      var horiz = [];
      var vert = [];

      for (var r = 0; r < GRID; r++) {
        var c = 0;
        while (c < GRID) {
          var g = grid[r][c];
          if (!g || g.isOrb || g.color < 0) { c++; continue; }
          var end = c + 1;
          while (end < GRID && grid[r][end] && !grid[r][end].isOrb && grid[r][end].color === g.color) end++;
          if (end - c >= 3) {
            var cells = [];
            for (var k = c; k < end; k++) cells.push({ r: r, c: k });
            horiz.push({ color: g.color, cells: cells, dir: "H" });
          }
          c = end;
        }
      }

      for (var col = 0; col < GRID; col++) {
        var r2 = 0;
        while (r2 < GRID) {
          var g2 = grid[r2][col];
          if (!g2 || g2.isOrb || g2.color < 0) { r2++; continue; }
          var end2 = r2 + 1;
          while (end2 < GRID && grid[end2][col] && !grid[end2][col].isOrb && grid[end2][col].color === g2.color) end2++;
          if (end2 - r2 >= 3) {
            var cells2 = [];
            for (var k2 = r2; k2 < end2; k2++) cells2.push({ r: k2, c: col });
            vert.push({ color: g2.color, cells: cells2, dir: "V" });
          }
          r2 = end2;
        }
      }

      return horiz.concat(vert);
    }

    function hasAnyMatchAt(r1, c1, r2, c2) {
      var a = grid[r1][c1];
      var b = grid[r2][c2];
      if (!a || !b) return false;
      if (a.special === "prism" || b.special === "prism") return true;
      if (a.special && b.special) return true;
      grid[r1][c1] = b;
      grid[r2][c2] = a;
      var runs = findMatchRuns();
      grid[r1][c1] = a;
      grid[r2][c2] = b;
      return runs.length > 0;
    }

    function findValidSwaps() {
      var swaps = [];
      for (var r = 0; r < GRID; r++) {
        for (var c = 0; c < GRID; c++) {
          if (c + 1 < GRID && hasAnyMatchAt(r, c, r, c + 1)) {
            swaps.push({ r1: r, c1: c, r2: r, c2: c + 1 });
          }
          if (r + 1 < GRID && hasAnyMatchAt(r, c, r + 1, c)) {
            swaps.push({ r1: r, c1: c, r2: r + 1, c2: c });
          }
        }
      }
      return swaps;
    }

    function spawnParticles(r, c, colorHex, count) {
      var cellSize = els.canvas.clientWidth / GRID;
      var cx = (c + 0.5) * cellSize;
      var cy = (r + 0.5) * cellSize;
      for (var i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        var ang = Math.random() * Math.PI * 2;
        var spd = 70 + Math.random() * 190;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          size: 3 + Math.random() * 4,
          color: colorHex
        });
      }
    }

    function addEffect(type, r, c, color) {
      effects.push({ type: type, r: r, c: c, color: color || "#00f3ff", life: 0.36, maxLife: 0.36 });
    }

    function addFloatingText(r, c, text, color) {
      var cellSize = els.canvas.clientWidth / GRID;
      floatingTexts.push({
        x: (c + 0.5) * cellSize,
        y: (r + 0.4) * cellSize,
        text: text,
        color: color || "#00f3ff",
        life: 0.95,
        maxLife: 0.95
      });
    }

    function awardScore(pts, r, c, banner) {
      score += pts;
      if (mode === "endless" && score > state.endlessBest) state.endlessBest = score;
      else if (mode === "level" && score > state.bestScore) state.bestScore = score;
      saveState(state);
      if (typeof opts.onScoreChange === "function") opts.onScoreChange(score);
      if (pts > 0) addFloatingText(r, c, "+" + pts, "#00f3ff");
      if (banner) addFloatingText(Math.max(0.5, r - 0.8), c, banner, "#facc15");
    }

    function clearCell(r, c, queue) {
      var g = grid[r] && grid[r][c];
      if (!g || g.isOrb) return 0;

      if (crystals[r][c]) {
        crystals[r][c] = false;
        spawnParticles(r, c, "#bae6fd", 8);
      }

      if (g.special) {
        queue.push({ r: r, c: c, special: g.special, color: g.color });
      }

      var hex = g.color >= 0 ? GEMS[g.color].fill : "#ffffff";
      spawnParticles(r, c, hex, 7);
      if (goalType === "color" && g.color === targetColor) {
        goalProgress++;
      }
      grid[r][c] = null;
      return 1;
    }

    function detonateSpecialQueue(queue) {
      var cleared = 0;
      var done = {};
      while (queue.length > 0) {
        var sp = queue.shift();
        var key = sp.r + "," + sp.c + ":" + sp.special;
        if (done[key]) continue;
        done[key] = true;

        if (sp.special === "lineH") {
          audio.line();
          addEffect("streakH", sp.r, sp.c, "#00f3ff");
          for (var c = 0; c < GRID; c++) cleared += clearCell(sp.r, c, queue);
        } else if (sp.special === "lineV") {
          audio.line();
          addEffect("streakV", sp.r, sp.c, "#00f3ff");
          for (var r = 0; r < GRID; r++) cleared += clearCell(r, sp.c, queue);
        } else if (sp.special === "blast") {
          audio.blast();
          addEffect("ring", sp.r, sp.c, "#ff2a85");
          shakeTimer = 0.25;
          shakeIntensity = 6;
          for (var dr = -1; dr <= 1; dr++) {
            for (var dc = -1; dc <= 1; dc++) {
              var nr = sp.r + dr;
              var nc = sp.c + dc;
              if (nr >= 0 && nr < GRID && nc >= 0 && nc < GRID) cleared += clearCell(nr, nc, queue);
            }
          }
        } else if (sp.special === "prism") {
          audio.prism();
          addEffect("ring", sp.r, sp.c, "#facc15");
          var targetCol = sp.targetColor >= 0 ? sp.targetColor : Math.floor(rng() * gemTypesCount);
          for (var r2 = 0; r2 < GRID; r2++) {
            for (var c2 = 0; c2 < GRID; c2++) {
              if (grid[r2][c2] && grid[r2][c2].color === targetCol) {
                cleared += clearCell(r2, c2, queue);
              }
            }
          }
        }
      }
      return cleared;
    }

    function applyGravityAndRefill() {
      var orbsDropped = 0;
      for (var c = 0; c < GRID; c++) {
        var writeR = GRID - 1;
        for (var r = GRID - 1; r >= 0; r--) {
          if (grid[r][c]) {
            var g = grid[r][c];
            grid[r][c] = null;
            grid[writeR][c] = g;
            writeR--;
          }
        }
        // Collect any crystal orb that reached bottom row
        if (grid[GRID - 1][c] && grid[GRID - 1][c].isOrb) {
          grid[GRID - 1][c] = null;
          orbsDropped++;
          goalProgress++;
          spawnParticles(GRID - 1, c, "#00f3ff", 16);
          addFloatingText(GRID - 1, c, "ORB SAVED!", "#22c55e");
          // Re-compact this column
          var w2 = GRID - 1;
          for (var r2 = GRID - 1; r2 >= 0; r2--) {
            if (grid[r2][c]) {
              var g2 = grid[r2][c];
              grid[r2][c] = null;
              grid[w2][c] = g2;
              w2--;
            }
          }
          writeR = w2;
        }

        // Spawn new gems above
        var spawnOffset = 1;
        for (var r3 = writeR; r3 >= 0; r3--) {
          var needMoreOrbs = goalType === "orb" && (goalProgress + countOrbsOnBoard()) < targetCount;
          if (needMoreOrbs && r3 === 0 && rng() < 0.35) {
            var orb = makeGem(r3, c, -1, null, true);
            orb.drawY = -spawnOffset;
            grid[r3][c] = orb;
          } else {
            var ng = makeGem(r3, c, Math.floor(rng() * gemTypesCount), null, false);
            ng.drawY = -spawnOffset;
            grid[r3][c] = ng;
          }
          spawnOffset++;
        }
      }
      return orbsDropped;
    }

    function countOrbsOnBoard() {
      var n = 0;
      for (var r = 0; r < GRID; r++) {
        for (var c = 0; c < GRID; c++) {
          if (grid[r][c] && grid[r][c].isOrb) n++;
        }
      }
      return n;
    }

    function resolveMatches(cascadeLevel, swapDir, focusR, focusC) {
      var runs = findMatchRuns();
      if (runs.length === 0) {
        isBusy = false;
        postTurnCheck();
        return;
      }

      // Group overlapping runs of same color
      var cellMap = {};
      var clusters = [];
      for (var i = 0; i < runs.length; i++) {
        var run = runs[i];
        var hitCluster = null;
        for (var j = 0; j < run.cells.length; j++) {
          var k = run.cells[j].r + "," + run.cells[j].c;
          if (cellMap[k] !== undefined && clusters[cellMap[k]].color === run.color) {
            hitCluster = clusters[cellMap[k]];
            break;
          }
        }
        if (!hitCluster) {
          hitCluster = { color: run.color, cells: {}, dirs: {} };
          clusters.push(hitCluster);
        }
        var cIdx = clusters.indexOf(hitCluster);
        hitCluster.dirs[run.dir] = true;
        for (var j2 = 0; j2 < run.cells.length; j2++) {
          var ck = run.cells[j2].r + "," + run.cells[j2].c;
          hitCluster.cells[ck] = run.cells[j2];
          cellMap[ck] = cIdx;
        }
      }

      var specialQueue = [];
      var clearedCount = 0;
      var spawnedSpecials = [];

      for (var ci = 0; ci < clusters.length; ci++) {
        var cl = clusters[ci];
        var coords = Object.keys(cl.cells).map(function (k) { return cl.cells[k]; });
        var spType = null;
        if (coords.length >= 5 && !(cl.dirs.H && cl.dirs.V)) {
          spType = "prism";
        } else if (cl.dirs.H && cl.dirs.V) {
          spType = "blast";
        } else if (coords.length === 4) {
          spType = swapDir === "V" ? "lineV" : "lineH";
        }

        var spawnCell = coords[0];
        for (var m = 0; m < coords.length; m++) {
          if (coords[m].r === focusR && coords[m].c === focusC) {
            spawnCell = coords[m];
            break;
          }
        }

        for (var m2 = 0; m2 < coords.length; m2++) {
          clearedCount += clearCell(coords[m2].r, coords[m2].c, specialQueue);
        }

        if (spType) {
          spawnedSpecials.push({
            r: spawnCell.r,
            c: spawnCell.c,
            color: spType === "prism" ? -1 : cl.color,
            special: spType
          });
        }
      }

      clearedCount += detonateSpecialQueue(specialQueue);

      for (var s = 0; s < spawnedSpecials.length; s++) {
        var sp = spawnedSpecials[s];
        grid[sp.r][sp.c] = makeGem(sp.r, sp.c, sp.color, sp.special, false);
        audio.special();
      }

      audio.match(cascadeLevel);
      if (cascadeLevel >= 3) {
        shakeTimer = 0.2;
        shakeIntensity = 5;
      }

      var banner = cascadeLevel >= 4 ? "x" + cascadeLevel + " JEWEL MASH!" :
                   cascadeLevel === 3 ? "x3 GREAT!" :
                   cascadeLevel === 2 ? "x2 SWEET!" : "";
      var pts = clearedCount * 50 + (cascadeLevel - 1) * clearedCount * 25;
      var mid = runs[0].cells[Math.floor(runs[0].cells.length / 2)];
      awardScore(pts, mid.r, mid.c, banner);

      applyGravityAndRefill();
      updateHud();

      schedule(function () {
        resolveMatches(cascadeLevel + 1, swapDir, -1, -1);
      }, 260);
    }

    function executeSpecialSwap(r1, c1, r2, c2) {
      var a = grid[r1][c1];
      var b = grid[r2][c2];
      var queue = [];
      var cleared = 0;

      if (a.special === "prism" && b.special === "prism") {
        audio.prism();
        shakeTimer = 0.35;
        shakeIntensity = 8;
        for (var r = 0; r < GRID; r++) {
          for (var c = 0; c < GRID; c++) cleared += clearCell(r, c, queue);
        }
      } else if (a.special === "prism" || b.special === "prism") {
        var prismPos = a.special === "prism" ? { r: r1, c: c1 } : { r: r2, c: c2 };
        var other = a.special === "prism" ? b : a;
        var targetCol = other.color >= 0 ? other.color : Math.floor(rng() * gemTypesCount);
        grid[prismPos.r][prismPos.c] = null;
        cleared++;
        if (other.special) {
          for (var rr = 0; rr < GRID; rr++) {
            for (var cc = 0; cc < GRID; cc++) {
              if (grid[rr][cc] && grid[rr][cc].color === targetCol) {
                grid[rr][cc].special = other.special;
                queue.push({ r: rr, c: cc, special: other.special, color: targetCol });
              }
            }
          }
        } else {
          queue.push({ r: prismPos.r, c: prismPos.c, special: "prism", targetColor: targetCol });
        }
      } else if (a.special && b.special) {
        if ((a.special === "lineH" || a.special === "lineV") && (b.special === "lineH" || b.special === "lineV")) {
          queue.push({ r: r2, c: c2, special: "lineH", color: a.color });
          queue.push({ r: r2, c: c2, special: "lineV", color: b.color });
        } else if (a.special === "blast" && b.special === "blast") {
          audio.blast();
          shakeTimer = 0.32;
          shakeIntensity = 8;
          for (var dr = -2; dr <= 2; dr++) {
            for (var dc = -2; dc <= 2; dc++) {
              var nr = r2 + dr; var nc = c2 + dc;
              if (nr >= 0 && nr < GRID && nc >= 0 && nc < GRID) cleared += clearCell(nr, nc, queue);
            }
          }
        } else {
          // Line + Blast = 3 rows + 3 cols
          for (var d = -1; d <= 1; d++) {
            if (r2 + d >= 0 && r2 + d < GRID) queue.push({ r: r2 + d, c: c2, special: "lineH", color: a.color });
            if (c2 + d >= 0 && c2 + d < GRID) queue.push({ r: r2, c: c2 + d, special: "lineV", color: b.color });
          }
        }
      }

      cleared += detonateSpecialQueue(queue);
      awardScore(Math.max(250, cleared * 65), r2, c2, "MEGA MASH!");
      applyGravityAndRefill();
      updateHud();
      schedule(function () {
        resolveMatches(2, "H", -1, -1);
      }, 260);
    }

    function attemptSwap(r1, c1, r2, c2) {
      if (screenState !== "playing" || isBusy) return;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
      var a = grid[r1][c1];
      var b = grid[r2][c2];
      if (!a || !b) return;

      audio.unlock();
      hintPair = null;
      selectedCell = null;
      isBusy = true;

      grid[r1][c1] = b;
      grid[r2][c2] = a;
      audio.swap();

      var isSpecialCombo = (a.special === "prism" || b.special === "prism" || (a.special && b.special));
      var swapDir = r1 === r2 ? "H" : "V";

      schedule(function () {
        if (isSpecialCombo) {
          if (mode !== "endless") movesLeft = Math.max(0, movesLeft - 1);
          executeSpecialSwap(r1, c1, r2, c2);
          return;
        }

        var runs = findMatchRuns();
        if (runs.length === 0) {
          audio.invalid();
          grid[r1][c1] = a;
          grid[r2][c2] = b;
          schedule(function () {
            isBusy = false;
          }, 180);
          return;
        }

        if (mode !== "endless") {
          movesLeft = Math.max(0, movesLeft - 1);
          if (movesLeft > 0 && movesLeft <= 5) audio.lowMoves();
        }
        resolveMatches(1, swapDir, r2, c2);
      }, 170);
    }

    function isGoalMet() {
      if (goalType === "score") return score >= targetScore;
      if (goalType === "color") return goalProgress >= targetCount;
      if (goalType === "crystal") return countRemainingCrystals() === 0;
      if (goalType === "orb") return goalProgress >= targetCount;
      return false;
    }

    function postTurnCheck() {
      updateHud();
      if (mode === "endless") {
        if (findValidSwaps().length === 0) {
          shuffleBoard(true);
          addFloatingText(3.5, 3.5, "AUTO SHUFFLE!", "#facc15");
        }
        return;
      }

      if (isGoalMet()) {
        completeLevel();
        return;
      }

      if (movesLeft <= 0) {
        triggerGameOver("Out of moves before completing the goal!");
        return;
      }

      if (findValidSwaps().length === 0) {
        shuffleBoard(true);
        addFloatingText(3.5, 3.5, "NO MOVES — AUTO SHUFFLE!", "#facc15");
      }
    }

    function shuffleBoard(free) {
      if (!free) {
        if (shufflesLeft <= 0 || screenState !== "playing" || isBusy) return;
        shufflesLeft--;
        audio.click();
      }
      var movable = [];
      for (var r = 0; r < GRID; r++) {
        for (var c = 0; c < GRID; c++) {
          var g = grid[r][c];
          if (g && !g.isOrb && !g.special) movable.push(g);
        }
      }
      for (var attempt = 0; attempt < 10; attempt++) {
        for (var i = movable.length - 1; i > 0; i--) {
          var j = Math.floor(rng() * (i + 1));
          var tmp = movable[i].color;
          movable[i].color = movable[j].color;
          movable[j].color = tmp;
        }
        if (findMatchRuns().length === 0 && findValidSwaps().length > 0) break;
      }
      hintPair = null;
      updateHud();
    }

    function showHint() {
      if (screenState !== "playing" || isBusy) return;
      var swaps = findValidSwaps();
      if (swaps.length === 0) {
        shuffleBoard(true);
        return;
      }
      hintPair = swaps[0];
      audio.click();
    }

    function completeLevel() {
      screenState = "win";
      audio.win();
      var bonus = movesLeft * 120;
      if (bonus > 0) awardScore(bonus, 3.5, 3.5, "MOVE BONUS!");

      var stars = 1;
      if (score >= targetScore * 1.45 || movesLeft >= 6) stars = 3;
      else if (score >= targetScore * 1.15 || movesLeft >= 3) stars = 2;

      if (mode === "level") {
        var prev = state.stars[String(currentLevel)] || 0;
        if (stars > prev) state.stars[String(currentLevel)] = stars;
        if (currentLevel >= state.highestLevel && currentLevel < 30) state.highestLevel = currentLevel + 1;
      } else if (mode === "daily") {
        state.dailyResults[todayKey()] = { score: score, stars: stars };
      }
      saveState(state);

      var title = mode === "daily" ? "Daily Challenge Cleared!" : "Level " + currentLevel + " Cleared!";
      var starStr = "★".repeat(stars) + "☆".repeat(3 - stars);
      showModal(
        "<h2>" + title + "</h2>" +
        '<div class="jm-stars">' + starStr + "</div>" +
        "<p>Final Score: <strong>" + score + "</strong></p>" +
        '<div class="jm-btn-stack">' +
        (mode === "level" && currentLevel < 30 ? '<button type="button" class="jm-btn-primary" data-act="next">Next Level</button>' : "") +
        '<button type="button" class="jm-btn-secondary" data-act="retry">Play Again</button>' +
        '<button type="button" class="jm-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") opts.onGameOver({ win: true, level: currentLevel, score: score, stars: stars, mode: mode });
    }

    function triggerGameOver(reason) {
      screenState = "gameover";
      audio.gameOver();
      showModal(
        "<h2>" + (mode === "endless" ? "Time's Up!" : "Out of Moves") + "</h2>" +
        "<p>" + reason + "<br>Score: <strong>" + score + "</strong></p>" +
        '<div class="jm-btn-stack">' +
        '<button type="button" class="jm-btn-primary" data-act="retry">Try Again</button>' +
        '<button type="button" class="jm-btn-secondary" data-act="levels">Level Select</button>' +
        '<button type="button" class="jm-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") opts.onGameOver({ win: false, level: currentLevel, score: score, mode: mode });
    }

    function startLevel(lvl) {
      clearTimers();
      isBusy = false;
      mode = "level";
      rng = Math.random;
      currentLevel = Math.min(30, Math.max(1, lvl));
      var cfg = LEVELS[currentLevel - 1];
      gemTypesCount = cfg.gemTypes;
      goalType = cfg.goalType;
      targetScore = cfg.targetScore;
      targetColor = cfg.targetColor;
      targetCount = goalType === "crystal" ? cfg.crystalCount : cfg.targetCount;
      goalProgress = 0;
      movesLeft = cfg.moves;
      shufflesLeft = 2;
      score = 0;
      selectedCell = null;
      hintPair = null;
      particles = [];
      effects = [];
      floatingTexts = [];
      initBoard();
      screenState = "playing";
      hideModal();
      updateHud();
    }

    function startEndless() {
      clearTimers();
      isBusy = false;
      mode = "endless";
      rng = Math.random;
      gemTypesCount = 6;
      goalType = "score";
      timerLeft = 90;
      shufflesLeft = 3;
      score = 0;
      selectedCell = null;
      hintPair = null;
      particles = [];
      effects = [];
      floatingTexts = [];
      initBoard();
      screenState = "playing";
      hideModal();
      updateHud();
    }

    function startDaily() {
      clearTimers();
      isBusy = false;
      mode = "daily";
      rng = mulberry32(hashSeed(todayKey()));
      gemTypesCount = 6;
      goalType = "score";
      targetScore = 3200;
      movesLeft = 22;
      shufflesLeft = 2;
      score = 0;
      selectedCell = null;
      hintPair = null;
      particles = [];
      effects = [];
      floatingTexts = [];
      initBoard();
      screenState = "playing";
      hideModal();
      updateHud();
    }

    function showModal(html) {
      els.modal.innerHTML = html;
      els.overlay.hidden = false;
      updateHud();
    }

    function hideModal() {
      els.overlay.hidden = true;
    }

    function showStartMenu() {
      screenState = "start";
      var dailyDone = state.dailyResults[todayKey()];
      var dailyTxt = dailyDone ? "Daily Challenge (Best: " + dailyDone.score + ")" : "Daily Challenge";
      showModal(
        "<h2>JEWEL MASH</h2>" +
        "<p>Swap glowing neon gems, forge Line, Blast &amp; Prism Gems, and chain cascades!</p>" +
        '<div class="jm-btn-stack">' +
        '<button type="button" class="jm-btn-primary" data-act="play">Play Level ' + currentLevel + "</button>" +
        '<button type="button" class="jm-btn-secondary" data-act="levels">Level Select (30)</button>' +
        '<button type="button" class="jm-btn-secondary" data-act="endless">Endless (90s Rush)</button>' +
        '<button type="button" class="jm-btn-secondary" data-act="daily">' + dailyTxt + "</button>" +
        '<button type="button" class="jm-btn-secondary" data-act="howto">How to Play</button>' +
        "</div>"
      );
    }

    function showLevelSelect() {
      screenState = "levels";
      var btns = "";
      for (var i = 1; i <= 30; i++) {
        var unlocked = i <= state.highestLevel;
        var st = state.stars[String(i)] || 0;
        var starsHtml = st > 0 ? "<small>" + "★".repeat(st) + "</small>" : "<small>&nbsp;</small>";
        btns += '<button type="button" class="jm-lvl-btn" data-lvl="' + i + '" ' + (unlocked ? "" : "disabled") + ">" + i + starsHtml + "</button>";
      }
      showModal(
        "<h2>Select Level</h2>" +
        '<div class="jm-levels-grid">' + btns + "</div>" +
        '<button type="button" class="jm-btn-secondary" data-act="menu">Back</button>'
      );
    }

    function showHowToPlay() {
      screenState = "howto";
      showModal(
        "<h2>How to Play</h2>" +
        "<p><strong>Swap 2 adjacent gems</strong> to match 3+ in a row or column.<br>" +
        "4 = Line Gem • L/T = 3×3 Blast Gem • 5 = Prism Gem.<br>" +
        "Swap two special gems together for massive combined blasts!<br>" +
        "Keys: Arrows + Space, H = Hint, P = Pause, R = Restart.</p>" +
        '<button type="button" class="jm-btn-primary" data-act="menu">Got It</button>'
      );
    }

    function pauseGame() {
      if (screenState !== "playing") return;
      screenState = "paused";
      showModal(
        "<h2>Paused</h2>" +
        "<p>Your neon gem board is safely held.</p>" +
        '<div class="jm-btn-stack">' +
        '<button type="button" class="jm-btn-primary" data-act="resume">Resume</button>' +
        '<button type="button" class="jm-btn-secondary" data-act="retry">Restart</button>' +
        '<button type="button" class="jm-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
    }

    function resumeGame() {
      if (screenState !== "paused") return;
      screenState = "playing";
      hideModal();
      updateHud();
    }

    function drawGemShape(shape, cx, cy, r, fill, dark, special) {
      ctx.save();
      ctx.beginPath();
      if (shape === "diamond") {
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r * 0.9, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r * 0.9, cy);
        ctx.closePath();
      } else if (shape === "hexagon") {
        for (var i = 0; i < 6; i++) {
          var a = (i * Math.PI) / 3 - Math.PI / 6;
          var x = cx + Math.cos(a) * r;
          var y = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      } else if (shape === "triangle") {
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r * 0.95, cy + r * 0.8);
        ctx.lineTo(cx - r * 0.95, cy + r * 0.8);
        ctx.closePath();
      } else if (shape === "circle") {
        ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
      } else if (shape === "square") {
        ctx.roundRect(cx - r * 0.8, cy - r * 0.8, r * 1.6, r * 1.6, 5);
      } else if (shape === "star") {
        for (var p = 0; p < 5; p++) {
          var a1 = (p * 2 * Math.PI) / 5 - Math.PI / 2;
          var a2 = a1 + Math.PI / 5;
          var x1 = cx + Math.cos(a1) * r;
          var y1 = cy + Math.sin(a1) * r;
          var x2 = cx + Math.cos(a2) * (r * 0.48);
          var y2 = cy + Math.sin(a2) * (r * 0.48);
          if (p === 0) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
        ctx.closePath();
      } else {
        for (var p2 = 0; p2 < 5; p2++) {
          var ap = (p2 * 2 * Math.PI) / 5 - Math.PI / 2;
          var xp = cx + Math.cos(ap) * r;
          var yp = cy + Math.sin(ap) * r;
          if (p2 === 0) ctx.moveTo(xp, yp); else ctx.lineTo(xp, yp);
        }
        ctx.closePath();
      }

      var grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, 2, cx, cy, r);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.28, fill);
      grad.addColorStop(1, dark);
      ctx.fillStyle = grad;
      ctx.shadowColor = fill;
      ctx.shadowBlur = special ? 14 : 7;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = fill;
      ctx.stroke();

      if (special === "lineH") {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.85, cy);
        ctx.lineTo(cx + r * 0.85, cy);
        ctx.stroke();
      } else if (special === "lineV") {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 0.85);
        ctx.lineTo(cx, cy + r * 0.85);
        ctx.stroke();
      } else if (special === "blast") {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    function resizeCanvas() {
      var rect = els.canvas.parentElement.getBoundingClientRect();
      var size = Math.max(240, Math.floor(rect.width));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      els.canvas.width = size * dpr;
      els.canvas.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function render(now) {
      if (destroyed) return;
      var dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;

      if (screenState === "playing" && mode === "endless") {
        var prevSec = Math.ceil(timerLeft);
        timerLeft = Math.max(0, timerLeft - dt);
        if (Math.ceil(timerLeft) !== prevSec) updateHud();
        if (timerLeft <= 0) {
          triggerGameOver("90 seconds finished!");
        }
      }

      var size = els.canvas.clientWidth;
      var cellSize = size / GRID;
      ctx.clearRect(0, 0, size, size);

      ctx.save();
      if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - dt);
        ctx.translate((Math.random() - 0.5) * shakeIntensity * 2, (Math.random() - 0.5) * shakeIntensity * 2);
      }

      // Faint grid
      ctx.strokeStyle = "rgba(0, 243, 255, 0.08)";
      ctx.lineWidth = 1;
      for (var g = 0; g <= GRID; g++) {
        var pos = g * cellSize;
        ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(size, pos); ctx.stroke();
      }

      for (var r = 0; r < GRID; r++) {
        for (var c = 0; c < GRID; c++) {
          if (crystals[r] && crystals[r][c]) {
            ctx.fillStyle = "rgba(186, 230, 253, 0.25)";
            ctx.strokeStyle = "rgba(186, 230, 253, 0.6)";
            ctx.lineWidth = 1.5;
            ctx.fillRect(c * cellSize + 3, r * cellSize + 3, cellSize - 6, cellSize - 6);
            ctx.strokeRect(c * cellSize + 3, r * cellSize + 3, cellSize - 6, cellSize - 6);
          }

          var gem = grid[r] && grid[r][c];
          if (!gem) continue;
          gem.drawX += (c - gem.drawX) * Math.min(1, dt * 16);
          gem.drawY += (r - gem.drawY) * Math.min(1, dt * 16);
          gem.pulse += dt * 4;

          var cx = (gem.drawX + 0.5) * cellSize;
          var cy = (gem.drawY + 0.5) * cellSize;
          var rad = cellSize * 0.36;

          if (gem.isOrb) {
            ctx.save();
            var oGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, rad);
            oGrad.addColorStop(0, "#ffffff");
            oGrad.addColorStop(0.5, "#00f3ff");
            oGrad.addColorStop(1, "#1e3a8a");
            ctx.fillStyle = oGrad;
            ctx.shadowColor = "#00f3ff";
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(cx, cy, rad * 0.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (gem.special === "prism") {
            ctx.save();
            var pGrad = ctx.createConicGradient ? ctx.createConicGradient(gem.pulse, cx, cy) : ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
            pGrad.addColorStop(0, "#00f3ff");
            pGrad.addColorStop(0.33, "#ff2a85");
            pGrad.addColorStop(0.66, "#facc15");
            pGrad.addColorStop(1, "#00f3ff");
            ctx.fillStyle = pGrad;
            ctx.shadowColor = "#ffffff";
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(cx, cy, rad * 0.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          } else {
            var pal = GEMS[gem.color] || GEMS[0];
            drawGemShape(pal.shape, cx, cy, rad, pal.fill, pal.dark, gem.special);
          }
        }
      }

      if (hintPair && screenState === "playing") {
        ctx.save();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(hintPair.c1 * cellSize + 3, hintPair.r1 * cellSize + 3, cellSize - 6, cellSize - 6);
        ctx.strokeRect(hintPair.c2 * cellSize + 3, hintPair.r2 * cellSize + 3, cellSize - 6, cellSize - 6);
        ctx.restore();
      }

      if (selectedCell && screenState === "playing") {
        ctx.save();
        ctx.strokeStyle = "#00f3ff";
        ctx.lineWidth = 3;
        ctx.strokeRect(selectedCell.c * cellSize + 2, selectedCell.r * cellSize + 2, cellSize - 4, cellSize - 4);
        ctx.restore();
      }

      if (keyboardActive && screenState === "playing") {
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(focusCell.c * cellSize + 2, focusCell.r * cellSize + 2, cellSize - 4, cellSize - 4);
      }

      for (var e = effects.length - 1; e >= 0; e--) {
        var ef = effects[e];
        ef.life -= dt;
        if (ef.life <= 0) { effects.splice(e, 1); continue; }
        var alpha = ef.life / ef.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ef.color;
        if (ef.type === "streakH") {
          ctx.lineWidth = 8 * alpha;
          ctx.beginPath(); ctx.moveTo(0, (ef.r + 0.5) * cellSize); ctx.lineTo(size, (ef.r + 0.5) * cellSize); ctx.stroke();
        } else if (ef.type === "streakV") {
          ctx.lineWidth = 8 * alpha;
          ctx.beginPath(); ctx.moveTo((ef.c + 0.5) * cellSize, 0); ctx.lineTo((ef.c + 0.5) * cellSize, size); ctx.stroke();
        } else if (ef.type === "ring") {
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc((ef.c + 0.5) * cellSize, (ef.r + 0.5) * cellSize, (1 - alpha) * cellSize * 2.2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      for (var p = particles.length - 1; p >= 0; p--) {
        var pt = particles[p];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(p, 1); continue; }
        pt.vy += 320 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;

      for (var f = floatingTexts.length - 1; f >= 0; f--) {
        var ft = floatingTexts[f];
        ft.life -= dt;
        if (ft.life <= 0) { floatingTexts.splice(f, 1); continue; }
        ft.y -= 36 * dt;
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = "800 15px Inter, Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    }

    function pointerToCell(ev) {
      var rect = els.canvas.getBoundingClientRect();
      var x = ev.clientX - rect.left;
      var y = ev.clientY - rect.top;
      var c = Math.floor((x / rect.width) * GRID);
      var r = Math.floor((y / rect.height) * GRID);
      if (r < 0 || r >= GRID || c < 0 || c >= GRID) return null;
      return { r: r, c: c };
    }

    function onPointerDown(ev) {
      if (screenState !== "playing" || isBusy) return;
      keyboardActive = false;
      var cell = pointerToCell(ev);
      if (!cell) return;
      audio.unlock();
      dragStart = { r: cell.r, c: cell.c, x: ev.clientX, y: ev.clientY };

      if (!selectedCell) {
        selectedCell = cell;
      } else if (selectedCell.r === cell.r && selectedCell.c === cell.c) {
        selectedCell = null;
      } else if (Math.abs(selectedCell.r - cell.r) + Math.abs(selectedCell.c - cell.c) === 1) {
        attemptSwap(selectedCell.r, selectedCell.c, cell.r, cell.c);
        dragStart = null;
      } else {
        selectedCell = cell;
      }
    }

    function onPointerMove(ev) {
      if (!dragStart || screenState !== "playing" || isBusy) return;
      var dx = ev.clientX - dragStart.x;
      var dy = ev.clientY - dragStart.y;
      if (Math.hypot(dx, dy) < 18) return;
      var dr = 0; var dc = 0;
      if (Math.abs(dx) > Math.abs(dy)) dc = dx > 0 ? 1 : -1;
      else dr = dy > 0 ? 1 : -1;
      var nr = dragStart.r + dr;
      var nc = dragStart.c + dc;
      var sr = dragStart.r;
      var sc = dragStart.c;
      dragStart = null;
      if (nr >= 0 && nr < GRID && nc >= 0 && nc < GRID) {
        attemptSwap(sr, sc, nr, nc);
      }
    }

    function onPointerUp() {
      dragStart = null;
    }

    function onKeyDown(ev) {
      if (screenState === "playing") {
        if (ev.key === "ArrowUp" || ev.key === "ArrowDown" || ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
          ev.preventDefault();
          keyboardActive = true;
          var nr = focusCell.r + (ev.key === "ArrowUp" ? -1 : ev.key === "ArrowDown" ? 1 : 0);
          var nc = focusCell.c + (ev.key === "ArrowLeft" ? -1 : ev.key === "ArrowRight" ? 1 : 0);
          nr = (nr + GRID) % GRID;
          nc = (nc + GRID) % GRID;
          if (selectedCell && Math.abs(selectedCell.r - nr) + Math.abs(selectedCell.c - nc) === 1) {
            attemptSwap(selectedCell.r, selectedCell.c, nr, nc);
          }
          focusCell = { r: nr, c: nc };
        } else if (ev.key === " ") {
          ev.preventDefault();
          keyboardActive = true;
          if (!selectedCell) selectedCell = { r: focusCell.r, c: focusCell.c };
          else if (selectedCell.r === focusCell.r && selectedCell.c === focusCell.c) selectedCell = null;
          else selectedCell = { r: focusCell.r, c: focusCell.c };
        } else if (ev.key === "h" || ev.key === "H") {
          showHint();
        } else if (ev.key === "p" || ev.key === "P") {
          pauseGame();
        } else if (ev.key === "r" || ev.key === "R") {
          onRestartClick();
        }
      } else if (screenState === "paused" && (ev.key === "p" || ev.key === "P")) {
        resumeGame();
      }
    }

    function onModalClick(ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      audio.unlock();
      audio.click();
      var act = btn.getAttribute("data-act");
      var lvl = btn.getAttribute("data-lvl");
      if (lvl) { startLevel(parseInt(lvl, 10)); return; }
      if (act === "play") startLevel(currentLevel);
      else if (act === "endless") startEndless();
      else if (act === "daily") startDaily();
      else if (act === "levels") showLevelSelect();
      else if (act === "howto") showHowToPlay();
      else if (act === "menu") showStartMenu();
      else if (act === "resume") resumeGame();
      else if (act === "next") startLevel(currentLevel + 1);
      else if (act === "retry") onRestartClick();
    }

    function onSoundClick() {
      state.soundEnabled = !state.soundEnabled;
      saveState(state);
      if (state.soundEnabled) { audio.unlock(); audio.click(); }
      updateSoundBtn();
    }

    function onRestartClick() {
      audio.unlock();
      audio.click();
      if (mode === "endless") startEndless();
      else if (mode === "daily") startDaily();
      else startLevel(currentLevel);
    }

    function onExitClick() {
      audio.click();
      if (typeof opts.onExit === "function") opts.onExit();
    }

    function onPauseClick() {
      audio.click();
      if (screenState === "paused") resumeGame();
      else pauseGame();
    }

    function onVisibilityChange() {
      if (document.hidden && screenState === "playing") pauseGame();
    }

    els.canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    els.modal.addEventListener("click", onModalClick);
    els.soundBtn.addEventListener("click", onSoundClick);
    els.restartBtn.addEventListener("click", onRestartClick);
    els.exitBtn.addEventListener("click", onExitClick);
    els.hintBtn.addEventListener("click", showHint);
    els.shuffleBtn.addEventListener("click", function () { shuffleBoard(false); });
    els.pauseBtn.addEventListener("click", onPauseClick);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", onVisibilityChange);

    resizeCanvas();
    showStartMenu();
    updateHud();
    rafId = window.requestAnimationFrame(render);

    return {
      start: function () { startLevel(currentLevel); },
      pause: pauseGame,
      resume: resumeGame,
      restart: onRestartClick,
      destroy: function () {
        destroyed = true;
        clearTimers();
        if (rafId) window.cancelAnimationFrame(rafId);
        els.canvas.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        els.modal.removeEventListener("click", onModalClick);
        els.soundBtn.removeEventListener("click", onSoundClick);
        els.restartBtn.removeEventListener("click", onRestartClick);
        els.exitBtn.removeEventListener("click", onExitClick);
        els.hintBtn.removeEventListener("click", showHint);
        els.pauseBtn.removeEventListener("click", onPauseClick);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("resize", resizeCanvas);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  window.createJewelMashGame = createJewelMashGame;
})();
