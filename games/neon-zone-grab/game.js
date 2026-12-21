(function () {
  "use strict";

  var GRID = 120;
  var TOTAL_CELLS = GRID * GRID;
  var CELL_PX = 18;
  var STORAGE_KEY = "neonZoneGrab_state";
  var MAX_PARTICLES = 150;

  var PALETTE = [
    { name: "Cyan", hex: "#00f3ff", fill: "rgba(0, 243, 255, 0.34)", trail: "#67f9ff" },
    { name: "Magenta", hex: "#ff2a85", fill: "rgba(255, 42, 133, 0.34)", trail: "#ff7ab3" },
    { name: "Lime", hex: "#22c55e", fill: "rgba(34, 197, 94, 0.34)", trail: "#6ee79c" },
    { name: "Yellow", hex: "#facc15", fill: "rgba(250, 204, 21, 0.34)", trail: "#fde047" },
    { name: "Purple", hex: "#b026ff", fill: "rgba(176, 38, 255, 0.34)", trail: "#d07bff" },
    { name: "Orange", hex: "#f97316", fill: "rgba(249, 115, 22, 0.34)", trail: "#fb923c" },
    { name: "Blue", hex: "#3b82f6", fill: "rgba(59, 130, 246, 0.34)", trail: "#93c5fd" }
  ];

  var POWER_TYPES = [
    { type: "speed", label: "SPEED", color: "#00f3ff" },
    { type: "shield", label: "SHIELD", color: "#22c55e" },
    { type: "freeze", label: "FREEZE", color: "#bae6fd" },
    { type: "pulse", label: "PULSE", color: "#facc15" }
  ];

  function defaultState() {
    return {
      bestPct: 0,
      bestKills: 0,
      wins: 0,
      colorIdx: 0,
      difficulty: "medium",
      botCount: 6,
      soundEnabled: true
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaultState();
      var s = defaultState();
      s.bestPct = Number.isFinite(parsed.bestPct) && parsed.bestPct >= 0 ? parsed.bestPct : 0;
      s.bestKills = Number.isFinite(parsed.bestKills) && parsed.bestKills >= 0 ? Math.floor(parsed.bestKills) : 0;
      s.wins = Number.isFinite(parsed.wins) && parsed.wins >= 0 ? Math.floor(parsed.wins) : 0;
      s.colorIdx = Number.isFinite(parsed.colorIdx) && parsed.colorIdx >= 0 && parsed.colorIdx < PALETTE.length ? Math.floor(parsed.colorIdx) : 0;
      if (["easy", "medium", "hard"].indexOf(parsed.difficulty) !== -1) s.difficulty = parsed.difficulty;
      if (Number.isFinite(parsed.botCount) && parsed.botCount >= 2 && parsed.botCount <= 6) s.botCount = Math.floor(parsed.botCount);
      s.soundEnabled = typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true;
      return s;
    } catch (e) {
      return defaultState();
    }
  }

  function saveState(st) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (e) {}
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

  AudioEngine.prototype.tone = function (f1, f2, dur, type, vol) {
    var st = this.getState();
    if (!st.soundEnabled || this.isPaused() || !this.ctx || this.ctx.state !== "running") return;
    try {
      var now = this.ctx.currentTime;
      var osc = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(f1, now);
      if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      g.gain.setValueAtTime(Math.max(0.01, Math.min(0.35, vol || 0.16)), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch (e) {}
  };

  AudioEngine.prototype.click = function () { this.tone(520, 680, 0.06, "triangle", 0.12); };
  AudioEngine.prototype.tick = function () { this.tone(240, 260, 0.025, "sine", 0.03); };
  AudioEngine.prototype.claim = function (cells) {
    var f = Math.min(1100, 320 + cells * 3);
    this.tone(f, f * 1.4, 0.18, "triangle", 0.2);
  };
  AudioEngine.prototype.kill = function () { this.tone(420, 960, 0.2, "sawtooth", 0.18); };
  AudioEngine.prototype.elim = function () { this.tone(240, 70, 0.34, "sawtooth", 0.22); };
  AudioEngine.prototype.power = function () { this.tone(540, 1080, 0.2, "sine", 0.18); };
  AudioEngine.prototype.shieldBreak = function () { this.tone(480, 180, 0.22, "square", 0.16); };
  AudioEngine.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 1.03, 0.16, "triangle", 0.18); }, i * 95);
    });
  };
  AudioEngine.prototype.lose = function () {
    var self = this;
    [340, 260, 180].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 0.85, 0.2, "sawtooth", 0.16); }, i * 120);
    });
  };

  function createNeonZoneGrabGame(container, options) {
    var opts = options || {};
    var state = loadState();
    var mode = "classic"; // classic | survival | solo
    var difficulty = state.difficulty || "medium";
    var botCount = state.botCount || 6;
    var powerUpsEnabled = true;

    var screenState = "start"; // start | howto | playing | spectate | paused | gameover
    var territory = new Uint8Array(TOTAL_CELLS);
    var trail = new Uint8Array(TOTAL_CELLS);
    var bfsQueue = new Int32Array((GRID + 2) * (GRID + 2));
    var bfsVisited = new Uint8Array((GRID + 2) * (GRID + 2));

    var tCanvas = document.createElement("canvas");
    tCanvas.width = GRID;
    tCanvas.height = GRID;
    var tCtx = tCanvas.getContext("2d");

    var actors = [];
    var powerUps = [];
    var particles = [];
    var floatingTexts = [];
    var matchTime = 180;
    var elapsedTime = 0;
    var freezeBotsTimer = 0;
    var spawnWaveTimer = 0;
    var nextBotId = 2;
    var shakeTimer = 0;
    var camX = (GRID * CELL_PX) / 2;
    var camY = (GRID * CELL_PX) / 2;

    var swipeStart = null;
    var rafId = null;
    var lastFrame = performance.now();
    var fpsSamples = [];
    var measuredFps = 60;
    var destroyed = false;

    var audio = new AudioEngine(function () { return state; }, function () { return screenState === "paused"; });

    container.innerHTML = [
      '<div class="nzg-shell">',
      '  <div class="nzg-hud">',
      '    <div class="nzg-hud-top">',
      '      <div class="nzg-title-group">',
      '        <span class="nzg-badge" id="nzg-mode-badge">CLASSIC</span>',
      '        <span class="nzg-game-name">NEON ZONE GRAB</span>',
      '      </div>',
      '      <div class="nzg-hud-actions">',
      '        <button type="button" class="nzg-icon-btn" id="nzg-restart-btn" aria-label="Restart">↻ Restart</button>',
      '        <button type="button" class="nzg-icon-btn" id="nzg-exit-btn" aria-label="Exit to arcade">Exit</button>',
      '      </div>',
      '    </div>',
      '    <div class="nzg-stats">',
      '      <div class="nzg-stat"><span class="nzg-stat-label">Territory</span><span class="nzg-stat-val" id="nzg-pct-val">0.0%</span></div>',
      '      <div class="nzg-stat"><span class="nzg-stat-label">Kills</span><span class="nzg-stat-val" id="nzg-kills-val">0</span></div>',
      '      <div class="nzg-stat"><span class="nzg-stat-label">Best %</span><span class="nzg-stat-val" id="nzg-best-val">0.0%</span></div>',
      '      <div class="nzg-stat"><span class="nzg-stat-label" id="nzg-time-label">Time</span><span class="nzg-stat-val" id="nzg-time-val">3:00</span></div>',
      '    </div>',
      '  </div>',
      '  <div class="nzg-stage">',
      '    <canvas class="nzg-canvas" id="nzg-canvas" aria-label="Neon Zone Grab arena"></canvas>',
      '    <div class="nzg-leaderboard" id="nzg-lb"><div class="nzg-lb-title">Top Territory</div><div id="nzg-lb-list"></div></div>',
      '    <div class="nzg-overlay" id="nzg-overlay"><div class="nzg-modal" id="nzg-modal"></div></div>',
      '  </div>',
      '  <div class="nzg-bottom">',
      '    <div class="nzg-dpad" aria-label="Directional controls">',
      '      <button type="button" class="nzg-dpad-btn nzg-dpad-up" data-dir="up" aria-label="Move up">▲</button>',
      '      <button type="button" class="nzg-dpad-btn nzg-dpad-left" data-dir="left" aria-label="Move left">◀</button>',
      '      <button type="button" class="nzg-dpad-btn nzg-dpad-down" data-dir="down" aria-label="Move down">▼</button>',
      '      <button type="button" class="nzg-dpad-btn nzg-dpad-right" data-dir="right" aria-label="Move right">▶</button>',
      '    </div>',
      '    <div class="nzg-actions-right">',
      '      <button type="button" class="nzg-ctrl-btn" id="nzg-sound-btn">🔊 Sound</button>',
      '      <button type="button" class="nzg-ctrl-btn" id="nzg-pause-btn">⏸ Pause</button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("\n");

    var els = {
      modeBadge: container.querySelector("#nzg-mode-badge"),
      restartBtn: container.querySelector("#nzg-restart-btn"),
      exitBtn: container.querySelector("#nzg-exit-btn"),
      pctVal: container.querySelector("#nzg-pct-val"),
      killsVal: container.querySelector("#nzg-kills-val"),
      bestVal: container.querySelector("#nzg-best-val"),
      timeLabel: container.querySelector("#nzg-time-label"),
      timeVal: container.querySelector("#nzg-time-val"),
      canvas: container.querySelector("#nzg-canvas"),
      lbList: container.querySelector("#nzg-lb-list"),
      overlay: container.querySelector("#nzg-overlay"),
      modal: container.querySelector("#nzg-modal"),
      soundBtn: container.querySelector("#nzg-sound-btn"),
      pauseBtn: container.querySelector("#nzg-pause-btn")
    };

    var ctx = els.canvas.getContext("2d");

    function idx(r, c) { return r * GRID + c; }

    function setTerritoryCell(r, c, ownerId, colorFill) {
      var i = idx(r, c);
      territory[i] = ownerId;
      tCtx.clearRect(c, r, 1, 1);
      if (ownerId > 0 && colorFill) {
        tCtx.fillStyle = colorFill;
        tCtx.fillRect(c, r, 1, 1);
      }
    }

    function recalcCounts() {
      var map = {};
      for (var i = 0; i < TOTAL_CELLS; i++) {
        var o = territory[i];
        if (o > 0) map[o] = (map[o] || 0) + 1;
      }
      for (var a = 0; a < actors.length; a++) {
        actors[a].cells = map[actors[a].id] || 0;
      }
    }

    function updateSoundBtn() {
      els.soundBtn.textContent = state.soundEnabled ? "🔊 Sound" : "🔇 Muted";
      els.soundBtn.setAttribute("aria-pressed", state.soundEnabled ? "true" : "false");
    }

    function formatTime(sec) {
      var s = Math.max(0, Math.ceil(sec));
      var m = Math.floor(s / 60);
      var rem = s % 60;
      return m + ":" + String(rem).padStart(2, "0");
    }

    function updateHud() {
      var player = actors[0];
      var pct = player ? (player.cells / TOTAL_CELLS) * 100 : 0;
      els.pctVal.textContent = pct.toFixed(1) + "%";
      els.killsVal.textContent = player ? String(player.kills) : "0";
      els.bestVal.textContent = state.bestPct.toFixed(1) + "%";

      if (mode === "classic") {
        els.modeBadge.textContent = "CLASSIC • " + difficulty.toUpperCase();
        els.timeLabel.textContent = "Time";
        els.timeVal.textContent = formatTime(matchTime);
      } else if (mode === "survival") {
        els.modeBadge.textContent = "SURVIVAL";
        els.timeLabel.textContent = "Survived";
        els.timeVal.textContent = formatTime(elapsedTime);
      } else {
        els.modeBadge.textContent = "SOLO 50%";
        els.timeLabel.textContent = "Time";
        els.timeVal.textContent = formatTime(elapsedTime);
      }

      var sorted = actors.slice().filter(function (a) { return a.alive; }).sort(function (a, b) { return b.cells - a.cells; }).slice(0, 5);
      els.lbList.innerHTML = sorted.map(function (a) {
        var p = ((a.cells / TOTAL_CELLS) * 100).toFixed(1);
        return '<div class="nzg-lb-row"><span class="nzg-lb-name"><span class="nzg-lb-dot" style="background:' + a.palette.hex + '"></span>' + a.name + "</span><span>" + p + "%</span></div>";
      }).join("");

      updateSoundBtn();
    }

    function spawnActor(id, name, isBot, palIdx) {
      var sr = 10 + Math.floor(Math.random() * (GRID - 20));
      var sc = 10 + Math.floor(Math.random() * (GRID - 20));
      for (var attempt = 0; attempt < 25; attempt++) {
        var ok = true;
        for (var dr = -3; dr <= 3 && ok; dr++) {
          for (var dc = -3; dc <= 3; dc++) {
            if (territory[idx(sr + dr, sc + dc)] !== 0 || trail[idx(sr + dr, sc + dc)] !== 0) {
              ok = false; break;
            }
          }
        }
        if (ok) break;
        sr = 10 + Math.floor(Math.random() * (GRID - 20));
        sc = 10 + Math.floor(Math.random() * (GRID - 20));
      }

      var pal = PALETTE[palIdx % PALETTE.length];
      for (var r = sr - 2; r <= sr + 2; r++) {
        for (var c = sc - 2; c <= sc + 2; c++) {
          setTerritoryCell(r, c, id, pal.fill);
        }
      }

      var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      var d = dirs[Math.floor(Math.random() * dirs.length)];
      return {
        id: id,
        name: name,
        isBot: isBot,
        palette: pal,
        r: sr,
        c: sc,
        prevR: sr,
        prevC: sc,
        dr: d[0],
        dc: d[1],
        nextDr: d[0],
        nextDc: d[1],
        progress: 0,
        alive: true,
        kills: 0,
        cells: 25,
        trailCells: [],
        speedTimer: 0,
        shield: false,
        botExploreLeft: 4
      };
    }

    function spawnParticles(r, c, color, count) {
      var px = (c + 0.5) * CELL_PX;
      var py = (r + 0.5) * CELL_PX;
      for (var i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        var a = Math.random() * Math.PI * 2;
        var sp = 50 + Math.random() * 180;
        particles.push({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.3, maxLife: 0.75, size: 3 + Math.random() * 4, color: color });
      }
    }

    function addText(r, c, text, color) {
      floatingTexts.push({ x: (c + 0.5) * CELL_PX, y: r * CELL_PX, text: text, color: color, life: 1.0, maxLife: 1.0 });
    }

    function claimTerritory(actor) {
      if (actor.trailCells.length === 0) return;
      var id = actor.id;
      var fill = actor.palette.fill;

      for (var i = 0; i < actor.trailCells.length; i++) {
        var tc = actor.trailCells[i];
        trail[idx(tc.r, tc.c)] = 0;
        setTerritoryCell(tc.r, tc.c, id, fill);
      }
      var trailCount = actor.trailCells.length;
      actor.trailCells = [];

      // Find bounding box of actor's territory
      var minR = GRID, maxR = -1, minC = GRID, maxC = -1;
      for (var r = 0; r < GRID; r++) {
        for (var c = 0; c < GRID; c++) {
          if (territory[idx(r, c)] === id) {
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
            if (c < minC) minC = c;
            if (c > maxC) maxC = c;
          }
        }
      }

      if (maxR < minR) return;
      minR = Math.max(0, minR - 1);
      maxR = Math.min(GRID - 1, maxR + 1);
      minC = Math.max(0, minC - 1);
      maxC = Math.min(GRID - 1, maxC + 1);

      var w = maxC - minC + 3;
      var h = maxR - minR + 3;
      bfsVisited.fill(0, 0, w * h);

      var head = 0, tail = 0;
      bfsQueue[tail++] = 0;
      bfsVisited[0] = 1;

      while (head < tail) {
        var cur = bfsQueue[head++];
        var br = Math.floor(cur / w);
        var bc = cur % w;
        var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (var d = 0; d < dirs.length; d++) {
          var nr = br + dirs[d][0];
          var nc = bc + dirs[d][1];
          if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
          var vIdx = nr * w + nc;
          if (bfsVisited[vIdx]) continue;
          var gr = minR - 1 + nr;
          var gc = minC - 1 + nc;
          if (gr >= 0 && gr < GRID && gc >= 0 && gc < GRID && territory[idx(gr, gc)] === id) continue;
          bfsVisited[vIdx] = 1;
          bfsQueue[tail++] = vIdx;
        }
      }

      var enclosed = 0;
      for (var r2 = minR; r2 <= maxR; r2++) {
        for (var c2 = minC; c2 <= maxC; c2++) {
          var vr = r2 - minR + 1;
          var vc = c2 - minC + 1;
          if (!bfsVisited[vr * w + vc] && territory[idx(r2, c2)] !== id) {
            setTerritoryCell(r2, c2, id, fill);
            enclosed++;
          }
        }
      }

      recalcCounts();
      var totalGained = trailCount + enclosed;
      if (!actor.isBot && totalGained > 0) {
        var pctGain = ((totalGained / TOTAL_CELLS) * 100).toFixed(1);
        audio.claim(totalGained);
        addText(actor.r, actor.c, "CLAIMED +" + pctGain + "%", actor.palette.hex);
        var pPct = (actor.cells / TOTAL_CELLS) * 100;
        if (pPct > state.bestPct) { state.bestPct = parseFloat(pPct.toFixed(1)); saveState(state); }
        if (typeof opts.onScoreChange === "function") opts.onScoreChange(Math.round(pPct * 10));
      }
    }

    function eliminateActor(actor, killer) {
      if (!actor.alive) return;
      actor.alive = false;
      spawnParticles(actor.r, actor.c, actor.palette.hex, 22);
      for (var i = 0; i < TOTAL_CELLS; i++) {
        if (territory[i] === actor.id) {
          var r = Math.floor(i / GRID), c = i % GRID;
          setTerritoryCell(r, c, 0, null);
        }
        if (trail[i] === actor.id) trail[i] = 0;
      }
      actor.trailCells = [];
      actor.cells = 0;

      if (killer && killer.id !== actor.id) {
        killer.kills++;
        if (!killer.isBot) {
          audio.kill();
          shakeTimer = 0.25;
          addText(actor.r, actor.c, "ELIMINATED " + actor.name + "!", "#facc15");
          if (killer.kills > state.bestKills) { state.bestKills = killer.kills; saveState(state); }
        }
      }

      if (!actor.isBot) {
        audio.elim();
        shakeTimer = 0.3;
        onPlayerEliminated();
      }
      recalcCounts();
      updateHud();
    }

    function chooseBotDir(bot) {
      var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      var valid = [];
      for (var i = 0; i < dirs.length; i++) {
        var dr = dirs[i][0], dc = dirs[i][1];
        if (dr === -bot.dr && dc === -bot.dc) continue;
        var nr = bot.r + dr, nc = bot.c + dc;
        if (nr < 1 || nr >= GRID - 1 || nc < 1 || nc >= GRID - 1) continue;
        if (trail[idx(nr, nc)] === bot.id) continue;
        valid.push({ dr: dr, dc: dc, nr: nr, nc: nc });
      }
      if (valid.length === 0) return;

      // Hunt nearby enemy trail on medium/hard
      if (difficulty !== "easy") {
        for (var v = 0; v < valid.length; v++) {
          var trOwner = trail[idx(valid[v].nr, valid[v].nc)];
          if (trOwner > 0 && trOwner !== bot.id) {
            bot.nextDr = valid[v].dr;
            bot.nextDc = valid[v].dc;
            return;
          }
        }
      }

      var maxTrail = difficulty === "easy" ? 7 : difficulty === "medium" ? 13 : 18;
      if (bot.trailCells.length >= maxTrail) {
        // Return toward nearest own territory
        var bestDir = valid[0];
        var bestDist = 1e9;
        for (var v2 = 0; v2 < valid.length; v2++) {
          var cand = valid[v2];
          if (territory[idx(cand.nr, cand.nc)] === bot.id) {
            bot.nextDr = cand.dr; bot.nextDc = cand.dc; return;
          }
          // Sample distance to bot's center/own cells
          var minD = 1e9;
          for (var s = 0; s < 15; s++) {
            var rr = Math.floor(Math.random() * GRID);
            var cc = Math.floor(Math.random() * GRID);
            if (territory[idx(rr, cc)] === bot.id) {
              var d = Math.abs(rr - cand.nr) + Math.abs(cc - cand.nc);
              if (d < minD) minD = d;
            }
          }
          if (minD < bestDist) { bestDist = minD; bestDir = cand; }
        }
        bot.nextDr = bestDir.dr;
        bot.nextDc = bestDir.dc;
        return;
      }

      bot.botExploreLeft--;
      if (bot.botExploreLeft <= 0 || valid.every(function (x) { return x.dr !== bot.dr || x.dc !== bot.dc; })) {
        var pick = valid[Math.floor(Math.random() * valid.length)];
        bot.nextDr = pick.dr;
        bot.nextDc = pick.dc;
        bot.botExploreLeft = 2 + Math.floor(Math.random() * 6);
      }
    }

    function stepActorCell(actor) {
      if (!actor.alive) return;
      actor.prevR = actor.r;
      actor.prevC = actor.c;
      actor.dr = actor.nextDr;
      actor.dc = actor.nextDc;
      actor.r += actor.dr;
      actor.c += actor.dc;

      if (actor.r < 0 || actor.r >= GRID || actor.c < 0 || actor.c >= GRID) {
        actor.r = Math.max(0, Math.min(GRID - 1, actor.r));
        actor.c = Math.max(0, Math.min(GRID - 1, actor.c));
        eliminateActor(actor, null);
        return;
      }

      var cellIdx = idx(actor.r, actor.c);

      // Trail hit check
      var tOwnerId = trail[cellIdx];
      if (tOwnerId > 0) {
        if (tOwnerId === actor.id) {
          if (actor.shield) {
            actor.shield = false;
            audio.shieldBreak();
          } else {
            eliminateActor(actor, null);
            return;
          }
        } else {
          var owner = actors.find(function (a) { return a.id === tOwnerId; });
          if (owner && owner.alive) {
            if (owner.shield) {
              owner.shield = false;
              audio.shieldBreak();
            } else {
              eliminateActor(owner, actor);
            }
          }
        }
      }

      // Power-ups
      for (var p = powerUps.length - 1; p >= 0; p--) {
        var pu = powerUps[p];
        if (pu.r === actor.r && pu.c === actor.c) {
          powerUps.splice(p, 1);
          if (!actor.isBot) audio.power();
          if (pu.type === "speed") actor.speedTimer = 4;
          else if (pu.type === "shield") actor.shield = true;
          else if (pu.type === "freeze" && !actor.isBot) freezeBotsTimer = 3;
          else if (pu.type === "pulse") {
            for (var pr = Math.max(0, actor.r - 2); pr <= Math.min(GRID - 1, actor.r + 2); pr++) {
              for (var pc = Math.max(0, actor.c - 2); pc <= Math.min(GRID - 1, actor.c + 2); pc++) {
                setTerritoryCell(pr, pc, actor.id, actor.palette.fill);
              }
            }
            recalcCounts();
          }
          if (!actor.isBot) addText(actor.r, actor.c, pu.label + "!", pu.color);
        }
      }

      // Trail or Claim
      if (territory[cellIdx] === actor.id) {
        if (actor.trailCells.length > 0) claimTerritory(actor);
      } else {
        trail[cellIdx] = actor.id;
        actor.trailCells.push({ r: actor.r, c: actor.c });
        if (!actor.isBot) audio.tick();
      }

      // Head-on collisions
      for (var j = 0; j < actors.length; j++) {
        var other = actors[j];
        if (other.id !== actor.id && other.alive && other.r === actor.r && other.c === actor.c) {
          if (actor.cells > other.cells) eliminateActor(other, actor);
          else if (other.cells > actor.cells) eliminateActor(actor, other);
        }
      }

      if (actor.isBot && actor.alive) chooseBotDir(actor);
    }

    function spawnPowerUp() {
      if (!powerUpsEnabled || powerUps.length >= 4) return;
      var pt = POWER_TYPES[Math.floor(Math.random() * POWER_TYPES.length)];
      powerUps.push({
        r: 6 + Math.floor(Math.random() * (GRID - 12)),
        c: 6 + Math.floor(Math.random() * (GRID - 12)),
        type: pt.type,
        label: pt.label,
        color: pt.color
      });
    }

    function onPlayerEliminated() {
      var player = actors[0];
      var pct = player ? ((player.cells / TOTAL_CELLS) * 100).toFixed(1) : "0.0";
      if (mode === "classic") {
        screenState = "spectate";
        showModal(
          "<h2>Eliminated!</h2>" +
          "<p>You were knocked out!<br>Kills: <strong>" + player.kills + "</strong></p>" +
          '<div class="nzg-btn-stack">' +
          '<button type="button" class="nzg-btn-primary" data-act="spectate">Spectate Bots</button>' +
          '<button type="button" class="nzg-btn-secondary" data-act="restart">Play Again</button>' +
          '<button type="button" class="nzg-btn-secondary" data-act="menu">Main Menu</button>' +
          "</div>"
        );
      } else {
        endMatch(false, "Eliminated after " + formatTime(elapsedTime) + " (Peak: " + pct + "%)");
      }
    }

    function endMatch(won, reason) {
      screenState = "gameover";
      if (won) { state.wins++; audio.win(); }
      else audio.lose();
      saveState(state);

      var player = actors[0];
      var pct = player ? ((player.cells / TOTAL_CELLS) * 100).toFixed(1) : "0.0";
      showModal(
        "<h2>" + (won ? "Arena Victory!" : "Match Over") + "</h2>" +
        "<p>" + reason + "<br>Territory: <strong>" + pct + "%</strong> • Kills: <strong>" + (player ? player.kills : 0) + "</strong></p>" +
        '<div class="nzg-btn-stack">' +
        '<button type="button" class="nzg-btn-primary" data-act="restart">Play Again</button>' +
        '<button type="button" class="nzg-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") opts.onGameOver({ won: won, mode: mode, pct: parseFloat(pct), kills: player ? player.kills : 0 });
    }

    function startMatch(selectedMode) {
      mode = selectedMode || mode;
      state.difficulty = difficulty;
      state.botCount = botCount;
      saveState(state);

      territory.fill(0);
      trail.fill(0);
      tCtx.clearRect(0, 0, GRID, GRID);
      actors = [];
      powerUps = [];
      particles = [];
      floatingTexts = [];
      matchTime = 180;
      elapsedTime = 0;
      freezeBotsTimer = 0;
      spawnWaveTimer = 0;
      nextBotId = 2;

      var player = spawnActor(1, "You", false, state.colorIdx);
      actors.push(player);

      var count = mode === "solo" ? 0 : mode === "survival" ? 3 : botCount;
      for (var b = 0; b < count; b++) {
        var palIdx = (state.colorIdx + 1 + b) % PALETTE.length;
        actors.push(spawnActor(nextBotId++, "Bot " + (b + 1), true, palIdx));
      }

      recalcCounts();
      camX = (player.c + 0.5) * CELL_PX;
      camY = (player.r + 0.5) * CELL_PX;
      for (var pu = 0; pu < 3; pu++) spawnPowerUp();

      screenState = "playing";
      hideModal();
      updateHud();
    }

    function showModal(html) {
      els.modal.innerHTML = html;
      els.overlay.hidden = false;
    }

    function hideModal() {
      els.overlay.hidden = true;
    }

    function showStartMenu() {
      screenState = "start";
      var swatches = PALETTE.map(function (p, i) {
        return '<button type="button" class="nzg-color-swatch ' + (state.colorIdx === i ? "is-active" : "") + '" data-col="' + i + '" style="background:' + p.hex + '" aria-label="Color ' + p.name + '"></button>';
      }).join("");
      showModal(
        "<h2>NEON ZONE GRAB</h2>" +
        "<p>Draw neon trails, close loops to claim territory, and sever bot trails!</p>" +
        '<div class="nzg-colors-row">' + swatches + "</div>" +
        '<div class="nzg-opt-row">' +
        '<button type="button" class="nzg-opt-btn ' + (difficulty === "easy" ? "is-active" : "") + '" data-diff="easy">Easy Bots</button>' +
        '<button type="button" class="nzg-opt-btn ' + (difficulty === "medium" ? "is-active" : "") + '" data-diff="medium">Medium</button>' +
        '<button type="button" class="nzg-opt-btn ' + (difficulty === "hard" ? "is-active" : "") + '" data-diff="hard">Hard Bots</button>' +
        "</div>" +
        '<div class="nzg-btn-stack">' +
        '<button type="button" class="nzg-btn-primary" data-mode="classic">Classic (3m vs ' + botCount + " Bots)</button>" +
        '<button type="button" class="nzg-btn-secondary" data-mode="survival">Survival (Endless Bots)</button>' +
        '<button type="button" class="nzg-btn-secondary" data-mode="solo">Solo Challenge (Reach 50%)</button>' +
        '<button type="button" class="nzg-btn-secondary" data-act="howto">How to Play</button>' +
        "</div>"
      );
    }

    function showHowToPlay() {
      screenState = "howto";
      showModal(
        "<h2>How to Play</h2>" +
        "<p>Leave your territory to draw a trail. Return to your territory to flood-fill the enclosed area.<br>" +
        "Touch any bot&rsquo;s open trail to eliminate them! Hitting a wall or your own trail eliminates you.<br>" +
        "<strong>Controls:</strong> Arrow Keys / WASD, Swipe, or D-Pad. P = Pause, R = Restart.</p>" +
        '<button type="button" class="nzg-btn-primary" data-act="menu">Back</button>'
      );
    }

    function pauseGame() {
      if (screenState !== "playing") return;
      screenState = "paused";
      showModal(
        "<h2>Paused</h2>" +
        "<p>Arena paused.</p>" +
        '<div class="nzg-btn-stack">' +
        '<button type="button" class="nzg-btn-primary" data-act="resume">Resume</button>' +
        '<button type="button" class="nzg-btn-secondary" data-act="restart">Restart</button>' +
        '<button type="button" class="nzg-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
    }

    function resumeGame() {
      if (screenState !== "paused") return;
      screenState = "playing";
      hideModal();
    }

    function resizeCanvas() {
      var rect = els.canvas.parentElement.getBoundingClientRect();
      var w = Math.max(240, Math.floor(rect.width));
      var h = Math.max(240, Math.floor(rect.height));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      els.canvas.width = w * dpr;
      els.canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function render(now) {
      if (destroyed) return;
      var rawDt = Math.max(0.001, (now - lastFrame) / 1000);
      var dt = Math.min(0.05, rawDt);
      lastFrame = now;

      fpsSamples.push(1 / rawDt);
      if (fpsSamples.length > 30) fpsSamples.shift();
      var sum = 0;
      for (var fs = 0; fs < fpsSamples.length; fs++) sum += fpsSamples[fs];
      measuredFps = Math.round(sum / fpsSamples.length);

      if (screenState === "playing" || (screenState === "spectate" && els.overlay.hidden)) {
        elapsedTime += dt;
        if (freezeBotsTimer > 0) freezeBotsTimer = Math.max(0, freezeBotsTimer - dt);
        if (powerUps.length < 4 && Math.random() < dt * 0.35) spawnPowerUp();

        if (mode === "classic") {
          var prevT = Math.ceil(matchTime);
          matchTime = Math.max(0, matchTime - dt);
          if (Math.ceil(matchTime) !== prevT) updateHud();
          if (matchTime <= 0 && screenState === "playing") {
            var sorted = actors.slice().filter(function (a) { return a.alive; }).sort(function (a, b) { return b.cells - a.cells; });
            var won = sorted[0] && sorted[0].id === 1;
            endMatch(won, won ? "You owned the most territory!" : (sorted[0] ? sorted[0].name + " won the arena!" : "Time up!"));
          }
        } else if (mode === "survival") {
          spawnWaveTimer += dt;
          if (spawnWaveTimer >= 18 && actors.filter(function (a) { return a.alive; }).length < 8) {
            spawnWaveTimer = 0;
            actors.push(spawnActor(nextBotId++, "Bot " + (nextBotId - 1), true, nextBotId % PALETTE.length));
          }
          if (Math.floor(elapsedTime) !== Math.floor(elapsedTime - dt)) updateHud();
        } else if (mode === "solo") {
          if (Math.floor(elapsedTime) !== Math.floor(elapsedTime - dt)) updateHud();
          var p0 = actors[0];
          if (p0 && (p0.cells / TOTAL_CELLS) * 100 >= 50) {
            endMatch(true, "50% Territory Claimed in " + formatTime(elapsedTime) + "!");
          }
        }

        for (var a = 0; a < actors.length; a++) {
          var act = actors[a];
          if (!act.alive) continue;
          if (act.isBot && freezeBotsTimer > 0) continue;
          if (act.speedTimer > 0) act.speedTimer = Math.max(0, act.speedTimer - dt);
          var baseSpeed = act.speedTimer > 0 ? 13.5 : 9.2;
          act.progress += baseSpeed * dt;
          while (act.progress >= 1 && act.alive) {
            act.progress -= 1;
            stepActorCell(act);
          }
        }

        var aliveBots = 0;
        for (var ab = 1; ab < actors.length; ab++) if (actors[ab].alive) aliveBots++;
        if (mode === "classic" && aliveBots === 0 && screenState === "playing") {
          endMatch(true, "All bots eliminated!");
        }
      }

      var vw = els.canvas.clientWidth;
      var vh = els.canvas.clientHeight;
      var camTarget = actors[0] && actors[0].alive ? actors[0] : actors.find(function (a) { return a.alive; }) || actors[0];
      if (camTarget) {
        var tx = (camTarget.prevC + (camTarget.c - camTarget.prevC) * camTarget.progress + 0.5) * CELL_PX;
        var ty = (camTarget.prevR + (camTarget.r - camTarget.prevR) * camTarget.progress + 0.5) * CELL_PX;
        camX += (tx - camX) * Math.min(1, dt * 10);
        camY += (ty - camY) * Math.min(1, dt * 10);
      }

      ctx.clearRect(0, 0, vw, vh);
      ctx.save();
      if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - dt);
        ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      }
      ctx.translate(vw / 2 - camX, vh / 2 - camY);

      // Arena border & subtle grid
      var arenaPx = GRID * CELL_PX;
      ctx.fillStyle = "#060a1d";
      ctx.fillRect(0, 0, arenaPx, arenaPx);

      var startC = Math.max(0, Math.floor((camX - vw / 2) / CELL_PX));
      var endC = Math.min(GRID, Math.ceil((camX + vw / 2) / CELL_PX));
      var startR = Math.max(0, Math.floor((camY - vh / 2) / CELL_PX));
      var endR = Math.min(GRID, Math.ceil((camY + vh / 2) / CELL_PX));

      ctx.strokeStyle = "rgba(0, 243, 255, 0.06)";
      ctx.lineWidth = 1;
      for (var gc = startC; gc <= endC; gc++) {
        ctx.beginPath(); ctx.moveTo(gc * CELL_PX, startR * CELL_PX); ctx.lineTo(gc * CELL_PX, endR * CELL_PX); ctx.stroke();
      }
      for (var gr = startR; gr <= endR; gr++) {
        ctx.beginPath(); ctx.moveTo(startC * CELL_PX, gr * CELL_PX); ctx.lineTo(endC * CELL_PX, gr * CELL_PX); ctx.stroke();
      }

      // Cached territory layer
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tCanvas, 0, 0, arenaPx, arenaPx);
      ctx.imageSmoothingEnabled = true;

      // Visible trails
      for (var r2 = startR; r2 < endR; r2++) {
        for (var c2 = startC; c2 < endC; c2++) {
          var trId = trail[idx(r2, c2)];
          if (trId > 0) {
            var ow = actors.find(function (a) { return a.id === trId; });
            ctx.fillStyle = ow ? ow.palette.trail : "#ffffff";
            ctx.fillRect(c2 * CELL_PX + 2, r2 * CELL_PX + 2, CELL_PX - 4, CELL_PX - 4);
          }
        }
      }

      // Power-ups
      for (var p = 0; p < powerUps.length; p++) {
        var pu = powerUps[p];
        ctx.fillStyle = pu.color;
        ctx.beginPath();
        ctx.arc((pu.c + 0.5) * CELL_PX, (pu.r + 0.5) * CELL_PX, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Actors
      for (var k = 0; k < actors.length; k++) {
        var ac = actors[k];
        if (!ac.alive) continue;
        var ax = (ac.prevC + (ac.c - ac.prevC) * ac.progress) * CELL_PX;
        var ay = (ac.prevR + (ac.r - ac.prevR) * ac.progress) * CELL_PX;
        ctx.save();
        ctx.shadowColor = ac.palette.hex;
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = ac.palette.hex;
        ctx.lineWidth = 3;
        ctx.fillRect(ax + 1, ay + 1, CELL_PX - 2, CELL_PX - 2);
        ctx.strokeRect(ax + 1, ay + 1, CELL_PX - 2, CELL_PX - 2);
        if (ac.shield) {
          ctx.strokeStyle = "#22c55e";
          ctx.beginPath();
          ctx.arc(ax + CELL_PX / 2, ay + CELL_PX / 2, CELL_PX * 0.75, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Arena outer wall
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 4;
      ctx.strokeRect(0, 0, arenaPx, arenaPx);

      // Particles & Floating text
      for (var pt = particles.length - 1; pt >= 0; pt--) {
        var par = particles[pt];
        par.life -= dt;
        if (par.life <= 0) { particles.splice(pt, 1); continue; }
        par.x += par.vx * dt; par.y += par.vy * dt;
        ctx.globalAlpha = Math.max(0, par.life / par.maxLife);
        ctx.fillStyle = par.color;
        ctx.fillRect(par.x, par.y, par.size, par.size);
      }
      ctx.globalAlpha = 1;

      for (var ft = floatingTexts.length - 1; ft >= 0; ft--) {
        var f = floatingTexts[ft];
        f.life -= dt;
        if (f.life <= 0) { floatingTexts.splice(ft, 1); continue; }
        f.y -= 28 * dt;
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        ctx.font = "800 14px Inter, Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Minimap (bottom-left)
      var mmSize = 84;
      var mx = 10, my = vh - mmSize - 10;
      ctx.save();
      ctx.fillStyle = "rgba(5, 8, 22, 0.8)";
      ctx.strokeStyle = "rgba(0, 243, 255, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(mx, my, mmSize, mmSize);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tCanvas, mx, my, mmSize, mmSize);
      ctx.strokeRect(mx, my, mmSize, mmSize);
      if (actors[0] && actors[0].alive) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(mx + (actors[0].c / GRID) * mmSize - 2, my + (actors[0].r / GRID) * mmSize - 2, 4, 4);
      }
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    }

    function setPlayerDir(dr, dc) {
      var p = actors[0];
      if (!p || !p.alive || screenState !== "playing") return;
      if (dr === -p.dr && dc === -p.dc) return;
      p.nextDr = dr;
      p.nextDc = dc;
    }

    function onKeyDown(ev) {
      if (screenState === "playing") {
        audio.unlock();
        if (ev.key === "ArrowUp" || ev.key === "w" || ev.key === "W") { ev.preventDefault(); setPlayerDir(-1, 0); }
        else if (ev.key === "ArrowDown" || ev.key === "s" || ev.key === "S") { ev.preventDefault(); setPlayerDir(1, 0); }
        else if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") { ev.preventDefault(); setPlayerDir(0, -1); }
        else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") { ev.preventDefault(); setPlayerDir(0, 1); }
        else if (ev.key === "p" || ev.key === "P") pauseGame();
        else if (ev.key === "r" || ev.key === "R") startMatch(mode);
      } else if (screenState === "paused" && (ev.key === "p" || ev.key === "P")) {
        resumeGame();
      }
    }

    function onTouchStart(ev) {
      audio.unlock();
      if (ev.touches && ev.touches[0]) {
        swipeStart = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
      }
    }

    function onTouchMove(ev) {
      if (!swipeStart || !ev.touches || !ev.touches[0]) return;
      var dx = ev.touches[0].clientX - swipeStart.x;
      var dy = ev.touches[0].clientY - swipeStart.y;
      if (Math.hypot(dx, dy) < 20) return;
      if (Math.abs(dx) > Math.abs(dy)) setPlayerDir(0, dx > 0 ? 1 : -1);
      else setPlayerDir(dy > 0 ? 1 : -1, 0);
      swipeStart = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
    }

    function onDpadClick(ev) {
      var btn = ev.target.closest("[data-dir]");
      if (!btn) return;
      audio.unlock();
      var d = btn.getAttribute("data-dir");
      if (d === "up") setPlayerDir(-1, 0);
      else if (d === "down") setPlayerDir(1, 0);
      else if (d === "left") setPlayerDir(0, -1);
      else if (d === "right") setPlayerDir(0, 1);
    }

    function onModalClick(ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      audio.unlock();
      audio.click();
      var col = btn.getAttribute("data-col");
      var diff = btn.getAttribute("data-diff");
      var m = btn.getAttribute("data-mode");
      var act = btn.getAttribute("data-act");
      if (col !== null) { state.colorIdx = parseInt(col, 10); saveState(state); showStartMenu(); return; }
      if (diff) { difficulty = diff; showStartMenu(); return; }
      if (m) { startMatch(m); return; }
      if (act === "howto") showHowToPlay();
      else if (act === "menu") showStartMenu();
      else if (act === "resume") resumeGame();
      else if (act === "restart") startMatch(mode);
      else if (act === "spectate") { hideModal(); }
    }

    function onSoundClick() {
      state.soundEnabled = !state.soundEnabled;
      saveState(state);
      if (state.soundEnabled) { audio.unlock(); audio.click(); }
      updateSoundBtn();
    }

    function onPauseClick() {
      audio.click();
      if (screenState === "paused") resumeGame();
      else pauseGame();
    }

    function onRestartClick() {
      audio.unlock();
      audio.click();
      startMatch(mode);
    }

    function onExitClick() {
      audio.click();
      if (typeof opts.onExit === "function") opts.onExit();
    }

    function onVisibilityChange() {
      if (document.hidden && screenState === "playing") pauseGame();
    }

    var dpad = container.querySelector(".nzg-dpad");
    els.canvas.addEventListener("touchstart", onTouchStart, { passive: true });
    els.canvas.addEventListener("touchmove", onTouchMove, { passive: true });
    dpad.addEventListener("click", onDpadClick);
    els.modal.addEventListener("click", onModalClick);
    els.soundBtn.addEventListener("click", onSoundClick);
    els.pauseBtn.addEventListener("click", onPauseClick);
    els.restartBtn.addEventListener("click", onRestartClick);
    els.exitBtn.addEventListener("click", onExitClick);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", onVisibilityChange);

    resizeCanvas();
    showStartMenu();
    updateHud();
    rafId = window.requestAnimationFrame(render);

    return {
      start: function () { startMatch(mode); },
      pause: pauseGame,
      resume: resumeGame,
      restart: onRestartClick,
      getFps: function () { return measuredFps; },
      destroy: function () {
        destroyed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        els.canvas.removeEventListener("touchstart", onTouchStart);
        els.canvas.removeEventListener("touchmove", onTouchMove);
        dpad.removeEventListener("click", onDpadClick);
        els.modal.removeEventListener("click", onModalClick);
        els.soundBtn.removeEventListener("click", onSoundClick);
        els.pauseBtn.removeEventListener("click", onPauseClick);
        els.restartBtn.removeEventListener("click", onRestartClick);
        els.exitBtn.removeEventListener("click", onExitClick);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("resize", resizeCanvas);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  window.createNeonZoneGrabGame = createNeonZoneGrabGame;
})();
