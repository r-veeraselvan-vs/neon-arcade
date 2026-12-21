(function () {
  "use strict";

  var GRID = 9;
  var STORAGE_KEY = "goGoBlast_state";
  var COMBO_WINDOW_MS = 1500;
  var HINT_IDLE_MS = 8000;
  var MAX_PARTICLES = 180;

  var COLORS = [
    { id: 0, name: "cyan", fill: "#00f3ff", glow: "rgba(0, 243, 255, 0.55)", dark: "#064e63", symbol: "diamond" },
    { id: 1, name: "magenta", fill: "#ff2a85", glow: "rgba(255, 42, 133, 0.55)", dark: "#6b0d38", symbol: "circle" },
    { id: 2, name: "lime", fill: "#22c55e", glow: "rgba(34, 197, 94, 0.55)", dark: "#0d4a26", symbol: "triangle" },
    { id: 3, name: "yellow", fill: "#facc15", glow: "rgba(250, 204, 21, 0.55)", dark: "#5c4806", symbol: "square" },
    { id: 4, name: "purple", fill: "#b026ff", glow: "rgba(176, 38, 255, 0.55)", dark: "#440b6b", symbol: "star" }
  ];

  function buildLevels() {
    var levels = [];
    for (var i = 1; i <= 30; i++) {
      var target = 900 + (i - 1) * 320 + Math.floor((i * i) * 6);
      var moves = Math.max(14, 26 - Math.floor((i - 1) / 4));
      var frozenCount = i >= 10 ? Math.min(12, 3 + Math.floor((i - 10) / 2)) : 0;
      var steelCount = i >= 20 ? Math.min(8, 2 + Math.floor((i - 20) / 2)) : 0;
      levels.push({
        level: i,
        target: target,
        moves: moves,
        frozenCount: frozenCount,
        steelCount: steelCount
      });
    }
    return levels;
  }

  var LEVELS = buildLevels();

  function defaultState() {
    return {
      bestScore: 0,
      highestLevel: 1,
      stars: {},
      endlessBest: 0,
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
      var base = defaultState();
      base.bestScore = Number.isFinite(parsed.bestScore) && parsed.bestScore >= 0 ? Math.floor(parsed.bestScore) : 0;
      base.highestLevel = Number.isFinite(parsed.highestLevel) && parsed.highestLevel >= 1 && parsed.highestLevel <= 30
        ? Math.floor(parsed.highestLevel)
        : 1;
      base.endlessBest = Number.isFinite(parsed.endlessBest) && parsed.endlessBest >= 0 ? Math.floor(parsed.endlessBest) : 0;
      base.soundEnabled = typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true;
      base.volume = Number.isFinite(parsed.volume) && parsed.volume >= 0 && parsed.volume <= 1 ? parsed.volume : 0.7;
      if (parsed.stars && typeof parsed.stars === "object" && !Array.isArray(parsed.stars)) {
        Object.keys(parsed.stars).forEach(function (k) {
          var v = parsed.stars[k];
          if (Number.isFinite(v) && v >= 0 && v <= 3) base.stars[k] = Math.floor(v);
        });
      }
      return base;
    } catch (e) {
      return defaultState();
    }
  }

  function saveState(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    } catch (e) {
      /* Ignore audio init errors */
    }
  };

  AudioEngine.prototype.tone = function (freq, endFreq, duration, type, gainScale) {
    var st = this.getState();
    if (!st.soundEnabled || this.isPaused() || !this.ctx || this.ctx.state !== "running") return;
    try {
      var now = this.ctx.currentTime;
      var osc = this.ctx.createOscillator();
      var gain = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      var vol = Math.max(0.01, Math.min(1, st.volume) * (gainScale || 0.22));
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch (e) {
      /* Ignore oscillator errors */
    }
  };

  AudioEngine.prototype.click = function () { this.tone(540, 680, 0.06, "triangle", 0.14); };
  AudioEngine.prototype.tap = function () { this.tone(360, 440, 0.05, "sine", 0.12); };
  AudioEngine.prototype.blast = function (size) {
    var base = Math.min(920, 260 + size * 36);
    this.tone(base, base * 1.45, 0.16, "triangle", 0.22);
  };
  AudioEngine.prototype.combo = function (mult) {
    var f = 440 + mult * 110;
    this.tone(f, f * 1.35, 0.18, "sine", 0.2);
  };
  AudioEngine.prototype.powerSpawn = function () {
    this.tone(520, 1040, 0.24, "sawtooth", 0.16);
  };
  AudioEngine.prototype.bomb = function () {
    this.tone(180, 48, 0.32, "sawtooth", 0.28);
  };
  AudioEngine.prototype.nova = function () {
    this.tone(320, 1280, 0.36, "triangle", 0.26);
  };
  AudioEngine.prototype.lowMoves = function () {
    this.tone(240, 180, 0.14, "square", 0.12);
  };
  AudioEngine.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, idx) {
      setTimeout(function () { self.tone(f, f * 1.04, 0.16, "triangle", 0.2); }, idx * 95);
    });
  };
  AudioEngine.prototype.gameOver = function () {
    var self = this;
    [340, 270, 200].forEach(function (f, idx) {
      setTimeout(function () { self.tone(f, f * 0.85, 0.22, "sawtooth", 0.16); }, idx * 130);
    });
  };

  function createGoGoBlastGame(container, options) {
    var opts = options || {};
    var state = loadState();
    var mode = "level"; // "level" | "endless"
    var currentLevel = Math.min(30, Math.max(1, state.highestLevel || 1));
    var score = 0;
    var targetScore = LEVELS[0].target;
    var movesLeft = LEVELS[0].moves;
    var shufflesLeft = 2;
    var waveCount = 1;

    var screenState = "start"; // start | levels | playing | paused | win | gameover | howto
    var grid = [];
    var particles = [];
    var floatingTexts = [];
    var hintGroup = [];
    var hoverCell = null;
    var focusCell = { r: 4, c: 4 };
    var keyboardActive = false;

    var comboCount = 0;
    var lastBlastTime = 0;
    var lastActionTime = performance.now();
    var gridOffset = 0;
    var shakeTimer = 0;
    var shakeIntensity = 0;
    var bonusQueueTimer = null;
    var isAnimatingBonus = false;
    var rafId = null;
    var lastFrame = performance.now();
    var destroyed = false;

    var audio = new AudioEngine(function () { return state; }, function () { return screenState === "paused"; });

    container.innerHTML = [
      '<div class="ggb-shell">',
      '  <div class="ggb-hud">',
      '    <div class="ggb-hud-top">',
      '      <div class="ggb-title-group">',
      '        <span class="ggb-badge" id="ggb-mode-badge">LEVEL 1</span>',
      '        <span class="ggb-game-name">GO GO BLAST</span>',
      '      </div>',
      '      <div class="ggb-hud-actions">',
      '        <button type="button" class="ggb-icon-btn" id="ggb-sound-btn" aria-label="Toggle sound">🔊 Sound</button>',
      '        <button type="button" class="ggb-icon-btn" id="ggb-restart-btn" aria-label="Restart level">↻</button>',
      '        <button type="button" class="ggb-icon-btn" id="ggb-exit-btn" aria-label="Exit to arcade">Exit</button>',
      '      </div>',
      '    </div>',
      '    <div class="ggb-stats">',
      '      <div class="ggb-stat"><span class="ggb-stat-label">Level</span><span class="ggb-stat-val" id="ggb-level-val">1</span></div>',
      '      <div class="ggb-stat"><span class="ggb-stat-label">Score</span><span class="ggb-stat-val" id="ggb-score-val">0</span></div>',
      '      <div class="ggb-stat"><span class="ggb-stat-label">Best</span><span class="ggb-stat-val" id="ggb-best-val">0</span></div>',
      '      <div class="ggb-stat" id="ggb-moves-box"><span class="ggb-stat-label">Moves</span><span class="ggb-stat-val" id="ggb-moves-val">26</span></div>',
      '    </div>',
      '    <div class="ggb-progress-wrap">',
      '      <div class="ggb-progress-meta"><span id="ggb-target-label">Target: 900</span><span id="ggb-pct-label">0%</span></div>',
      '      <div class="ggb-progress-bar"><div class="ggb-progress-fill" id="ggb-progress-fill"></div></div>',
      '    </div>',
      '  </div>',
      '  <div class="ggb-board-stage">',
      '    <canvas class="ggb-canvas" id="ggb-canvas" aria-label="Go Go Blast puzzle board"></canvas>',
      '    <div class="ggb-overlay" id="ggb-overlay">',
      '      <div class="ggb-modal" id="ggb-modal"></div>',
      '    </div>',
      '  </div>',
      '  <div class="ggb-controls">',
      '    <button type="button" class="ggb-ctrl-btn" id="ggb-shuffle-btn">🔀 Shuffle (2)</button>',
      '    <button type="button" class="ggb-ctrl-btn" id="ggb-hint-btn">💡 Hint</button>',
      '    <button type="button" class="ggb-ctrl-btn" id="ggb-pause-btn">⏸ Pause</button>',
      '  </div>',
      '</div>'
    ].join("\n");

    var els = {
      modeBadge: container.querySelector("#ggb-mode-badge"),
      soundBtn: container.querySelector("#ggb-sound-btn"),
      restartBtn: container.querySelector("#ggb-restart-btn"),
      exitBtn: container.querySelector("#ggb-exit-btn"),
      levelVal: container.querySelector("#ggb-level-val"),
      scoreVal: container.querySelector("#ggb-score-val"),
      bestVal: container.querySelector("#ggb-best-val"),
      movesVal: container.querySelector("#ggb-moves-val"),
      movesBox: container.querySelector("#ggb-moves-box"),
      targetLabel: container.querySelector("#ggb-target-label"),
      pctLabel: container.querySelector("#ggb-pct-label"),
      progressFill: container.querySelector("#ggb-progress-fill"),
      canvas: container.querySelector("#ggb-canvas"),
      overlay: container.querySelector("#ggb-overlay"),
      modal: container.querySelector("#ggb-modal"),
      shuffleBtn: container.querySelector("#ggb-shuffle-btn"),
      hintBtn: container.querySelector("#ggb-hint-btn"),
      pauseBtn: container.querySelector("#ggb-pause-btn")
    };

    var ctx = els.canvas.getContext("2d");

    function updateSoundButton() {
      els.soundBtn.textContent = state.soundEnabled ? "🔊 Sound" : "🔇 Muted";
      els.soundBtn.setAttribute("aria-pressed", state.soundEnabled ? "true" : "false");
    }

    function updateHud() {
      if (mode === "endless") {
        els.modeBadge.textContent = "ENDLESS • WAVE " + waveCount;
        els.levelVal.textContent = "W" + waveCount;
        els.bestVal.textContent = String(state.endlessBest);
        els.movesVal.textContent = "∞";
        els.movesBox.classList.remove("ggb-stat--danger");
        els.targetLabel.textContent = "Endless Survival";
        var nextMilestone = waveCount * 1500;
        var pctE = Math.min(100, Math.round((score / nextMilestone) * 100));
        els.pctLabel.textContent = pctE + "%";
        els.progressFill.style.width = pctE + "%";
      } else {
        els.modeBadge.textContent = "LEVEL " + currentLevel;
        els.levelVal.textContent = String(currentLevel);
        els.bestVal.textContent = String(state.bestScore);
        els.movesVal.textContent = String(movesLeft);
        els.movesBox.classList.toggle("ggb-stat--danger", movesLeft <= 5 && movesLeft > 0);
        els.targetLabel.textContent = "Target: " + targetScore;
        var pct = Math.min(100, Math.round((score / targetScore) * 100));
        els.pctLabel.textContent = pct + "%";
        els.progressFill.style.width = pct + "%";
      }
      els.scoreVal.textContent = String(score);
      els.shuffleBtn.textContent = "🔀 Shuffle (" + shufflesLeft + ")";
      els.shuffleBtn.disabled = shufflesLeft <= 0 || screenState !== "playing" || isAnimatingBonus;
      els.hintBtn.disabled = screenState !== "playing" || isAnimatingBonus;
      els.pauseBtn.disabled = (screenState !== "playing" && screenState !== "paused") || isAnimatingBonus;
      updateSoundButton();
    }

    function makeCube(r, c, colorIdx, kind, power) {
      return {
        color: colorIdx,
        kind: kind || "normal", // normal | frozen | steel
        power: power || null, // null | row | bomb | nova
        drawX: c,
        drawY: r,
        scale: 1,
        pulse: Math.random() * Math.PI * 2
      };
    }

    function buildBoard(frozenCount, steelCount) {
      grid = [];
      for (var r = 0; r < GRID; r++) {
        var row = [];
        for (var c = 0; c < GRID; c++) {
          row.push(makeCube(r, c, Math.floor(Math.random() * COLORS.length), "normal", null));
        }
        grid.push(row);
      }

      var coords = [];
      for (var rr = 1; rr < GRID - 1; rr++) {
        for (var cc = 0; cc < GRID; cc++) {
          coords.push({ r: rr, c: cc });
        }
      }
      for (var i = coords.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = coords[i];
        coords[i] = coords[j];
        coords[j] = tmp;
      }

      var idx = 0;
      for (var f = 0; f < frozenCount && idx < coords.length; f++, idx++) {
        grid[coords[idx].r][coords[idx].c].kind = "frozen";
      }
      for (var s = 0; s < steelCount && idx < coords.length; s++, idx++) {
        grid[coords[idx].r][coords[idx].c].kind = "steel";
        grid[coords[idx].r][coords[idx].c].color = -1;
      }

      if (findAllValidMoves().length === 0) {
        shuffleBoard(true);
      }
    }

    function findGroup(sr, sc) {
      var start = grid[sr] && grid[sr][sc];
      if (!start || start.kind !== "normal" || start.power) return [];
      var targetColor = start.color;
      var visited = {};
      var queue = [{ r: sr, c: sc }];
      var group = [];
      visited[sr + "," + sc] = true;

      while (queue.length > 0) {
        var cur = queue.shift();
        group.push(cur);
        var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (var d = 0; d < dirs.length; d++) {
          var nr = cur.r + dirs[d][0];
          var nc = cur.c + dirs[d][1];
          var key = nr + "," + nc;
          if (nr >= 0 && nr < GRID && nc >= 0 && nc < GRID && !visited[key]) {
            var nb = grid[nr][nc];
            if (nb && nb.kind === "normal" && !nb.power && nb.color === targetColor) {
              visited[key] = true;
              queue.push({ r: nr, c: nc });
            }
          }
        }
      }
      return group;
    }

    function findAllValidMoves() {
      var seen = {};
      var moves = [];
      for (var r = 0; r < GRID; r++) {
        for (var c = 0; c < GRID; c++) {
          var cell = grid[r][c];
          if (!cell) continue;
          if (cell.power) {
            moves.push([{ r: r, c: c }]);
            continue;
          }
          var key = r + "," + c;
          if (seen[key] || cell.kind !== "normal") continue;
          var g = findGroup(r, c);
          if (g.length >= 2) {
            moves.push(g);
            for (var i = 0; i < g.length; i++) {
              seen[g[i].r + "," + g[i].c] = true;
            }
          }
        }
      }
      return moves;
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
          vy: Math.sin(ang) * spd - 35,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          size: 3 + Math.random() * 4.5,
          color: colorHex
        });
      }
    }

    function addFloatingText(r, c, text, colorHex) {
      var cellSize = els.canvas.clientWidth / GRID;
      floatingTexts.push({
        x: (c + 0.5) * cellSize,
        y: (r + 0.3) * cellSize,
        text: text,
        color: colorHex || "#00f3ff",
        life: 0.95,
        maxLife: 0.95
      });
    }

    function applyGravity() {
      for (var c = 0; c < GRID; c++) {
        var writeR = GRID - 1;
        for (var r = GRID - 1; r >= 0; r--) {
          if (grid[r][c]) {
            var cube = grid[r][c];
            grid[r][c] = null;
            grid[writeR][c] = cube;
            writeR--;
          }
        }
      }

      var writeC = 0;
      for (var cc = 0; cc < GRID; cc++) {
        var hasAny = false;
        for (var rr = 0; rr < GRID; rr++) {
          if (grid[rr][cc]) { hasAny = true; break; }
        }
        if (hasAny) {
          if (cc !== writeC) {
            for (var r2 = 0; r2 < GRID; r2++) {
              grid[r2][writeC] = grid[r2][cc];
              grid[r2][cc] = null;
            }
          }
          writeC++;
        }
      }
    }

    function thawAdjacent(r, c) {
      var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (var d = 0; d < dirs.length; d++) {
        var nr = r + dirs[d][0];
        var nc = c + dirs[d][1];
        if (nr >= 0 && nr < GRID && nc >= 0 && nc < GRID) {
          var nb = grid[nr][nc];
          if (nb && nb.kind === "frozen") {
            nb.kind = "normal";
            spawnParticles(nr, nc, "#bae6fd", 8);
          }
        }
      }
    }

    function triggerPowerChain(startR, startC) {
      var queue = [{ r: startR, c: startC }];
      var triggered = {};
      var clearedCount = 0;

      while (queue.length > 0) {
        var item = queue.shift();
        var key = item.r + "," + item.c;
        if (triggered[key]) continue;
        var pCube = grid[item.r] && grid[item.r][item.c];
        if (!pCube || !pCube.power) continue;
        triggered[key] = true;

        var pType = pCube.power;
        var pColor = pCube.color >= 0 ? pCube.color : 0;
        grid[item.r][item.c] = null;
        clearedCount++;
        spawnParticles(item.r, item.c, COLORS[pColor].fill, 16);

        var targets = [];
        if (pType === "row") {
          audio.powerSpawn();
          for (var c = 0; c < GRID; c++) targets.push({ r: item.r, c: c });
        } else if (pType === "bomb") {
          audio.bomb();
          shakeTimer = 0.28;
          shakeIntensity = 7;
          for (var dr = -1; dr <= 1; dr++) {
            for (var dc = -1; dc <= 1; dc++) {
              var br = item.r + dr;
              var bc = item.c + dc;
              if (br >= 0 && br < GRID && bc >= 0 && bc < GRID) targets.push({ r: br, c: bc });
            }
          }
        } else if (pType === "nova") {
          audio.nova();
          shakeTimer = 0.24;
          shakeIntensity = 5;
          for (var r2 = 0; r2 < GRID; r2++) {
            for (var c2 = 0; c2 < GRID; c2++) {
              var cand = grid[r2][c2];
              if (cand && cand.color === pColor) targets.push({ r: r2, c: c2 });
            }
          }
        }

        for (var t = 0; t < targets.length; t++) {
          var tr = targets[t].r;
          var tc = targets[t].c;
          var targetCell = grid[tr][tc];
          if (!targetCell) continue;
          if (targetCell.power) {
            queue.push({ r: tr, c: tc });
          } else {
            var col = targetCell.color >= 0 ? COLORS[targetCell.color].fill : "#94a3b8";
            spawnParticles(tr, tc, col, 7);
            grid[tr][tc] = null;
            clearedCount++;
          }
        }
      }
      return clearedCount;
    }

    function addScorePoints(pts, r, c, comboTxt) {
      score += pts;
      if (mode === "level" && score > state.bestScore) state.bestScore = score;
      if (mode === "endless" && score > state.endlessBest) state.endlessBest = score;
      saveState(state);
      if (typeof opts.onScoreChange === "function") opts.onScoreChange(score);
      addFloatingText(r, c, "+" + pts, "#00f3ff");
      if (comboTxt) {
        addFloatingText(Math.max(0, r - 0.7), c, comboTxt, "#facc15");
      }
    }

    function handleCellAction(r, c) {
      if (screenState !== "playing" || isAnimatingBonus) return;
      var cell = grid[r] && grid[r][c];
      if (!cell) return;

      audio.unlock();
      lastActionTime = performance.now();
      hintGroup = [];

      var now = performance.now();
      if (now - lastBlastTime <= COMBO_WINDOW_MS) {
        comboCount = Math.min(5, comboCount + 1);
      } else {
        comboCount = 1;
      }

      if (cell.power) {
        lastBlastTime = now;
        var cleared = triggerPowerChain(r, c);
        if (mode === "level") movesLeft = Math.max(0, movesLeft - 1);
        var pPts = Math.max(120, cleared * cleared * 10) * comboCount;
        addScorePoints(pPts, r, c, comboCount > 1 ? "x" + comboCount + " GO GO!" : "POWER BLAST!");
        if (comboCount > 1) audio.combo(comboCount);
        applyGravity();
        postMoveCheck();
        return;
      }

      var group = findGroup(r, c);
      if (group.length < 2) {
        audio.tap();
        return;
      }

      lastBlastTime = now;
      var size = group.length;
      var colorIdx = cell.color;
      var colorHex = COLORS[colorIdx].fill;
      audio.blast(size);

      var spawnedPower = null;
      if (size >= 9) spawnedPower = "nova";
      else if (size >= 7) spawnedPower = "bomb";
      else if (size >= 5) spawnedPower = "row";

      for (var i = 0; i < group.length; i++) {
        var gr = group[i].r;
        var gc = group[i].c;
        thawAdjacent(gr, gc);
        spawnParticles(gr, gc, colorHex, 6);
        grid[gr][gc] = null;
      }

      if (spawnedPower) {
        grid[r][c] = makeCube(r, c, colorIdx, "normal", spawnedPower);
        audio.powerSpawn();
      }

      if (mode === "level") movesLeft = Math.max(0, movesLeft - 1);
      if (mode === "level" && movesLeft > 0 && movesLeft <= 5) {
        audio.lowMoves();
      }

      var pts = size * size * 10 * comboCount;
      var comboLabel = comboCount >= 3 ? "x" + comboCount + " GO GO!" : comboCount === 2 ? "x2 COMBO" : "";
      if (comboCount > 1) audio.combo(comboCount);
      addScorePoints(pts, r, c, comboLabel);

      applyGravity();
      postMoveCheck();
    }

    function postMoveCheck() {
      updateHud();

      if (mode === "endless") {
        if (findAllValidMoves().length === 0) {
          waveCount++;
          buildBoard(waveCount >= 3 ? 4 : 0, waveCount >= 5 ? 2 : 0);
          addFloatingText(4, 4, "WAVE " + waveCount + "!", "#22c55e");
          updateHud();
        }
        return;
      }

      if (score >= targetScore) {
        startBonusFinish();
        return;
      }

      if (movesLeft <= 0) {
        triggerGameOver("Out of moves before reaching target score!");
        return;
      }

      if (findAllValidMoves().length === 0) {
        if (shufflesLeft > 0) {
          addFloatingText(4, 4, "NO MOVES — USE SHUFFLE!", "#facc15");
        } else {
          triggerGameOver("No matching groups or shuffles left!");
        }
      }
    }

    function startBonusFinish() {
      isAnimatingBonus = true;
      updateHud();

      function stepBonus() {
        if (destroyed || screenState !== "playing") {
          isAnimatingBonus = false;
          return;
        }
        if (movesLeft <= 0) {
          isAnimatingBonus = false;
          completeLevel();
          return;
        }
        movesLeft--;
        var filled = [];
        for (var r = 0; r < GRID; r++) {
          for (var c = 0; c < GRID; c++) {
            if (grid[r][c]) filled.push({ r: r, c: c });
          }
        }
        if (filled.length > 0) {
          var pick = filled[Math.floor(Math.random() * filled.length)];
          var target = grid[pick.r][pick.c];
          var hex = target.color >= 0 ? COLORS[target.color].fill : "#00f3ff";
          spawnParticles(pick.r, pick.c, hex, 10);
          grid[pick.r][pick.c] = null;
          addScorePoints(150, pick.r, pick.c, "GO GO!");
          audio.blast(5);
          applyGravity();
        } else {
          addScorePoints(150, 4, 4, "GO GO!");
          audio.combo(3);
        }
        updateHud();
        bonusQueueTimer = setTimeout(stepBonus, 140);
      }

      stepBonus();
    }

    function completeLevel() {
      screenState = "win";
      audio.win();
      var stars = 1;
      if (score >= Math.round(targetScore * 1.45)) stars = 3;
      else if (score >= Math.round(targetScore * 1.2)) stars = 2;

      var prevStars = state.stars[String(currentLevel)] || 0;
      if (stars > prevStars) state.stars[String(currentLevel)] = stars;
      if (currentLevel >= state.highestLevel && currentLevel < 30) {
        state.highestLevel = currentLevel + 1;
      }
      saveState(state);

      var starStr = "★".repeat(stars) + "☆".repeat(3 - stars);
      showModal(
        "<h2>Level " + currentLevel + " Cleared!</h2>" +
        '<div class="ggb-stars">' + starStr + "</div>" +
        "<p>Score: <strong>" + score + "</strong> (Target: " + targetScore + ")</p>" +
        '<div class="ggb-btn-stack">' +
        (currentLevel < 30 ? '<button type="button" class="ggb-btn-primary" data-act="next">Next Level</button>' : "") +
        '<button type="button" class="ggb-btn-secondary" data-act="replay">Replay Level</button>' +
        '<button type="button" class="ggb-btn-secondary" data-act="levels">Level Select</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") {
        opts.onGameOver({ win: true, level: currentLevel, score: score, stars: stars });
      }
    }

    function triggerGameOver(reason) {
      screenState = "gameover";
      audio.gameOver();
      showModal(
        "<h2>Reactor Stalled</h2>" +
        "<p>" + reason + "<br>Final Score: <strong>" + score + "</strong></p>" +
        '<div class="ggb-btn-stack">' +
        '<button type="button" class="ggb-btn-primary" data-act="retry">Retry</button>' +
        '<button type="button" class="ggb-btn-secondary" data-act="levels">Level Select</button>' +
        '<button type="button" class="ggb-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") {
        opts.onGameOver({ win: false, level: currentLevel, score: score, mode: mode });
      }
    }

    function shuffleBoard(free) {
      if (!free) {
        if (shufflesLeft <= 0 || screenState !== "playing") return;
        shufflesLeft--;
        audio.click();
      }
      var movable = [];
      for (var r = 0; r < GRID; r++) {
        for (var c = 0; c < GRID; c++) {
          var cell = grid[r][c];
          if (cell && cell.kind === "normal" && !cell.power) {
            movable.push(cell);
          }
        }
      }
      for (var attempt = 0; attempt < 8; attempt++) {
        for (var i = movable.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmpColor = movable[i].color;
          movable[i].color = movable[j].color;
          movable[j].color = tmpColor;
        }
        if (findAllValidMoves().length > 0) break;
      }
      hintGroup = [];
      updateHud();
    }

    function showHint() {
      if (screenState !== "playing" || isAnimatingBonus) return;
      var moves = findAllValidMoves();
      if (moves.length === 0) {
        addFloatingText(4, 4, "SHUFFLE NEEDED!", "#facc15");
        return;
      }
      moves.sort(function (a, b) { return b.length - a.length; });
      hintGroup = moves[0];
      audio.tap();
    }

    function startLevel(lvl) {
      clearTimeout(bonusQueueTimer);
      isAnimatingBonus = false;
      mode = "level";
      currentLevel = Math.min(30, Math.max(1, lvl));
      var cfg = LEVELS[currentLevel - 1];
      score = 0;
      targetScore = cfg.target;
      movesLeft = cfg.moves;
      shufflesLeft = 2;
      comboCount = 0;
      hintGroup = [];
      particles = [];
      floatingTexts = [];
      buildBoard(cfg.frozenCount, cfg.steelCount);
      screenState = "playing";
      lastActionTime = performance.now();
      hideModal();
      updateHud();
    }

    function startEndless() {
      clearTimeout(bonusQueueTimer);
      isAnimatingBonus = false;
      mode = "endless";
      waveCount = 1;
      score = 0;
      shufflesLeft = 3;
      comboCount = 0;
      hintGroup = [];
      particles = [];
      floatingTexts = [];
      buildBoard(0, 0);
      screenState = "playing";
      lastActionTime = performance.now();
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
      showModal(
        "<h2>GO GO BLAST</h2>" +
        "<p>Tap matching neon cube clusters, craft explosive Power Cubes, and trigger chain reactions!</p>" +
        '<div class="ggb-btn-stack">' +
        '<button type="button" class="ggb-btn-primary" data-act="play">Play Level ' + currentLevel + "</button>" +
        '<button type="button" class="ggb-btn-secondary" data-act="levels">Level Select (30)</button>' +
        '<button type="button" class="ggb-btn-secondary" data-act="endless">Endless Mode</button>' +
        '<button type="button" class="ggb-btn-secondary" data-act="howto">How to Play</button>' +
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
        btns += '<button type="button" class="ggb-lvl-btn" data-lvl="' + i + '" ' + (unlocked ? "" : "disabled") + ">" + i + starsHtml + "</button>";
      }
      showModal(
        "<h2>Select Level</h2>" +
        '<div class="ggb-levels-grid">' + btns + "</div>" +
        '<button type="button" class="ggb-btn-secondary" data-act="menu">Back</button>'
      );
    }

    function showHowToPlay() {
      screenState = "howto";
      showModal(
        "<h2>How to Play</h2>" +
        "<p><strong>Tap 2+ matching cubes</strong> to blast them. Big blasts create Power Cubes:<br>" +
        "5+ = Row Blaster • 7+ = 3×3 Neon Bomb • 9+ = Color Nova.<br>" +
        "Frozen cubes (Lvl 10+) thaw on adjacent blasts. Steel cubes (Lvl 20+) require Power Cubes.<br>" +
        "Keyboard: Arrow Keys + Enter/Space, P = Pause, R = Restart.</p>" +
        '<button type="button" class="ggb-btn-primary" data-act="menu">Got It</button>'
      );
    }

    function pauseGame() {
      if (screenState !== "playing") return;
      screenState = "paused";
      showModal(
        "<h2>Paused</h2>" +
        "<p>Take a breather. Your reactor grid is waiting.</p>" +
        '<div class="ggb-btn-stack">' +
        '<button type="button" class="ggb-btn-primary" data-act="resume">Resume</button>' +
        '<button type="button" class="ggb-btn-secondary" data-act="retry">Restart</button>' +
        '<button type="button" class="ggb-btn-secondary" data-act="levels">Level Select</button>' +
        '<button type="button" class="ggb-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
    }

    function resumeGame() {
      if (screenState !== "paused") return;
      screenState = "playing";
      lastActionTime = performance.now();
      hideModal();
      updateHud();
    }

    function drawSymbol(symbol, cx, cy, r) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (symbol === "diamond") {
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
      } else if (symbol === "circle") {
        ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
      } else if (symbol === "triangle") {
        ctx.moveTo(cx, cy - r * 0.9);
        ctx.lineTo(cx + r * 0.85, cy + r * 0.75);
        ctx.lineTo(cx - r * 0.85, cy + r * 0.75);
        ctx.closePath();
      } else if (symbol === "square") {
        ctx.rect(cx - r * 0.7, cy - r * 0.7, r * 1.4, r * 1.4);
      } else {
        for (var p = 0; p < 5; p++) {
          var a1 = (p * 2 * Math.PI) / 5 - Math.PI / 2;
          var a2 = a1 + Math.PI / 5;
          var x1 = cx + Math.cos(a1) * r;
          var y1 = cy + Math.sin(a1) * r;
          var x2 = cx + Math.cos(a2) * (r * 0.45);
          var y2 = cy + Math.sin(a2) * (r * 0.45);
          if (p === 0) ctx.moveTo(x1, y1);
          else ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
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

      if (screenState === "playing" && !isAnimatingBonus && hintGroup.length === 0 && now - lastActionTime >= HINT_IDLE_MS) {
        var autoMoves = findAllValidMoves();
        if (autoMoves.length > 0) hintGroup = autoMoves[0];
      }

      var size = els.canvas.clientWidth;
      var cellSize = size / GRID;
      ctx.clearRect(0, 0, size, size);

      ctx.save();
      if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - dt);
        var sx = (Math.random() - 0.5) * shakeIntensity * 2;
        var sy = (Math.random() - 0.5) * shakeIntensity * 2;
        ctx.translate(sx, sy);
      }

      // Faint animated background grid
      gridOffset = (gridOffset + dt * 12) % cellSize;
      ctx.strokeStyle = "rgba(0, 243, 255, 0.06)";
      ctx.lineWidth = 1;
      for (var g = 0; g <= GRID; g++) {
        var p = g * cellSize;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }

      var hintSet = {};
      for (var h = 0; h < hintGroup.length; h++) {
        hintSet[hintGroup[h].r + "," + hintGroup[h].c] = true;
      }

      var hoverSet = {};
      if (hoverCell && screenState === "playing") {
        var hg = findGroup(hoverCell.r, hoverCell.c);
        for (var k = 0; k < hg.length; k++) hoverSet[hg[k].r + "," + hg[k].c] = true;
      }

      var pad = Math.max(2.5, cellSize * 0.08);
      for (var r = 0; r < GRID; r++) {
        for (var c = 0; c < GRID; c++) {
          var cube = grid[r] && grid[r][c];
          if (!cube) continue;
          cube.drawX += (c - cube.drawX) * Math.min(1, dt * 16);
          cube.drawY += (r - cube.drawY) * Math.min(1, dt * 16);
          cube.pulse += dt * 4;

          var x = cube.drawX * cellSize + pad;
          var y = cube.drawY * cellSize + pad;
          var w = cellSize - pad * 2;
          var key = r + "," + c;
          var isHint = !!hintSet[key];
          var isHover = !!hoverSet[key];

          if (cube.kind === "steel") {
            ctx.fillStyle = "#334155";
            ctx.strokeStyle = "#94a3b8";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x, y, w, w, 7);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = "rgba(255,255,255,0.25)";
            ctx.beginPath();
            ctx.moveTo(x + 6, y + 6);
            ctx.lineTo(x + w - 6, y + w - 6);
            ctx.moveTo(x + w - 6, y + 6);
            ctx.lineTo(x + 6, y + w - 6);
            ctx.stroke();
            continue;
          }

          var palette = COLORS[cube.color] || COLORS[0];
          ctx.save();
          ctx.fillStyle = palette.dark;
          ctx.strokeStyle = isHint ? "#ffffff" : palette.fill;
          ctx.lineWidth = isHint ? 2.8 : isHover ? 2.4 : 1.6;
          if (isHint) {
            ctx.shadowColor = "#ffffff";
            ctx.shadowBlur = 10 + Math.sin(cube.pulse * 2) * 4;
          } else if (cube.power || isHover) {
            ctx.shadowColor = palette.fill;
            ctx.shadowBlur = 12;
          }

          ctx.beginPath();
          ctx.roundRect(x, y, w, w, 8);
          ctx.fill();
          ctx.stroke();

          var innerGrad = ctx.createLinearGradient(x, y, x + w, y + w);
          innerGrad.addColorStop(0, palette.fill);
          innerGrad.addColorStop(1, palette.dark);
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = innerGrad;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, w - 4, w - 4, 6);
          ctx.fill();
          ctx.globalAlpha = 1;

          var cx = x + w / 2;
          var cy = y + w / 2;
          if (cube.power === "row") {
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x + 6, cy);
            ctx.lineTo(x + w - 6, cy);
            ctx.stroke();
          } else if (cube.power === "bomb") {
            ctx.fillStyle = "#fff";
            ctx.beginPath();
            ctx.arc(cx, cy, w * 0.24, 0, Math.PI * 2);
            ctx.fill();
          } else if (cube.power === "nova") {
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(cx, cy, w * 0.28, 0, Math.PI * 2);
            ctx.stroke();
            drawSymbol("star", cx, cy, w * 0.22);
          } else {
            drawSymbol(palette.symbol, cx, cy, w * 0.22);
          }

          if (cube.kind === "frozen") {
            ctx.fillStyle = "rgba(186, 230, 253, 0.45)";
            ctx.strokeStyle = "#e0f2fe";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x, y, w, w, 8);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      if (keyboardActive && screenState === "playing") {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(focusCell.c * cellSize + 2, focusCell.r * cellSize + 2, cellSize - 4, cellSize - 4);
      }

      for (var p = particles.length - 1; p >= 0; p--) {
        var pt = particles[p];
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(p, 1);
          continue;
        }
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
        if (ft.life <= 0) {
          floatingTexts.splice(f, 1);
          continue;
        }
        ft.y -= 38 * dt;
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

    function onCanvasPointerDown(ev) {
      keyboardActive = false;
      var cell = pointerToCell(ev);
      if (cell) handleCellAction(cell.r, cell.c);
    }

    function onCanvasPointerMove(ev) {
      hoverCell = pointerToCell(ev);
    }

    function onCanvasPointerLeave() {
      hoverCell = null;
    }

    function onKeyDown(ev) {
      if (screenState === "playing") {
        if (ev.key === "ArrowUp") { ev.preventDefault(); keyboardActive = true; focusCell.r = (focusCell.r + GRID - 1) % GRID; }
        else if (ev.key === "ArrowDown") { ev.preventDefault(); keyboardActive = true; focusCell.r = (focusCell.r + 1) % GRID; }
        else if (ev.key === "ArrowLeft") { ev.preventDefault(); keyboardActive = true; focusCell.c = (focusCell.c + GRID - 1) % GRID; }
        else if (ev.key === "ArrowRight") { ev.preventDefault(); keyboardActive = true; focusCell.c = (focusCell.c + 1) % GRID; }
        else if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); handleCellAction(focusCell.r, focusCell.c); }
        else if (ev.key === "p" || ev.key === "P") { pauseGame(); }
        else if (ev.key === "r" || ev.key === "R") { if (mode === "endless") startEndless(); else startLevel(currentLevel); }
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
      if (lvl) {
        startLevel(parseInt(lvl, 10));
        return;
      }
      if (act === "play") startLevel(currentLevel);
      else if (act === "endless") startEndless();
      else if (act === "levels") showLevelSelect();
      else if (act === "howto") showHowToPlay();
      else if (act === "menu") showStartMenu();
      else if (act === "resume") resumeGame();
      else if (act === "next") startLevel(currentLevel + 1);
      else if (act === "retry" || act === "replay") {
        if (mode === "endless") startEndless();
        else startLevel(currentLevel);
      }
    }

    function onSoundClick() {
      state.soundEnabled = !state.soundEnabled;
      saveState(state);
      if (state.soundEnabled) {
        audio.unlock();
        audio.click();
      }
      updateSoundButton();
    }

    function onRestartClick() {
      audio.unlock();
      audio.click();
      if (mode === "endless") startEndless();
      else startLevel(currentLevel);
    }

    function onExitClick() {
      audio.click();
      if (typeof opts.onExit === "function") opts.onExit();
    }

    function onShuffleClick() { shuffleBoard(false); }
    function onHintClick() { showHint(); }
    function onPauseClick() {
      audio.click();
      if (screenState === "paused") resumeGame();
      else pauseGame();
    }

    function onVisibilityChange() {
      if (document.hidden && screenState === "playing") {
        pauseGame();
      }
    }

    els.canvas.addEventListener("pointerdown", onCanvasPointerDown);
    els.canvas.addEventListener("pointermove", onCanvasPointerMove);
    els.canvas.addEventListener("pointerleave", onCanvasPointerLeave);
    els.modal.addEventListener("click", onModalClick);
    els.soundBtn.addEventListener("click", onSoundClick);
    els.restartBtn.addEventListener("click", onRestartClick);
    els.exitBtn.addEventListener("click", onExitClick);
    els.shuffleBtn.addEventListener("click", onShuffleClick);
    els.hintBtn.addEventListener("click", onHintClick);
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
        clearTimeout(bonusQueueTimer);
        if (rafId) window.cancelAnimationFrame(rafId);
        els.canvas.removeEventListener("pointerdown", onCanvasPointerDown);
        els.canvas.removeEventListener("pointermove", onCanvasPointerMove);
        els.canvas.removeEventListener("pointerleave", onCanvasPointerLeave);
        els.modal.removeEventListener("click", onModalClick);
        els.soundBtn.removeEventListener("click", onSoundClick);
        els.restartBtn.removeEventListener("click", onRestartClick);
        els.exitBtn.removeEventListener("click", onExitClick);
        els.shuffleBtn.removeEventListener("click", onShuffleClick);
        els.hintBtn.removeEventListener("click", onHintClick);
        els.pauseBtn.removeEventListener("click", onPauseClick);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("resize", resizeCanvas);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  window.createGoGoBlastGame = createGoGoBlastGame;
})();
