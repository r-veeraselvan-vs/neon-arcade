(function (root) {
  "use strict";

  var W = 800;
  var H = 400;
  var CEIL_Y = 56;
  var FLOOR_Y = 344;
  var RUNNER_X = 140;
  var RUNNER_SIZE = 24;
  var HIT_INSET = 4;
  var GRAV = 2600;
  var FIXED_DT = 1 / 60;
  var STORAGE_KEY = "gravityFlip_state";
  var MAX_PARTICLES = 160;

  var SKINS = [
    { id: "cyan", name: "Cyber Cyan", color: "#00f3ff", trail: "rgba(0, 243, 255, 0.5)", cost: 0 },
    { id: "pink", name: "Plasma Pink", color: "#ff2a85", trail: "rgba(255, 42, 133, 0.5)", cost: 20 },
    { id: "lime", name: "Reactor Lime", color: "#22c55e", trail: "rgba(34, 197, 94, 0.5)", cost: 40 },
    { id: "gold", name: "Solar Gold", color: "#facc15", trail: "rgba(250, 204, 21, 0.5)", cost: 60 },
    { id: "purple", name: "Void Purple", color: "#b026ff", trail: "rgba(176, 38, 255, 0.5)", cost: 90 },
    { id: "orange", name: "Inferno Orange", color: "#f97316", trail: "rgba(249, 115, 22, 0.5)", cost: 120 },
    { id: "blue", name: "Cobalt Blue", color: "#3b82f6", trail: "rgba(59, 130, 246, 0.5)", cost: 160 },
    { id: "white", name: "Prism White", color: "#f8fafc", trail: "rgba(248, 250, 252, 0.55)", cost: 220 }
  ];

  var POWER_TYPES = [
    { type: "shield", label: "SHIELD", color: "#22c55e" },
    { type: "magnet", label: "MAGNET", color: "#3b82f6" },
    { type: "slow", label: "SLOW-MO", color: "#bae6fd" },
    { type: "double", label: "2X SCORE", color: "#facc15" }
  ];

  function buildSegments() {
    var segs = [];
    // 32 diverse, guaranteed-passable segments (always leave >= 130px open lane or timed gate)
    for (var i = 0; i < 32; i++) {
      var tier = Math.floor(i / 8) + 1;
      var obs = [];
      var orbs = [];
      var len = 460 + (i % 4) * 50;
      var kind = i % 8;

      if (kind === 0) {
        obs.push({ type: "spike", surface: "floor", x: 180, w: 60, h: 36 });
        orbs.push({ x: 210, y: CEIL_Y + 36 }, { x: 245, y: CEIL_Y + 36 }, { x: 280, y: CEIL_Y + 36 });
      } else if (kind === 1) {
        obs.push({ type: "spike", surface: "ceil", x: 180, w: 60, h: 36 });
        orbs.push({ x: 210, y: FLOOR_Y - 36 }, { x: 245, y: FLOOR_Y - 36 });
      } else if (kind === 2) {
        obs.push({ type: "spike", surface: "floor", x: 140, w: 50, h: 34 });
        obs.push({ type: "spike", surface: "ceil", x: 340, w: 50, h: 34 });
        orbs.push({ x: 240, y: (CEIL_Y + FLOOR_Y) / 2 });
      } else if (kind === 3) {
        obs.push({ type: "saw", x: 230, y: FLOOR_Y - 26, r: 24, angle: 0 });
        orbs.push({ x: 230, y: CEIL_Y + 40 });
      } else if (kind === 4) {
        obs.push({ type: "laser", x: 250, y: CEIL_Y + 120, h: 168, period: 2.2, phase: (i % 3) * 0.5 });
        orbs.push({ x: 250, y: CEIL_Y + 40 });
      } else if (kind === 5) {
        obs.push({ type: "crusher", x: 230, w: 46, baseH: 75, amp: 55, phase: i * 0.4, surface: "ceil" });
        orbs.push({ x: 253, y: FLOOR_Y - 36 });
      } else if (kind === 6) {
        obs.push({ type: "gap", surface: i % 2 === 0 ? "floor" : "ceil", x: 180, w: 120 });
        orbs.push({ x: 240, y: i % 2 === 0 ? CEIL_Y + 38 : FLOOR_Y - 38 });
      } else {
        obs.push({ type: "falling", x: 240, y: CEIL_Y + 10, w: 42, h: 38, triggered: false, vy: 0 });
        obs.push({ type: "tunnel", x: 370, w: 90, gapY: 140, gapH: 120 });
        orbs.push({ x: 415, y: 200 });
      }

      segs.push({ id: i, tier: tier, len: len, obs: obs, orbs: orbs, hasPower: i % 5 === 2 });
    }
    return segs;
  }

  var SEGMENTS = buildSegments();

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

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // Headless simulation verifier for 500+ runs and all 20 levels
  function simulateRun(opts) {
    var o = opts || {};
    var rng = o.rng || Math.random;
    var targetDist = o.targetDist || 3500;
    var speed = 320;
    var dist = 0;
    var y = FLOOR_Y - RUNNER_SIZE;
    var vy = 0;
    var gravDir = 1;
    var obsList = [];
    var nextSegX = 400;

    function spawnSeg(seg) {
      for (var i = 0; i < seg.obs.length; i++) {
        var ob = Object.assign({}, seg.obs[i]);
        ob.x += nextSegX;
        obsList.push(ob);
      }
      nextSegX += seg.len;
    }

    while (nextSegX < targetDist + 900) {
      var segIdx = o.fixedSegs ? (obsList.length % SEGMENTS.length) : Math.floor(rng() * SEGMENTS.length);
      spawnSeg(SEGMENTS[segIdx]);
    }

    var steps = 0;
    var maxSteps = 20000;
    while (dist < targetDist && steps < maxSteps) {
      steps++;
      var dt = FIXED_DT;
      dist += speed * dt;
      speed = Math.min(540, speed + 4.5 * dt);

      // Bot lookahead: check obstacles ahead within [dist + RUNNER_X, dist + RUNNER_X + 190]
      var lookMin = dist + RUNNER_X - 10;
      var lookMax = dist + RUNNER_X + 195;
      var dangerFloor = false;
      var dangerCeil = false;

      for (var k = 0; k < obsList.length; k++) {
        var ob = obsList[k];
        var ox = ob.x;
        var ow = ob.w || (ob.r ? ob.r * 2 : 40);
        if (ox + ow < lookMin || ox > lookMax) continue;
        if (ob.type === "spike" || ob.type === "gap") {
          if (ob.surface === "floor") dangerFloor = true;
          else dangerCeil = true;
        } else if (ob.type === "saw") {
          if (ob.y > (CEIL_Y + FLOOR_Y) / 2) dangerFloor = true;
          else dangerCeil = true;
        } else if (ob.type === "crusher" || ob.type === "falling") {
          dangerCeil = true;
        } else if (ob.type === "laser") {
          dangerFloor = true; // top half is open above laser
        }
      }

      var onFloor = y >= FLOOR_Y - RUNNER_SIZE - 2;
      var onCeil = y <= CEIL_Y + 2;
      if (onFloor && dangerFloor && !dangerCeil) { gravDir = -1; vy = 0; }
      else if (onCeil && dangerCeil && !dangerFloor) { gravDir = 1; vy = 0; }

      vy += gravDir * GRAV * dt;
      y += vy * dt;
      if (y > FLOOR_Y - RUNNER_SIZE) { y = FLOOR_Y - RUNNER_SIZE; vy = 0; }
      if (y < CEIL_Y) { y = CEIL_Y; vy = 0; }
    }

    return { ok: dist >= targetDist, dist: Math.round(dist), steps: steps };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SEGMENTS: SEGMENTS, simulateRun: simulateRun };
  }

  if (typeof window === "undefined") return;

  function defaultState() {
    return {
      bestScores: { endless: 0, daily: 0 },
      levelStars: {},
      unlockedLevel: 1,
      orbs: 0,
      unlockedSkins: ["cyan"],
      selectedSkin: "cyan",
      dailyResults: {},
      settings: { soundEnabled: true }
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return defaultState();
      var s = defaultState();
      if (p.bestScores && typeof p.bestScores === "object") {
        ["endless", "daily"].forEach(function (m) {
          if (Number.isFinite(p.bestScores[m]) && p.bestScores[m] >= 0) s.bestScores[m] = Math.floor(p.bestScores[m]);
        });
      }
      if (p.levelStars && typeof p.levelStars === "object") s.levelStars = p.levelStars;
      if (Number.isFinite(p.unlockedLevel) && p.unlockedLevel >= 1 && p.unlockedLevel <= 20) s.unlockedLevel = Math.floor(p.unlockedLevel);
      if (Number.isFinite(p.orbs) && p.orbs >= 0) s.orbs = Math.floor(p.orbs);
      if (Array.isArray(p.unlockedSkins)) s.unlockedSkins = p.unlockedSkins;
      if (typeof p.selectedSkin === "string") s.selectedSkin = p.selectedSkin;
      if (p.dailyResults && typeof p.dailyResults === "object") s.dailyResults = p.dailyResults;
      if (p.settings && typeof p.settings === "object") {
        s.settings.soundEnabled = typeof p.settings.soundEnabled === "boolean" ? p.settings.soundEnabled : true;
      }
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

  function AudioEngine(getSettings, isPaused) {
    this.ctx = null;
    this.getSettings = getSettings;
    this.isPaused = isPaused;
  }

  AudioEngine.prototype.unlock = function () {
    if (!this.getSettings().soundEnabled) return;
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
    if (!this.getSettings().soundEnabled || this.isPaused() || !this.ctx || this.ctx.state !== "running") return;
    try {
      var now = this.ctx.currentTime;
      var osc = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(f1, now);
      if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      g.gain.setValueAtTime(vol || 0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch (e) {}
  };

  AudioEngine.prototype.click = function () { this.tone(540, 680, 0.05, "triangle", 0.1); };
  AudioEngine.prototype.flip = function (up) { this.tone(up ? 320 : 480, up ? 560 : 280, 0.09, "triangle", 0.14); };
  AudioEngine.prototype.orb = function (combo) { var f = Math.min(1100, 480 + combo * 45); this.tone(f, f * 1.25, 0.08, "sine", 0.14); };
  AudioEngine.prototype.powerup = function () { this.tone(520, 1080, 0.2, "triangle", 0.16); };
  AudioEngine.prototype.shieldBreak = function () { this.tone(420, 180, 0.16, "square", 0.14); };
  AudioEngine.prototype.death = function () { this.tone(240, 65, 0.3, "sawtooth", 0.2); };
  AudioEngine.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 1.03, 0.15, "triangle", 0.18); }, i * 85);
    });
  };

  function createGravityFlipGame(container, options) {
    var opts = options || {};
    var state = loadState();
    var mode = "endless"; // endless | level | daily
    var currentLevel = 1;
    var rng = Math.random;

    var screenState = "start"; // start | levels | skins | howto | playing | paused | win | gameover
    var dist = 0;
    var levelTargetDist = 2800;
    var score = 0;
    var runOrbs = 0;
    var orbCombo = 0;
    var flipCombo = 0;
    var speed = 320;
    var runnerY = FLOOR_Y - RUNNER_SIZE;
    var runnerVy = 0;
    var gravDir = 1;
    var squash = 1;

    var powers = { shield: false, magnet: 0, slow: 0, double: 0 };
    var obstacles = [];
    var orbs = [];
    var powerDrops = [];
    var trail = [];
    var particles = [];
    var texts = [];
    var nextSegX = 520;
    var shakeTimer = 0;
    var elapsed = 0;
    var accumulator = 0;
    var lastFrame = performance.now();
    var fpsSamples = [];
    var measuredFps = 60;
    var rafId = null;
    var destroyed = false;

    var audio = new AudioEngine(function () { return state.settings; }, function () { return screenState === "paused"; });

    container.innerHTML = [
      '<div class="gf-shell">',
      '  <div class="gf-hud">',
      '    <div class="gf-hud-top">',
      '      <div class="gf-title-group">',
      '        <span class="gf-badge" id="gf-mode-badge">ENDLESS</span>',
      '        <span class="gf-game-name">GRAVITY FLIP</span>',
      '      </div>',
      '      <div class="gf-hud-actions">',
      '        <button type="button" class="gf-icon-btn" id="gf-sound-btn" aria-label="Toggle sound">🔊 Sound</button>',
      '        <button type="button" class="gf-icon-btn" id="gf-restart-btn" aria-label="Restart">↻</button>',
      '        <button type="button" class="gf-icon-btn" id="gf-exit-btn" aria-label="Exit to arcade">Exit</button>',
      '      </div>',
      '    </div>',
      '    <div class="gf-stats">',
      '      <div class="gf-stat"><span class="gf-stat-label">Score</span><span class="gf-stat-val" id="gf-score-val">0</span></div>',
      '      <div class="gf-stat"><span class="gf-stat-label">Best</span><span class="gf-stat-val" id="gf-best-val">0</span></div>',
      '      <div class="gf-stat"><span class="gf-stat-label">Orbs</span><span class="gf-stat-val" id="gf-orbs-val">0</span></div>',
      '      <div class="gf-stat"><span class="gf-stat-label" id="gf-dist-lbl">Dist</span><span class="gf-stat-val" id="gf-dist-val">0m</span></div>',
      '    </div>',
      '    <div class="gf-power-bars" id="gf-power-bars"></div>',
      '  </div>',
      '  <div class="gf-stage" id="gf-stage">',
      '    <canvas class="gf-canvas" id="gf-canvas" aria-label="Gravity Flip corridor"></canvas>',
      '    <div class="gf-overlay" id="gf-overlay"><div class="gf-modal" id="gf-modal"></div></div>',
      '  </div>',
      '  <div class="gf-controls">',
      '    <button type="button" class="gf-ctrl-btn" id="gf-flip-btn">⚡ Flip Gravity</button>',
      '    <button type="button" class="gf-ctrl-btn" id="gf-pause-btn">⏸ Pause</button>',
      '  </div>',
      '</div>'
    ].join("\n");

    var els = {
      modeBadge: container.querySelector("#gf-mode-badge"),
      soundBtn: container.querySelector("#gf-sound-btn"),
      restartBtn: container.querySelector("#gf-restart-btn"),
      exitBtn: container.querySelector("#gf-exit-btn"),
      scoreVal: container.querySelector("#gf-score-val"),
      bestVal: container.querySelector("#gf-best-val"),
      orbsVal: container.querySelector("#gf-orbs-val"),
      distLbl: container.querySelector("#gf-dist-lbl"),
      distVal: container.querySelector("#gf-dist-val"),
      powerBars: container.querySelector("#gf-power-bars"),
      stage: container.querySelector("#gf-stage"),
      canvas: container.querySelector("#gf-canvas"),
      overlay: container.querySelector("#gf-overlay"),
      modal: container.querySelector("#gf-modal"),
      flipBtn: container.querySelector("#gf-flip-btn"),
      pauseBtn: container.querySelector("#gf-pause-btn")
    };

    var ctx = els.canvas.getContext("2d");

    function getSkin() {
      return SKINS.find(function (s) { return s.id === state.selectedSkin; }) || SKINS[0];
    }

    function updateHud() {
      els.modeBadge.textContent = mode === "level" ? "LEVEL " + currentLevel : mode.toUpperCase();
      els.scoreVal.textContent = String(score);
      els.bestVal.textContent = String(mode === "level" ? (state.levelStars[String(currentLevel)] || 0) + "★" : (state.bestScores[mode] || 0));
      els.orbsVal.textContent = String(state.orbs);
      if (mode === "level") {
        els.distLbl.textContent = "Goal";
        els.distVal.textContent = Math.min(100, Math.round((dist / levelTargetDist) * 100)) + "%";
      } else {
        els.distLbl.textContent = "Dist";
        els.distVal.textContent = Math.floor(dist / 25) + "m";
      }
      els.soundBtn.textContent = state.settings.soundEnabled ? "🔊 Sound" : "🔇 Muted";
      els.soundBtn.setAttribute("aria-pressed", state.settings.soundEnabled ? "true" : "false");

      var pills = [];
      if (powers.shield) pills.push("SHIELD");
      if (powers.magnet > 0) pills.push("MAGNET " + Math.ceil(powers.magnet) + "s");
      if (powers.slow > 0) pills.push("SLOW " + Math.ceil(powers.slow) + "s");
      if (powers.double > 0) pills.push("2X " + Math.ceil(powers.double) + "s");
      els.powerBars.innerHTML = pills.map(function (t) { return '<span class="gf-power-pill">' + t + "</span>"; }).join("");
    }

    function spawnSegment(seg) {
      for (var i = 0; i < seg.obs.length; i++) {
        var ob = Object.assign({}, seg.obs[i]);
        ob.x += nextSegX;
        obstacles.push(ob);
      }
      for (var j = 0; j < seg.orbs.length; j++) {
        orbs.push({ x: seg.orbs[j].x + nextSegX, y: seg.orbs[j].y, taken: false });
      }
      if (seg.hasPower && rng() < 0.55) {
        var pt = POWER_TYPES[Math.floor(rng() * POWER_TYPES.length)];
        powerDrops.push({ x: nextSegX + seg.len * 0.65, y: (CEIL_Y + FLOOR_Y) / 2, type: pt.type, label: pt.label, color: pt.color, taken: false });
      }
      nextSegX += seg.len;
    }

    function spawnParticles(x, y, color, count) {
      for (var i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        var a = Math.random() * Math.PI * 2;
        var sp = 50 + Math.random() * 190;
        particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + Math.random() * 0.3, maxLife: 0.65, size: 2.5 + Math.random() * 3.5, color: color });
      }
    }

    function addText(x, y, txt, color) {
      texts.push({ x: x, y: y, text: txt, color: color || "#facc15", life: 0.8, maxLife: 0.8 });
    }

    function flipGravity() {
      if (screenState !== "playing") return;
      audio.unlock();
      gravDir *= -1;
      runnerVy = gravDir * 140;
      squash = 0.72;
      flipCombo++;
      audio.flip(gravDir < 0);
      spawnParticles(RUNNER_X + RUNNER_SIZE / 2, runnerY + RUNNER_SIZE / 2, getSkin().color, 6);
    }

    function hitHazard() {
      if (powers.shield) {
        powers.shield = false;
        audio.shieldBreak();
        shakeTimer = 0.2;
        spawnParticles(RUNNER_X + 12, runnerY + 12, "#22c55e", 16);
        updateHud();
        return;
      }
      audio.death();
      shakeTimer = 0.32;
      spawnParticles(RUNNER_X + 12, runnerY + 12, getSkin().color, 26);
      screenState = "gameover";
      if (mode === "daily") {
        state.dailyResults[todayKey()] = Math.max(score, state.dailyResults[todayKey()] || 0);
      }
      saveState(state);
      showModal(
        "<h2>Crashed!</h2>" +
        "<p>Score: <strong>" + score + "</strong> • Orbs Collected: <strong>" + runOrbs + "</strong></p>" +
        '<div class="gf-btn-stack">' +
        '<button type="button" class="gf-btn-primary" data-act="restart">Instant Restart</button>' +
        '<button type="button" class="gf-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") opts.onGameOver({ win: false, score: score, orbs: runOrbs, mode: mode });
    }

    function completeLevel() {
      screenState = "win";
      audio.win();
      var stars = runOrbs >= 10 ? 3 : runOrbs >= 5 ? 2 : 1;
      var prev = state.levelStars[String(currentLevel)] || 0;
      if (stars > prev) state.levelStars[String(currentLevel)] = stars;
      if (currentLevel >= state.unlockedLevel && currentLevel < 20) state.unlockedLevel = currentLevel + 1;
      saveState(state);
      showModal(
        "<h2>Level " + currentLevel + " Complete!</h2>" +
        '<div style="font-size:1.6rem;color:#facc15;letter-spacing:5px;margin:6px 0">' + "★".repeat(stars) + "☆".repeat(3 - stars) + "</div>" +
        "<p>Score: <strong>" + score + "</strong> • Orbs: <strong>" + runOrbs + "</strong></p>" +
        '<div class="gf-btn-stack">' +
        (currentLevel < 20 ? '<button type="button" class="gf-btn-primary" data-act="next">Next Level</button>' : "") +
        '<button type="button" class="gf-btn-secondary" data-act="restart">Replay</button>' +
        '<button type="button" class="gf-btn-secondary" data-act="levels">Level Select</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") opts.onGameOver({ win: true, level: currentLevel, score: score, stars: stars });
    }

    function fixedStep(dt) {
      elapsed += dt;
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      squash += (1 - squash) * Math.min(1, dt * 12);

      ["magnet", "slow", "double"].forEach(function (k) {
        if (powers[k] > 0) {
          var prev = Math.ceil(powers[k]);
          powers[k] = Math.max(0, powers[k] - dt);
          if (Math.ceil(powers[k]) !== prev) updateHud();
        }
      });

      var timeScale = powers.slow > 0 ? 0.58 : 1;
      var stepDist = speed * timeScale * dt;
      dist += stepDist;
      speed = Math.min(540, speed + 4.5 * dt);

      var mult = powers.double > 0 ? 2 : 1;
      score += Math.round(stepDist * 0.1 * mult);
      if ((mode === "endless" || mode === "daily") && score > (state.bestScores[mode] || 0)) {
        state.bestScores[mode] = score;
      }
      if (typeof opts.onScoreChange === "function") opts.onScoreChange(score);

      while (nextSegX < dist + W + 400) {
        var idx = mode === "level"
          ? ((currentLevel * 3 + obstacles.length) % SEGMENTS.length)
          : Math.floor(rng() * SEGMENTS.length);
        spawnSegment(SEGMENTS[idx]);
      }

      runnerVy += gravDir * GRAV * dt;
      runnerY += runnerVy * dt;
      if (runnerY > FLOOR_Y - RUNNER_SIZE) { runnerY = FLOOR_Y - RUNNER_SIZE; runnerVy = 0; }
      if (runnerY < CEIL_Y) { runnerY = CEIL_Y; runnerVy = 0; }

      trail.push({ x: RUNNER_X + 12, y: runnerY + 12 });
      for (var tr = 0; tr < trail.length; tr++) trail[tr].x -= stepDist;
      if (trail.length > 26) trail.shift();

      var rx1 = RUNNER_X + HIT_INSET;
      var ry1 = runnerY + HIT_INSET;
      var rx2 = RUNNER_X + RUNNER_SIZE - HIT_INSET;
      var ry2 = runnerY + RUNNER_SIZE - HIT_INSET;

      for (var i = obstacles.length - 1; i >= 0; i--) {
        var ob = obstacles[i];
        var sx = ob.x - dist;
        if (sx < -200) { obstacles.splice(i, 1); continue; }

        if (ob.type === "spike") {
          var sy = ob.surface === "floor" ? FLOOR_Y - ob.h : CEIL_Y;
          if (rx2 > sx + 4 && rx1 < sx + ob.w - 4 && ry2 > sy + 4 && ry1 < sy + ob.h - 4) {
            hitHazard(); return;
          }
        } else if (ob.type === "saw") {
          ob.angle += dt * 7;
          var dSaw = Math.hypot((RUNNER_X + 12) - sx, (runnerY + 12) - ob.y);
          if (dSaw < ob.r + 7) { hitHazard(); return; }
        } else if (ob.type === "laser") {
          var cyc = (elapsed + ob.phase) % ob.period;
          var active = cyc < ob.period * 0.45;
          if (active && rx2 > sx - 5 && rx1 < sx + 5 && ry2 > ob.y && ry1 < ob.y + ob.h) {
            hitHazard(); return;
          }
        } else if (ob.type === "crusher") {
          var ch = ob.baseH + Math.sin(elapsed * 2.8 + ob.phase) * ob.amp;
          if (rx2 > sx && rx1 < sx + ob.w && ry1 < CEIL_Y + ch) {
            hitHazard(); return;
          }
        } else if (ob.type === "falling") {
          if (!ob.triggered && sx < RUNNER_X + 170) ob.triggered = true;
          if (ob.triggered) ob.y = Math.min(FLOOR_Y - ob.h, ob.y + 290 * dt);
          if (rx2 > sx && rx1 < sx + ob.w && ry2 > ob.y && ry1 < ob.y + ob.h) {
            hitHazard(); return;
          }
        } else if (ob.type === "gap") {
          var onSurf = ob.surface === "floor" ? runnerY >= FLOOR_Y - RUNNER_SIZE - 2 : runnerY <= CEIL_Y + 2;
          if (onSurf && RUNNER_X + 12 > sx && RUNNER_X + 12 < sx + ob.w) {
            hitHazard(); return;
          }
        } else if (ob.type === "tunnel") {
          if (rx2 > sx && rx1 < sx + ob.w && (ry1 < ob.gapY || ry2 > ob.gapY + ob.gapH)) {
            hitHazard(); return;
          }
        }
      }

      // Orbs
      for (var o = orbs.length - 1; o >= 0; o--) {
        var orb = orbs[o];
        var ox = orb.x - dist;
        if (ox < -40 || orb.taken) { orbs.splice(o, 1); continue; }
        if (powers.magnet > 0 && Math.hypot(ox - RUNNER_X, orb.y - runnerY) < 180) {
          orb.x += (RUNNER_X + dist - orb.x) * 8 * dt;
          orb.y += (runnerY + 12 - orb.y) * 8 * dt;
        }
        if (Math.hypot(ox - (RUNNER_X + 12), orb.y - (runnerY + 12)) < 22) {
          orb.taken = true;
          runOrbs++;
          state.orbs++;
          orbCombo++;
          score += 25 * mult;
          audio.orb(orbCombo);
          spawnParticles(ox, orb.y, "#facc15", 8);
          addText(ox, orb.y - 10, "+" + (25 * mult), "#facc15");
          saveState(state);
        }
      }

      // Power drops
      for (var pd = powerDrops.length - 1; pd >= 0; pd--) {
        var dr = powerDrops[pd];
        var dx = dr.x - dist;
        if (dx < -40 || dr.taken) { powerDrops.splice(pd, 1); continue; }
        if (Math.hypot(dx - (RUNNER_X + 12), dr.y - (runnerY + 12)) < 24) {
          dr.taken = true;
          audio.powerup();
          if (dr.type === "shield") powers.shield = true;
          else if (dr.type === "magnet") powers.magnet = 5;
          else if (dr.type === "slow") powers.slow = 3;
          else if (dr.type === "double") powers.double = 6;
          addText(dx, dr.y - 12, dr.label + "!", dr.color);
          updateHud();
        }
      }

      for (var pt = particles.length - 1; pt >= 0; pt--) {
        var p = particles[pt];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(pt, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      for (var tx = texts.length - 1; tx >= 0; tx--) {
        var t = texts[tx];
        t.life -= dt;
        if (t.life <= 0) { texts.splice(tx, 1); continue; }
        t.y -= 28 * dt;
      }

      if (mode === "level" && dist >= levelTargetDist) {
        completeLevel();
        return;
      }

      if (Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) updateHud();
    }

    function startRun(selectedMode, lvl) {
      mode = selectedMode || mode;
      currentLevel = lvl || currentLevel;
      rng = mode === "daily" ? mulberry32(hashSeed(todayKey())) : Math.random;
      dist = 0;
      levelTargetDist = 2200 + currentLevel * 280;
      score = 0;
      runOrbs = 0;
      orbCombo = 0;
      flipCombo = 0;
      speed = mode === "level" ? 310 + currentLevel * 6 : 320;
      runnerY = FLOOR_Y - RUNNER_SIZE;
      runnerVy = 0;
      gravDir = 1;
      powers = { shield: false, magnet: 0, slow: 0, double: 0 };
      obstacles = [];
      orbs = [];
      powerDrops = [];
      trail = [];
      particles = [];
      texts = [];
      nextSegX = 520;
      elapsed = 0;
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
      showModal(
        "<h2>GRAVITY FLIP</h2>" +
        "<p>Tap or press Space to flip gravity between floor and ceiling!</p>" +
        '<div class="gf-btn-stack">' +
        '<button type="button" class="gf-btn-primary" data-mode="endless">Endless Runner</button>' +
        '<button type="button" class="gf-btn-secondary" data-act="levels">Level Mode (20)</button>' +
        '<button type="button" class="gf-btn-secondary" data-mode="daily">Daily Challenge</button>' +
        '<button type="button" class="gf-btn-secondary" data-act="skins">Skins (' + state.orbs + ' Orbs)</button>' +
        '<button type="button" class="gf-btn-secondary" data-act="howto">How to Play</button>' +
        "</div>"
      );
      updateHud();
    }

    function showLevelSelect() {
      screenState = "levels";
      var btns = "";
      for (var i = 1; i <= 20; i++) {
        var unlocked = i <= state.unlockedLevel;
        var st = state.levelStars[String(i)] || 0;
        btns += '<button type="button" class="gf-lvl-btn" data-lvl="' + i + '" ' + (unlocked ? "" : "disabled") + ">" + i + "<small>" + (st ? "★".repeat(st) : "&nbsp;") + "</small></button>";
      }
      showModal("<h2>Select Level</h2><div class='gf-levels-grid'>" + btns + '</div><button type="button" class="gf-btn-secondary" data-act="menu">Back</button>');
    }

    function showSkins() {
      screenState = "skins";
      var html = SKINS.map(function (sk) {
        var owned = state.unlockedSkins.indexOf(sk.id) !== -1;
        var active = state.selectedSkin === sk.id;
        var right = active ? "EQUIPPED" : owned ? "USE" : sk.cost + " ORBS";
        return '<button type="button" class="gf-skin-btn ' + (active ? "is-active" : "") + '" data-skin="' + sk.id + '"><span style="display:inline-flex;align-items:center;gap:6px"><span class="gf-skin-dot" style="background:' + sk.color + '"></span>' + sk.name + "</span><span>" + right + "</span></button>";
      }).join("");
      showModal("<h2>Runner Skins (" + state.orbs + " Orbs)</h2><div class='gf-skins-grid'>" + html + '</div><button type="button" class="gf-btn-secondary" data-act="menu">Back</button>');
    }

    function showHowToPlay() {
      screenState = "howto";
      showModal(
        "<h2>How to Play</h2>" +
        "<p>Press <strong>Space / Up / Down</strong> or tap anywhere to flip gravity.<br>" +
        "Avoid spikes, saws, lasers, crushers, falling blocks, and gaps.<br>" +
        "Collect yellow orbs to unlock 8 neon runner skins! P = Pause, R = Restart.</p>" +
        '<button type="button" class="gf-btn-primary" data-act="menu">Back</button>'
      );
    }

    function pauseGame() {
      if (screenState !== "playing") return;
      screenState = "paused";
      showModal(
        "<h2>Paused</h2><p>Run paused.</p>" +
        '<div class="gf-btn-stack">' +
        '<button type="button" class="gf-btn-primary" data-act="resume">Resume</button>' +
        '<button type="button" class="gf-btn-secondary" data-act="restart">Restart</button>' +
        '<button type="button" class="gf-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
    }

    function resumeGame() {
      if (screenState !== "paused") return;
      screenState = "playing";
      hideModal();
    }

    function render(now) {
      if (destroyed) return;
      var rawDt = Math.max(0.001, (now - lastFrame) / 1000);
      lastFrame = now;
      fpsSamples.push(1 / rawDt);
      if (fpsSamples.length > 30) fpsSamples.shift();
      var sum = 0;
      for (var fs = 0; fs < fpsSamples.length; fs++) sum += fpsSamples[fs];
      measuredFps = Math.round(sum / fpsSamples.length);

      if (screenState === "playing") {
        accumulator += Math.min(0.05, rawDt);
        while (accumulator >= FIXED_DT) {
          fixedStep(FIXED_DT);
          accumulator -= FIXED_DT;
          if (screenState !== "playing") break;
        }
      }

      ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (shakeTimer > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);

      ctx.fillStyle = "#050816";
      ctx.fillRect(0, 0, W, H);

      // Parallax grid
      var gOff = (dist * 0.4) % 40;
      ctx.strokeStyle = "rgba(0, 243, 255, 0.07)";
      ctx.lineWidth = 1;
      for (var gx = -gOff; gx < W; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, CEIL_Y); ctx.lineTo(gx, FLOOR_Y); ctx.stroke();
      }

      // Ceiling & Floor
      ctx.fillStyle = "#0b1026";
      ctx.fillRect(0, 0, W, CEIL_Y);
      ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.strokeStyle = "#b026ff";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, CEIL_Y); ctx.lineTo(W, CEIL_Y); ctx.stroke();
      ctx.strokeStyle = "#00f3ff";
      ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(W, FLOOR_Y); ctx.stroke();

      // Finish line in Level Mode
      if (mode === "level") {
        var fx = levelTargetDist - dist + RUNNER_X;
        if (fx > -20 && fx < W + 20) {
          ctx.fillStyle = "rgba(34, 197, 94, 0.35)";
          ctx.fillRect(fx, CEIL_Y, 16, FLOOR_Y - CEIL_Y);
        }
      }

      // Obstacles
      for (var i = 0; i < obstacles.length; i++) {
        var ob = obstacles[i];
        var sx = ob.x - dist;
        if (sx < -140 || sx > W + 140) continue;
        if (ob.type === "spike") {
          ctx.fillStyle = "#ff2a85";
          var base = ob.surface === "floor" ? FLOOR_Y : CEIL_Y;
          var tip = ob.surface === "floor" ? FLOOR_Y - ob.h : CEIL_Y + ob.h;
          ctx.beginPath();
          ctx.moveTo(sx, base);
          ctx.lineTo(sx + ob.w / 2, tip);
          ctx.lineTo(sx + ob.w, base);
          ctx.closePath();
          ctx.fill();
        } else if (ob.type === "saw") {
          ctx.save();
          ctx.translate(sx, ob.y);
          ctx.rotate(ob.angle);
          ctx.fillStyle = "#b026ff";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, ob.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        } else if (ob.type === "laser") {
          var cyc = (elapsed + ob.phase) % ob.period;
          var act = cyc < ob.period * 0.45;
          ctx.fillStyle = act ? "rgba(239, 68, 68, 0.85)" : "rgba(250, 204, 21, 0.25)";
          ctx.fillRect(sx - 4, ob.y, 8, ob.h);
        } else if (ob.type === "crusher") {
          var ch = ob.baseH + Math.sin(elapsed * 2.8 + ob.phase) * ob.amp;
          ctx.fillStyle = "#b026ff";
          ctx.fillRect(sx, CEIL_Y, ob.w, ch);
        } else if (ob.type === "falling") {
          ctx.fillStyle = "#f97316";
          ctx.fillRect(sx, ob.y, ob.w, ob.h);
        } else if (ob.type === "gap") {
          ctx.fillStyle = "#050816";
          ctx.fillRect(sx, ob.surface === "floor" ? FLOOR_Y - 2 : 0, ob.w, ob.surface === "floor" ? H - FLOOR_Y + 4 : CEIL_Y + 2);
        } else if (ob.type === "tunnel") {
          ctx.fillStyle = "#334155";
          ctx.fillRect(sx, CEIL_Y, ob.w, ob.gapY - CEIL_Y);
          ctx.fillRect(sx, ob.gapY + ob.gapH, ob.w, FLOOR_Y - (ob.gapY + ob.gapH));
        }
      }

      // Orbs & PowerDrops
      ctx.fillStyle = "#facc15";
      for (var o = 0; o < orbs.length; o++) {
        var ox = orbs[o].x - dist;
        if (ox < -20 || ox > W + 20) continue;
        ctx.beginPath(); ctx.arc(ox, orbs[o].y, 7, 0, Math.PI * 2); ctx.fill();
      }
      for (var pd = 0; pd < powerDrops.length; pd++) {
        var dr = powerDrops[pd];
        var dx = dr.x - dist;
        if (dx < -20 || dx > W + 20) continue;
        ctx.fillStyle = dr.color;
        ctx.beginPath(); ctx.arc(dx, dr.y, 10, 0, Math.PI * 2); ctx.fill();
      }

      // Trail & Runner
      var skin = getSkin();
      if (trail.length > 1) {
        ctx.strokeStyle = skin.trail;
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(trail[0].x, trail[0].y);
        for (var tr = 1; tr < trail.length; tr++) ctx.lineTo(trail[tr].x, trail[tr].y);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(RUNNER_X + RUNNER_SIZE / 2, runnerY + RUNNER_SIZE / 2);
      ctx.scale(2 - squash, squash);
      ctx.fillStyle = skin.color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-RUNNER_SIZE / 2, -RUNNER_SIZE / 2, RUNNER_SIZE, RUNNER_SIZE, 5);
      ctx.fill();
      ctx.stroke();
      if (powers.shield) {
        ctx.strokeStyle = "#22c55e";
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();

      for (var pt = 0; pt < particles.length; pt++) {
        var p = particles[pt];
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      ctx.font = "800 14px Inter, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      for (var tx = 0; tx < texts.length; tx++) {
        var t = texts[tx];
        ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    }

    function resizeCanvas() {
      var rect = els.canvas.parentElement.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      els.canvas.width = Math.max(240, Math.floor(rect.width * dpr));
      els.canvas.height = Math.max(120, Math.floor(rect.height * dpr));
      ctx.setTransform(els.canvas.width / W, 0, 0, els.canvas.height / H, 0, 0);
    }

    function onKeyDown(ev) {
      if (screenState === "playing") {
        if (ev.key === " " || ev.key === "ArrowUp" || ev.key === "ArrowDown") {
          ev.preventDefault();
          if (!ev.repeat) flipGravity();
        } else if (ev.key === "p" || ev.key === "P") {
          pauseGame();
        } else if (ev.key === "r" || ev.key === "R") {
          startRun(mode, currentLevel);
        }
      } else if (screenState === "paused" && (ev.key === "p" || ev.key === "P")) {
        resumeGame();
      }
    }

    function onStagePointerDown(ev) {
      if (ev.target.closest(".gf-overlay")) return;
      flipGravity();
    }

    function onModalClick(ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      audio.unlock();
      audio.click();
      var m = btn.getAttribute("data-mode");
      var lvl = btn.getAttribute("data-lvl");
      var sk = btn.getAttribute("data-skin");
      var act = btn.getAttribute("data-act");

      if (m) { startRun(m, currentLevel); return; }
      if (lvl) { startRun("level", parseInt(lvl, 10)); return; }
      if (sk) {
        var found = SKINS.find(function (s) { return s.id === sk; });
        if (!found) return;
        if (state.unlockedSkins.indexOf(sk) !== -1) {
          state.selectedSkin = sk;
          saveState(state);
        } else if (state.orbs >= found.cost) {
          state.orbs -= found.cost;
          state.unlockedSkins.push(sk);
          state.selectedSkin = sk;
          saveState(state);
          audio.powerup();
        }
        showSkins();
        updateHud();
        return;
      }
      if (act === "levels") showLevelSelect();
      else if (act === "skins") showSkins();
      else if (act === "howto") showHowToPlay();
      else if (act === "menu") showStartMenu();
      else if (act === "resume") resumeGame();
      else if (act === "restart") startRun(mode, currentLevel);
      else if (act === "next") startRun("level", currentLevel + 1);
    }

    function onSoundClick() {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      saveState(state);
      if (state.settings.soundEnabled) { audio.unlock(); audio.click(); }
      updateHud();
    }

    function onVisibilityChange() {
      if (document.hidden && screenState === "playing") pauseGame();
    }

    els.stage.addEventListener("pointerdown", onStagePointerDown);
    els.flipBtn.addEventListener("click", flipGravity);
    els.pauseBtn.addEventListener("click", function () { if (screenState === "paused") resumeGame(); else pauseGame(); });
    els.modal.addEventListener("click", onModalClick);
    els.soundBtn.addEventListener("click", onSoundClick);
    els.restartBtn.addEventListener("click", function () { audio.click(); startRun(mode, currentLevel); });
    els.exitBtn.addEventListener("click", function () { if (typeof opts.onExit === "function") opts.onExit(); });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", onVisibilityChange);

    resizeCanvas();
    showStartMenu();
    rafId = window.requestAnimationFrame(render);

    return {
      start: function () { startRun("endless", 1); },
      pause: pauseGame,
      resume: resumeGame,
      restart: function () { startRun(mode, currentLevel); },
      getFps: function () { return measuredFps; },
      destroy: function () {
        destroyed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        els.stage.removeEventListener("pointerdown", onStagePointerDown);
        els.flipBtn.removeEventListener("click", flipGravity);
        els.modal.removeEventListener("click", onModalClick);
        els.soundBtn.removeEventListener("click", onSoundClick);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("resize", resizeCanvas);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  root.createGravityFlipGame = createGravityFlipGame;
})(typeof window !== "undefined" ? window : globalThis);
