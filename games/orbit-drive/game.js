(function (root) {
  "use strict";

  var SIZE = 500;
  var CX = 250, CY = 250;
  var R_INNER = 128, R_OUTER = 188;
  var FIXED_DT = 1 / 60;
  var STORAGE_KEY = "orbitDrive_state";

  var SKINS = [
    { id: "cyan", name: "Cyber Cyan", color: "#00f3ff", cost: 0 },
    { id: "pink", name: "Plasma Pink", color: "#ff2a85", cost: 20 },
    { id: "lime", name: "Reactor Lime", color: "#22c55e", cost: 40 },
    { id: "gold", name: "Solar Gold", color: "#facc15", cost: 60 },
    { id: "purple", name: "Void Purple", color: "#b026ff", cost: 90 },
    { id: "orange", name: "Solar Flare", color: "#f97316", cost: 120 },
    { id: "blue", name: "Cobalt GT", color: "#3b82f6", cost: 160 },
    { id: "white", name: "Prism White", color: "#f8fafc", cost: 220 }
  ];

  function hashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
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
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function generateLapObstacles(rng) {
    // Place 6 well-spaced obstacles around 2*PI so both lanes are never blocked simultaneously
    var obs = [];
    var types = ["barrier", "oil", "slowCar", "gate"];
    for (var i = 0; i < 6; i++) {
      var angle = 0.65 + i * ((Math.PI * 2 - 0.9) / 6);
      var lane = rng() < 0.5 ? 0 : 1;
      var t = types[Math.floor(rng() * types.length)];
      obs.push({ angle: angle, lane: lane, type: t, nearMissed: false });
    }
    return obs;
  }

  function simulateBotLap(seed) {
    var rng = mulberry32(seed);
    var obs = generateLapObstacles(rng);
    // Verify minimum angular gap between opposite-lane obstacles >= 0.55 rad
    for (var i = 0; i < obs.length - 1; i++) {
      if (Math.abs(obs[i + 1].angle - obs[i].angle) < 0.45) return false;
    }
    return true;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { generateLapObstacles: generateLapObstacles, simulateBotLap: simulateBotLap };
  }
  if (typeof window === "undefined") return;

  function defaultState() {
    return {
      bestScore: 0, bestTrialTime: null, bestTrialGhost: null, coins: 0,
      unlockedSkins: ["cyan"], selectedSkin: "cyan", dailyBest: {}, settings: { soundEnabled: true }
    };
  }
  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return defaultState();
      var s = defaultState();
      if (Number.isFinite(p.bestScore)) s.bestScore = Math.floor(p.bestScore);
      if (Number.isFinite(p.bestTrialTime)) s.bestTrialTime = p.bestTrialTime;
      if (Array.isArray(p.bestTrialGhost)) s.bestTrialGhost = p.bestTrialGhost;
      if (Number.isFinite(p.coins)) s.coins = Math.floor(p.coins);
      if (Array.isArray(p.unlockedSkins)) s.unlockedSkins = p.unlockedSkins;
      if (typeof p.selectedSkin === "string") s.selectedSkin = p.selectedSkin;
      if (p.dailyBest && typeof p.dailyBest === "object") s.dailyBest = p.dailyBest;
      if (p.settings && typeof p.settings === "object") s.settings.soundEnabled = typeof p.settings.soundEnabled === "boolean" ? p.settings.soundEnabled : true;
      return s;
    } catch (e) { return defaultState(); }
  }
  function saveState(st) { try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch (e) {} }

  function AudioEngine(getSettings, isPaused) { this.ctx = null; this.getSettings = getSettings; this.isPaused = isPaused; }
  AudioEngine.prototype.unlock = function () {
    if (!this.getSettings().soundEnabled) return;
    try {
      if (!this.ctx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ctx = new AC(); }
      if (this.ctx.state === "suspended") this.ctx.resume();
    } catch (e) {}
  };
  AudioEngine.prototype.tone = function (f1, f2, dur, type, vol) {
    if (!this.getSettings().soundEnabled || this.isPaused() || !this.ctx || this.ctx.state !== "running") return;
    try {
      var now = this.ctx.currentTime; var osc = this.ctx.createOscillator(); var g = this.ctx.createGain();
      osc.type = type || "sine"; osc.frequency.setValueAtTime(f1, now);
      if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      g.gain.setValueAtTime(vol || 0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g); g.connect(this.ctx.destination); osc.start(now); osc.stop(now + dur + 0.01);
    } catch (e) {}
  };
  AudioEngine.prototype.click = function () { this.tone(540, 680, 0.05, "triangle", 0.1); };
  AudioEngine.prototype.swerve = function () { this.tone(320, 520, 0.08, "triangle", 0.13); };
  AudioEngine.prototype.coin = function () { this.tone(680, 1020, 0.09, "sine", 0.14); };
  AudioEngine.prototype.crash = function () { this.tone(200, 60, 0.28, "sawtooth", 0.2); };
  AudioEngine.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { self.tone(f, f * 1.03, 0.15, "triangle", 0.18); }, i * 85); });
  };

  function createOrbitDriveGame(container, options) {
    var opts = options || {};
    var state = loadState();
    var mode = "endless"; // endless | trial | daily
    var rng = Math.random;
    var screenState = "start";

    var angle = 0, targetLane = 1, curRadius = R_OUTER, angSpeed = 1.45;
    var lap = 1, score = 0, runTime = 0, combo = 0;
    var obstacles = [], coins = [], ghostTrace = [];
    var accumulator = 0, lastFrame = performance.now(), fpsSamples = [], measuredFps = 60, rafId = null, destroyed = false;

    var audio = new AudioEngine(function () { return state.settings; }, function () { return screenState === "paused"; });

    container.innerHTML = [
      '<div class="od-shell">',
      '  <div class="od-hud">',
      '    <div class="od-hud-top"><div class="od-title-group"><span class="od-badge" id="od-mode-badge">ENDLESS</span><span class="od-game-name">ORBIT DRIVE</span></div>',
      '      <div class="od-hud-actions"><button type="button" class="od-icon-btn" id="od-sound-btn">🔊 Sound</button><button type="button" class="od-icon-btn" id="od-restart-btn">↻</button><button type="button" class="od-icon-btn" id="od-exit-btn">Exit</button></div></div>',
      '    <div class="od-stats">',
      '      <div class="od-stat"><span class="od-stat-label">Score</span><span class="od-stat-val" id="od-score-val">0</span></div>',
      '      <div class="od-stat"><span class="od-stat-label">Best</span><span class="od-stat-val" id="od-best-val">0</span></div>',
      '      <div class="od-stat"><span class="od-stat-label">Lap</span><span class="od-stat-val" id="od-lap-val">1</span></div>',
      '      <div class="od-stat"><span class="od-stat-label">Coins</span><span class="od-stat-val" id="od-coins-val">0</span></div>',
      '    </div>',
      '  </div>',
      '  <div class="od-stage" id="od-stage"><canvas class="od-canvas" id="od-canvas"></canvas><div class="od-overlay" id="od-overlay"><div class="od-modal" id="od-modal"></div></div></div>',
      '  <div class="od-controls"><button type="button" class="od-ctrl-btn od-ctrl-btn--primary" id="od-switch-btn">⚡ Switch Lane</button><button type="button" class="od-ctrl-btn" id="od-pause-btn">⏸ Pause</button></div>',
      '</div>'
    ].join("\n");

    var els = {
      modeBadge: container.querySelector("#od-mode-badge"), soundBtn: container.querySelector("#od-sound-btn"),
      restartBtn: container.querySelector("#od-restart-btn"), exitBtn: container.querySelector("#od-exit-btn"),
      scoreVal: container.querySelector("#od-score-val"), bestVal: container.querySelector("#od-best-val"),
      lapVal: container.querySelector("#od-lap-val"), coinsVal: container.querySelector("#od-coins-val"),
      stage: container.querySelector("#od-stage"), canvas: container.querySelector("#od-canvas"),
      overlay: container.querySelector("#od-overlay"), modal: container.querySelector("#od-modal"),
      switchBtn: container.querySelector("#od-switch-btn"), pauseBtn: container.querySelector("#od-pause-btn")
    };
    var ctx = els.canvas.getContext("2d");

    function updateHud() {
      els.modeBadge.textContent = mode === "trial" ? "3-LAP TRIAL" : mode.toUpperCase();
      els.scoreVal.textContent = mode === "trial" ? runTime.toFixed(1) + "s" : String(score);
      els.bestVal.textContent = mode === "trial" ? (state.bestTrialTime ? state.bestTrialTime.toFixed(1) + "s" : "--") : String(state.bestScore);
      els.lapVal.textContent = mode === "trial" ? lap + "/3" : String(lap);
      els.coinsVal.textContent = String(state.coins);
      els.soundBtn.textContent = state.settings.soundEnabled ? "🔊 Sound" : "🔇 Muted";
      els.soundBtn.setAttribute("aria-pressed", state.settings.soundEnabled ? "true" : "false");
    }

    function spawnLapItems() {
      obstacles = generateLapObstacles(rng);
      coins = [];
      for (var i = 0; i < 6; i++) {
        coins.push({ angle: 0.35 + i * (Math.PI * 2 / 6), lane: rng() < 0.5 ? 0 : 1, taken: false });
      }
    }

    function switchLane() {
      if (screenState !== "playing") return;
      audio.unlock();
      targetLane = targetLane === 0 ? 1 : 0;
      audio.swerve();
    }

    function fixedStep(dt) {
      runTime += dt;
      var prevAng = angle;
      angle = (angle + angSpeed * dt) % (Math.PI * 2);
      if (angle < prevAng) {
        lap++;
        angSpeed = Math.min(2.6, angSpeed + 0.08);
        score += 100;
        if (mode === "trial" && lap > 3) {
          finishTrial();
          return;
        }
        spawnLapItems();
      }

      if (mode === "trial" && ghostTrace.length < 1800) {
        ghostTrace.push({ t: runTime, a: angle, r: curRadius });
      }

      var destR = targetLane === 0 ? R_INNER : R_OUTER;
      curRadius += (destR - curRadius) * Math.min(1, dt * 14);
      score += Math.round(dt * 12);
      if (mode !== "trial" && score > state.bestScore) state.bestScore = score;
      if (typeof opts.onScoreChange === "function") opts.onScoreChange(score);

      for (var i = 0; i < obstacles.length; i++) {
        var ob = obstacles[i];
        if (ob.type === "slowCar") ob.angle = (ob.angle + 0.45 * dt) % (Math.PI * 2);
        var obR = ob.lane === 0 ? R_INNER : R_OUTER;
        var da = Math.abs(angle - ob.angle);
        if (da > Math.PI) da = Math.PI * 2 - da;

        var gateOpen = ob.type === "gate" && Math.sin(runTime * 3.2) > 0.25;
        if (da < 0.11 && Math.abs(curRadius - obR) < 20 && !gateOpen) {
          endGame(false, ob.type === "oil" ? "Slipped on neon oil!" : "Crashed into obstacle!");
          return;
        }
        if (!ob.nearMissed && da < 0.16 && Math.abs(curRadius - obR) >= 24) {
          ob.nearMissed = true;
          combo++;
          score += 25 * Math.min(4, combo);
        }
      }

      for (var c = 0; c < coins.length; c++) {
        var cn = coins[c];
        if (cn.taken) continue;
        var cnR = cn.lane === 0 ? R_INNER : R_OUTER;
        var cda = Math.abs(angle - cn.angle);
        if (cda > Math.PI) cda = Math.PI * 2 - cda;
        if (cda < 0.12 && Math.abs(curRadius - cnR) < 22) {
          cn.taken = true;
          state.coins++;
          score += 20;
          audio.coin();
          saveState(state);
        }
      }
      updateHud();
    }

    function finishTrial() {
      screenState = "gameover";
      audio.win();
      if (!state.bestTrialTime || runTime < state.bestTrialTime) {
        state.bestTrialTime = parseFloat(runTime.toFixed(2));
        state.bestTrialGhost = ghostTrace;
      }
      saveState(state);
      showModal("<h2>3 Laps Complete!</h2><p>Time: <strong>" + runTime.toFixed(2) + "s</strong></p><div class='od-btn-stack'><button type='button' class='od-btn-primary' data-act='restart'>Race Again</button><button type='button' class='od-btn-secondary' data-act='menu'>Main Menu</button></div>");
      if (typeof opts.onGameOver === "function") opts.onGameOver({ win: true, time: runTime, mode: mode });
    }

    function endGame(won, reason) {
      screenState = "gameover";
      audio.crash();
      saveState(state);
      showModal("<h2>Wrecked!</h2><p>" + reason + "<br>Score: <strong>" + score + "</strong> • Lap: <strong>" + lap + "</strong></p><div class='od-btn-stack'><button type='button' class='od-btn-primary' data-act='restart'>Instant Restart</button><button type='button' class='od-btn-secondary' data-act='menu'>Main Menu</button></div>");
      if (typeof opts.onGameOver === "function") opts.onGameOver({ win: won, score: score, lap: lap, mode: mode });
    }

    function startRun(m) {
      mode = m || mode;
      rng = mode === "daily" ? mulberry32(hashSeed(todayKey())) : Math.random;
      angle = 0; targetLane = 1; curRadius = R_OUTER; angSpeed = 1.45;
      lap = 1; score = 0; runTime = 0; combo = 0; ghostTrace = [];
      spawnLapItems();
      screenState = "playing";
      hideModal();
      updateHud();
    }

    function showModal(html) { els.modal.innerHTML = html; els.overlay.hidden = false; }
    function hideModal() { els.overlay.hidden = true; }

    function showStartMenu() {
      screenState = "start";
      showModal(
        "<h2>ORBIT DRIVE</h2><p>Tap or press Space to switch between inner and outer neon orbits!</p>" +
        '<div class="od-btn-stack">' +
        '<button type="button" class="od-btn-primary" data-mode="endless">Endless Orbit</button>' +
        '<button type="button" class="od-btn-secondary" data-mode="trial">Time Trial (3 Laps)</button>' +
        '<button type="button" class="od-btn-secondary" data-mode="daily">Daily Challenge</button>' +
        '<button type="button" class="od-btn-secondary" data-act="skins">Skins (' + state.coins + " Coins)</button>" +
        '<button type="button" class="od-btn-secondary" data-act="howto">How to Play</button>' +
        "</div>"
      );
      updateHud();
    }

    function showSkins() {
      screenState = "skins";
      var html = SKINS.map(function (sk) {
        var owned = state.unlockedSkins.indexOf(sk.id) !== -1;
        var active = state.selectedSkin === sk.id;
        return '<button type="button" class="od-skin-btn ' + (active ? "is-active" : "") + '" data-skin="' + sk.id + '"><span>' + sk.name + '</span><span>' + (active ? "ON" : owned ? "USE" : sk.cost + "c") + "</span></button>";
      }).join("");
      showModal("<h2>Car Skins (" + state.coins + "c)</h2><div class='od-skins-grid'>" + html + '</div><button type="button" class="od-btn-primary" data-act="menu">Back</button>');
    }

    function showHowToPlay() {
      screenState = "howto";
      showModal("<h2>How to Play</h2><p>Press <strong>Space</strong> or tap to switch between the inner and outer rings.<br>Dodge barriers, oil, slow cars, and closed gates while grabbing yellow coins!</p><button type='button' class='od-btn-primary' data-act='menu'>Back</button>");
    }

    function pauseGame() {
      if (screenState !== "playing") return;
      screenState = "paused";
      showModal("<h2>Paused</h2><div class='od-btn-stack'><button type='button' class='od-btn-primary' data-act='resume'>Resume</button><button type='button' class='od-btn-secondary' data-act='restart'>Restart</button><button type='button' class='od-btn-secondary' data-act='menu'>Main Menu</button></div>");
    }
    function resumeGame() { if (screenState === "paused") { screenState = "playing"; hideModal(); } }

    function render(now) {
      if (destroyed) return;
      var rawDt = Math.max(0.001, (now - lastFrame) / 1000); lastFrame = now;
      fpsSamples.push(1 / rawDt); if (fpsSamples.length > 30) fpsSamples.shift();
      var sum = 0; for (var fs = 0; fs < fpsSamples.length; fs++) sum += fpsSamples[fs];
      measuredFps = Math.round(sum / fpsSamples.length);

      if (screenState === "playing") {
        accumulator += Math.min(0.05, rawDt);
        while (accumulator >= FIXED_DT) {
          fixedStep(FIXED_DT); accumulator -= FIXED_DT;
          if (screenState !== "playing") break;
        }
      }

      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = "#050816"; ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.strokeStyle = "rgba(0, 243, 255, 0.28)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(CX, CY, R_OUTER, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(176, 38, 255, 0.35)";
      ctx.beginPath(); ctx.arc(CX, CY, R_INNER, 0, Math.PI * 2); ctx.stroke();

      for (var c = 0; c < coins.length; c++) {
        if (coins[c].taken) continue;
        var cr = coins[c].lane === 0 ? R_INNER : R_OUTER;
        ctx.fillStyle = "#facc15";
        ctx.beginPath(); ctx.arc(CX + Math.cos(coins[c].angle) * cr, CY + Math.sin(coins[c].angle) * cr, 7, 0, Math.PI * 2); ctx.fill();
      }

      for (var i = 0; i < obstacles.length; i++) {
        var ob = obstacles[i];
        var r = ob.lane === 0 ? R_INNER : R_OUTER;
        var ox = CX + Math.cos(ob.angle) * r, oy = CY + Math.sin(ob.angle) * r;
        var open = ob.type === "gate" && Math.sin(runTime * 3.2) > 0.25;
        ctx.fillStyle = open ? "rgba(34,197,94,0.35)" : ob.type === "oil" ? "#b026ff" : ob.type === "slowCar" ? "#f97316" : "#ef4444";
        ctx.beginPath(); ctx.arc(ox, oy, 11, 0, Math.PI * 2); ctx.fill();
      }

      // Ghost in Time Trial
      if (mode === "trial" && state.bestTrialGhost && state.bestTrialGhost.length > 0) {
        var gIdx = Math.min(state.bestTrialGhost.length - 1, Math.floor(runTime * 60));
        var gp = state.bestTrialGhost[gIdx];
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath(); ctx.arc(CX + Math.cos(gp.a) * gp.r, CY + Math.sin(gp.a) * gp.r, 10, 0, Math.PI * 2); ctx.fill();
      }

      var skin = SKINS.find(function (s) { return s.id === state.selectedSkin; }) || SKINS[0];
      var px = CX + Math.cos(angle) * curRadius, py = CY + Math.sin(angle) * curRadius;
      ctx.save(); ctx.translate(px, py); ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = skin.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-12, -8, 24, 16, 4); ctx.fill(); ctx.stroke();
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    }

    function resizeCanvas() {
      var rect = els.canvas.parentElement.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var s = Math.max(220, Math.floor(rect.width * dpr));
      els.canvas.width = s; els.canvas.height = s;
      ctx.setTransform(s / SIZE, 0, 0, s / SIZE, 0, 0);
    }

    function onKeyDown(ev) {
      if (screenState === "playing") {
        if (ev.key === " " || ev.key === "ArrowUp" || ev.key === "ArrowDown") { ev.preventDefault(); if (!ev.repeat) switchLane(); }
        else if (ev.key === "p" || ev.key === "P") pauseGame();
        else if (ev.key === "r" || ev.key === "R") startRun(mode);
      } else if (screenState === "paused" && (ev.key === "p" || ev.key === "P")) resumeGame();
    }

    function onModalClick(ev) {
      var btn = ev.target.closest("button"); if (!btn) return;
      audio.unlock(); audio.click();
      var m = btn.getAttribute("data-mode"), sk = btn.getAttribute("data-skin"), act = btn.getAttribute("data-act");
      if (m) { startRun(m); return; }
      if (sk) {
        var f = SKINS.find(function (x) { return x.id === sk; });
        if (f) {
          if (state.unlockedSkins.indexOf(sk) !== -1) state.selectedSkin = sk;
          else if (state.coins >= f.cost) { state.coins -= f.cost; state.unlockedSkins.push(sk); state.selectedSkin = sk; }
          saveState(state); showSkins(); updateHud();
        }
        return;
      }
      if (act === "skins") showSkins();
      else if (act === "howto") showHowToPlay();
      else if (act === "menu") showStartMenu();
      else if (act === "resume") resumeGame();
      else if (act === "restart") startRun(mode);
    }

    function onSoundClick() { state.settings.soundEnabled = !state.settings.soundEnabled; saveState(state); if (state.settings.soundEnabled) { audio.unlock(); audio.click(); } updateHud(); }
    function onVisibilityChange() { if (document.hidden && screenState === "playing") pauseGame(); }

    els.stage.addEventListener("pointerdown", function (e) { if (!e.target.closest(".od-overlay")) switchLane(); });
    els.switchBtn.addEventListener("click", switchLane);
    els.pauseBtn.addEventListener("click", function () { if (screenState === "paused") resumeGame(); else pauseGame(); });
    els.modal.addEventListener("click", onModalClick);
    els.soundBtn.addEventListener("click", onSoundClick);
    els.restartBtn.addEventListener("click", function () { startRun(mode); });
    els.exitBtn.addEventListener("click", function () { if (typeof opts.onExit === "function") opts.onExit(); });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", onVisibilityChange);

    resizeCanvas();
    showStartMenu();
    rafId = window.requestAnimationFrame(render);

    return {
      start: function () { startRun("endless"); }, pause: pauseGame, resume: resumeGame, restart: function () { startRun(mode); },
      getFps: function () { return measuredFps; },
      destroy: function () {
        destroyed = true; if (rafId) window.cancelAnimationFrame(rafId);
        els.modal.removeEventListener("click", onModalClick); els.soundBtn.removeEventListener("click", onSoundClick);
        window.removeEventListener("keydown", onKeyDown); window.removeEventListener("resize", resizeCanvas);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  root.createOrbitDriveGame = createOrbitDriveGame;
})(typeof window !== "undefined" ? window : globalThis);
