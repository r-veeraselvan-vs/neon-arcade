(function () {
  "use strict";

  var W = 600;
  var H = 700;
  var FIXED_DT = 1 / 60;
  var STORAGE_KEY = "alienInvasion_state";
  var MAX_PARTICLES = 180;

  var POWER_LIST = [
    { type: "rapid", label: "RAPID", color: "#00f3ff" },
    { type: "triple", label: "TRIPLE", color: "#facc15" },
    { type: "pierce", label: "PIERCE", color: "#b026ff" },
    { type: "shield", label: "SHIELD", color: "#22c55e" },
    { type: "slow", label: "SLOW", color: "#bae6fd" },
    { type: "life", label: "+LIFE", color: "#ff2a85" },
    { type: "nova", label: "NOVA", color: "#f97316" }
  ];

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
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
      bestScores: { campaign: 0, endless: 0, daily: 0 },
      highestWave: 1,
      dailyResults: {},
      settings: { soundEnabled: true, touchButtons: false }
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
        ["campaign", "endless", "daily"].forEach(function (m) {
          if (Number.isFinite(p.bestScores[m]) && p.bestScores[m] >= 0) s.bestScores[m] = Math.floor(p.bestScores[m]);
        });
      }
      if (Number.isFinite(p.highestWave) && p.highestWave >= 1) s.highestWave = Math.floor(p.highestWave);
      if (p.dailyResults && typeof p.dailyResults === "object") s.dailyResults = p.dailyResults;
      if (p.settings && typeof p.settings === "object") {
        s.settings.soundEnabled = typeof p.settings.soundEnabled === "boolean" ? p.settings.soundEnabled : true;
        s.settings.touchButtons = typeof p.settings.touchButtons === "boolean" ? p.settings.touchButtons : false;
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
  AudioEngine.prototype.shot = function () { this.tone(760, 320, 0.07, "square", 0.08); };
  AudioEngine.prototype.hit = function () { this.tone(360, 220, 0.06, "triangle", 0.12); };
  AudioEngine.prototype.explode = function (big) { this.tone(big ? 140 : 240, 48, big ? 0.3 : 0.14, "sawtooth", big ? 0.22 : 0.14); };
  AudioEngine.prototype.powerup = function () { this.tone(520, 1080, 0.2, "triangle", 0.16); };
  AudioEngine.prototype.shieldHit = function () { this.tone(420, 190, 0.14, "square", 0.14); };
  AudioEngine.prototype.lifeLost = function () { this.tone(240, 75, 0.3, "sawtooth", 0.2); };
  AudioEngine.prototype.bossAlarm = function () { this.tone(260, 440, 0.35, "sawtooth", 0.15); };
  AudioEngine.prototype.bossDefeat = function () {
    var self = this;
    [320, 480, 640, 960].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 1.1, 0.18, "triangle", 0.2); }, i * 80);
    });
  };
  AudioEngine.prototype.waveClear = function () {
    var self = this;
    [523, 659, 784].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 1.04, 0.14, "triangle", 0.16); }, i * 80);
    });
  };
  AudioEngine.prototype.gameOver = function () {
    var self = this;
    [340, 260, 180].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 0.85, 0.2, "sawtooth", 0.15); }, i * 120);
    });
  };

  function createAlienInvasionGame(container, options) {
    var opts = options || {};
    var state = loadState();
    var mode = "campaign"; // campaign | endless | daily
    var rng = Math.random;

    var screenState = "start"; // start | howto | settings | playing | paused | waveclear | gameover
    var wave = 1;
    var score = 0;
    var lives = 3;
    var waveDamageTaken = false;
    var comboCount = 0;
    var comboTimer = 0;

    var player = { x: W / 2, y: 642, w: 40, h: 24, speed: 340, cooldown: 0, invuln: 0, shieldBubble: false };
    var powers = { rapid: 0, triple: 0, pierce: 0, slow: 0 };

    var aliens = [];
    var alienDir = 1;
    var totalWaveAliens = 1;
    var boss = null;
    var mothership = null;
    var mothershipTimer = 14;

    var playerShots = [];
    var enemyShots = [];
    var drops = [];
    var bunkers = [];
    var particles = [];
    var texts = [];
    var stars = [];
    for (var st = 0; st < 70; st++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, r: 0.7 + Math.random() * 1.5, spd: 18 + Math.random() * 45 });
    }

    var keys = { left: false, right: false, fire: false };
    var touchMove = { active: false, targetX: W / 2 };
    var bannerText = "";
    var bannerTimer = 0;
    var shakeTimer = 0;
    var accumulator = 0;
    var lastFrame = performance.now();
    var fpsSamples = [];
    var measuredFps = 60;
    var rafId = null;
    var destroyed = false;

    var audio = new AudioEngine(function () { return state.settings; }, function () { return screenState === "paused"; });

    container.innerHTML = [
      '<div class="ai-shell">',
      '  <div class="ai-hud">',
      '    <div class="ai-hud-top">',
      '      <div class="ai-title-group">',
      '        <span class="ai-badge" id="ai-mode-badge">CAMPAIGN</span>',
      '        <span class="ai-game-name">ALIEN INVASION</span>',
      '      </div>',
      '      <div class="ai-hud-actions">',
      '        <button type="button" class="ai-icon-btn" id="ai-sound-btn" aria-label="Toggle sound">🔊 Sound</button>',
      '        <button type="button" class="ai-icon-btn" id="ai-restart-btn" aria-label="Restart">↻</button>',
      '        <button type="button" class="ai-icon-btn" id="ai-exit-btn" aria-label="Exit to arcade">Exit</button>',
      '      </div>',
      '    </div>',
      '    <div class="ai-stats">',
      '      <div class="ai-stat"><span class="ai-stat-label">Score</span><span class="ai-stat-val" id="ai-score-val">0</span></div>',
      '      <div class="ai-stat"><span class="ai-stat-label">Best</span><span class="ai-stat-val" id="ai-best-val">0</span></div>',
      '      <div class="ai-stat"><span class="ai-stat-label">Wave</span><span class="ai-stat-val" id="ai-wave-val">1</span></div>',
      '      <div class="ai-stat"><span class="ai-stat-label">Lives</span><span class="ai-stat-val ai-hearts" id="ai-lives-val">♥♥♥</span></div>',
      '    </div>',
      '    <div class="ai-power-bars" id="ai-power-bars"></div>',
      '  </div>',
      '  <div class="ai-stage">',
      '    <canvas class="ai-canvas" id="ai-canvas" aria-label="Alien Invasion space arena"></canvas>',
      '    <div class="ai-overlay" id="ai-overlay"><div class="ai-modal" id="ai-modal"></div></div>',
      '  </div>',
      '  <div class="ai-bottom">',
      '    <div class="ai-touch-pad" id="ai-touch-pad" hidden>',
      '      <button type="button" class="ai-ctrl-btn" id="ai-left-btn">◀ Left</button>',
      '      <button type="button" class="ai-ctrl-btn" id="ai-right-btn">Right ▶</button>',
      '      <button type="button" class="ai-ctrl-btn" id="ai-fire-btn">⚡ FIRE</button>',
      '    </div>',
      '    <div class="ai-ctrl-row">',
      '      <button type="button" class="ai-ctrl-btn" id="ai-pause-btn">⏸ Pause</button>',
      '      <button type="button" class="ai-ctrl-btn" id="ai-settings-btn">⚙ Controls</button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("\n");

    var els = {
      modeBadge: container.querySelector("#ai-mode-badge"),
      soundBtn: container.querySelector("#ai-sound-btn"),
      restartBtn: container.querySelector("#ai-restart-btn"),
      exitBtn: container.querySelector("#ai-exit-btn"),
      scoreVal: container.querySelector("#ai-score-val"),
      bestVal: container.querySelector("#ai-best-val"),
      waveVal: container.querySelector("#ai-wave-val"),
      livesVal: container.querySelector("#ai-lives-val"),
      powerBars: container.querySelector("#ai-power-bars"),
      canvas: container.querySelector("#ai-canvas"),
      overlay: container.querySelector("#ai-overlay"),
      modal: container.querySelector("#ai-modal"),
      touchPad: container.querySelector("#ai-touch-pad"),
      leftBtn: container.querySelector("#ai-left-btn"),
      rightBtn: container.querySelector("#ai-right-btn"),
      fireBtn: container.querySelector("#ai-fire-btn"),
      pauseBtn: container.querySelector("#ai-pause-btn"),
      settingsBtn: container.querySelector("#ai-settings-btn")
    };

    var ctx = els.canvas.getContext("2d");

    function updateHud() {
      els.modeBadge.textContent = mode.toUpperCase();
      els.scoreVal.textContent = String(score);
      els.bestVal.textContent = String(state.bestScores[mode] || 0);
      els.waveVal.textContent = mode === "campaign" ? wave + "/30" : String(wave);
      els.livesVal.textContent = "♥".repeat(Math.max(0, lives));
      els.soundBtn.textContent = state.settings.soundEnabled ? "🔊 Sound" : "🔇 Muted";
      els.soundBtn.setAttribute("aria-pressed", state.settings.soundEnabled ? "true" : "false");
      els.touchPad.hidden = !state.settings.touchButtons;

      var pills = [];
      if (powers.rapid > 0) pills.push("RAPID " + Math.ceil(powers.rapid) + "s");
      if (powers.triple > 0) pills.push("TRIPLE " + Math.ceil(powers.triple) + "s");
      if (powers.pierce > 0) pills.push("PIERCE " + Math.ceil(powers.pierce) + "s");
      if (powers.slow > 0) pills.push("SLOW " + Math.ceil(powers.slow) + "s");
      if (player.shieldBubble) pills.push("SHIELD ON");
      els.powerBars.innerHTML = pills.map(function (t) { return '<span class="ai-power-pill">' + t + "</span>"; }).join("");
    }

    function buildBunkers() {
      bunkers = [];
      var centers = [105, 235, 365, 495];
      for (var i = 0; i < centers.length; i++) {
        var bx = centers[i] - 30;
        var by = 562;
        for (var r = 0; r < 3; r++) {
          for (var c = 0; c < 6; c++) {
            if (r === 2 && (c === 2 || c === 3)) continue;
            bunkers.push({ x: bx + c * 10, y: by + r * 10, w: 9, h: 9, hp: 2 });
          }
        }
      }
    }

    function spawnParticles(x, y, color, count) {
      for (var i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        var a = Math.random() * Math.PI * 2;
        var sp = 50 + Math.random() * 190;
        particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4 + Math.random() * 0.3, maxLife: 0.7, size: 2.5 + Math.random() * 3.5, color: color });
      }
    }

    function addFloatText(x, y, txt, color) {
      texts.push({ x: x, y: y, text: txt, color: color || "#facc15", life: 0.9, maxLife: 0.9 });
    }

    function setupWave(wNum) {
      wave = wNum;
      if (wave > state.highestWave) { state.highestWave = wave; saveState(state); }
      waveDamageTaken = false;
      aliens = [];
      boss = null;
      playerShots = [];
      enemyShots = [];
      alienDir = 1;

      if (wave % 5 === 0) {
        boss = {
          x: W / 2, y: 110, w: 120, h: 58,
          hp: 26 + wave * 3, maxHp: 26 + wave * 3,
          dir: 1, speed: 95 + wave * 2,
          fireTimer: 1.2, laserTimer: 5.5, laserActive: 0, summonTimer: 7.5
        };
        bannerText = "WAVE " + wave + " – BOSS INCOMING!";
        bannerTimer = 2.6;
        audio.bossAlarm();
        updateHud();
        return;
      }

      var rows = Math.min(5, 3 + Math.floor((wave - 1) / 3));
      var cols = Math.min(9, 7 + Math.floor((wave - 1) / 5));
      var startX = (W - (cols - 1) * 52) / 2;
      var typesByRow = ["bomber", "shielder", "splitter", "weaver", "drone"];

      for (var r = 0; r < rows; r++) {
        var t = typesByRow[(rows - 1 - r) % typesByRow.length];
        if (wave < 3 && (t === "splitter" || t === "bomber")) t = "weaver";
        for (var c = 0; c < cols; c++) {
          var hp = (t === "shielder" || t === "bomber") ? 2 : 1;
          aliens.push({
            x: startX + c * 52, y: 82 + r * 42,
            w: 30, h: 24, type: t, hp: hp, maxHp: hp,
            phase: c * 0.6 + r * 0.4, fireCd: 1.5 + rng() * 4.5
          });
        }
      }
      totalWaveAliens = aliens.length;
      bannerText = "WAVE " + wave;
      bannerTimer = 1.6;
      updateHud();
    }

    function addScore(pts, x, y) {
      comboTimer = 1.2;
      comboCount = Math.min(5, comboCount + 1);
      var gained = pts * (comboCount >= 3 ? 2 : 1);
      score += gained;
      if (score > (state.bestScores[mode] || 0)) {
        state.bestScores[mode] = score;
        saveState(state);
      }
      if (typeof opts.onScoreChange === "function") opts.onScoreChange(score);
      if (x !== undefined) addFloatText(x, y, "+" + gained, "#00f3ff");
      updateHud();
    }

    function damagePlayer() {
      if (player.invuln > 0) return;
      if (player.shieldBubble) {
        player.shieldBubble = false;
        player.invuln = 1.0;
        audio.shieldHit();
        spawnParticles(player.x, player.y, "#22c55e", 14);
        updateHud();
        return;
      }
      lives--;
      waveDamageTaken = true;
      player.invuln = 1.8;
      shakeTimer = 0.28;
      audio.lifeLost();
      spawnParticles(player.x, player.y, "#ef4444", 20);
      updateHud();
      if (lives <= 0) {
        endGame(false, "Your defender was destroyed!");
      }
    }

    function maybeDropPower(x, y) {
      if (rng() > 0.16) return;
      var p = POWER_LIST[Math.floor(rng() * POWER_LIST.length)];
      drops.push({ x: x, y: y, vy: 135, type: p.type, label: p.label, color: p.color });
    }

    function applyPower(type) {
      audio.powerup();
      if (type === "rapid") powers.rapid = 7;
      else if (type === "triple") powers.triple = 7;
      else if (type === "pierce") powers.pierce = 6;
      else if (type === "slow") powers.slow = 5;
      else if (type === "shield") player.shieldBubble = true;
      else if (type === "life") lives = Math.min(5, lives + 1);
      else if (type === "nova") {
        shakeTimer = 0.3;
        enemyShots = [];
        for (var i = aliens.length - 1; i >= 0; i--) {
          if (aliens[i].type !== "shielder" || aliens[i].hp === 1) {
            spawnParticles(aliens[i].x, aliens[i].y, "#f97316", 10);
            addScore(40, aliens[i].x, aliens[i].y);
            aliens.splice(i, 1);
          } else {
            aliens[i].hp--;
          }
        }
      }
      addFloatText(player.x, player.y - 24, type.toUpperCase() + "!", "#facc15");
      updateHud();
    }

    function fixedStep(dt) {
      for (var s = 0; s < stars.length; s++) {
        stars[s].y += stars[s].spd * dt;
        if (stars[s].y > H) { stars[s].y = 0; stars[s].x = Math.random() * W; }
      }

      if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) comboCount = 0;
      }

      ["rapid", "triple", "pierce", "slow"].forEach(function (k) {
        if (powers[k] > 0) {
          var prev = Math.ceil(powers[k]);
          powers[k] = Math.max(0, powers[k] - dt);
          if (Math.ceil(powers[k]) !== prev) updateHud();
        }
      });

      if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
      if (player.cooldown > 0) player.cooldown = Math.max(0, player.cooldown - dt);

      // Player movement
      if (touchMove.active) {
        var diff = touchMove.targetX - player.x;
        var maxStep = player.speed * dt * 1.4;
        player.x += Math.abs(diff) > maxStep ? Math.sign(diff) * maxStep : diff;
      } else {
        if (keys.left) player.x -= player.speed * dt;
        if (keys.right) player.x += player.speed * dt;
      }
      player.x = Math.max(26, Math.min(W - 26, player.x));

      // Firing
      if ((keys.fire || touchMove.active) && player.cooldown <= 0) {
        player.cooldown = powers.rapid > 0 ? 0.13 : 0.25;
        audio.shot();
        var pierce = powers.pierce > 0 ? 3 : 1;
        if (powers.triple > 0) {
          playerShots.push({ x: player.x, y: player.y - 16, vx: 0, vy: -520, pierce: pierce });
          playerShots.push({ x: player.x - 10, y: player.y - 12, vx: -95, vy: -500, pierce: pierce });
          playerShots.push({ x: player.x + 10, y: player.y - 12, vx: 95, vy: -500, pierce: pierce });
        } else {
          playerShots.push({ x: player.x, y: player.y - 16, vx: 0, vy: -520, pierce: pierce });
        }
      }

      // Mothership
      mothershipTimer -= dt;
      if (mothershipTimer <= 0 && !mothership && !boss) {
        mothershipTimer = 15 + rng() * 10;
        var fromLeft = rng() < 0.5;
        mothership = { x: fromLeft ? -30 : W + 30, y: 42, vx: fromLeft ? 130 : -130, w: 48, h: 20 };
      }
      if (mothership) {
        mothership.x += mothership.vx * dt;
        if (mothership.x < -60 || mothership.x > W + 60) mothership = null;
      }

      var timeScale = powers.slow > 0 ? 0.48 : 1;

      // Aliens formation
      if (aliens.length > 0) {
        var speedBoost = 1 + (1 - aliens.length / Math.max(1, totalWaveAliens)) * 1.45 + wave * 0.03;
        var vx = alienDir * 44 * speedBoost * timeScale;
        var hitEdge = false;
        for (var i = 0; i < aliens.length; i++) {
          var al = aliens[i];
          al.x += vx * dt;
          al.phase += dt * 3;
          if (al.type === "weaver") al.x += Math.sin(al.phase) * 34 * dt * timeScale;
          if (al.x < 24 || al.x > W - 24) hitEdge = true;

          al.fireCd -= dt * timeScale;
          if (al.fireCd <= 0) {
            al.fireCd = Math.max(1.2, (4.8 - wave * 0.08) + rng() * 3.5);
            if (rng() < 0.45) {
              var isBomb = al.type === "bomber";
              enemyShots.push({ x: al.x, y: al.y + 12, vx: 0, vy: isBomb ? 190 : 250, r: isBomb ? 6 : 4 });
            }
          }
          if (al.y >= player.y - 18) {
            endGame(false, "Aliens breached your defense line!");
            return;
          }
        }
        if (hitEdge) {
          alienDir *= -1;
          for (var j = 0; j < aliens.length; j++) aliens[j].y += 16;
        }
      }

      // Boss update
      if (boss) {
        boss.x += boss.dir * boss.speed * dt * timeScale;
        if (boss.x < 75) { boss.x = 75; boss.dir = 1; }
        if (boss.x > W - 75) { boss.x = W - 75; boss.dir = -1; }

        boss.fireTimer -= dt * timeScale;
        if (boss.fireTimer <= 0) {
          boss.fireTimer = 1.35;
          [-110, 0, 110].forEach(function (svx) {
            enemyShots.push({ x: boss.x, y: boss.y + 28, vx: svx, vy: 260, r: 5 });
          });
        }
        boss.laserTimer -= dt * timeScale;
        if (boss.laserTimer <= 0) {
          boss.laserActive = 1.0;
          boss.laserTimer = 5.5;
        }
        if (boss.laserActive > 0) {
          boss.laserActive -= dt;
          if (boss.laserActive < 0.55 && Math.abs(player.x - boss.x) < 24) {
            damagePlayer();
          }
        }
        boss.summonTimer -= dt * timeScale;
        if (boss.summonTimer <= 0 && aliens.length < 6) {
          boss.summonTimer = 7.0;
          aliens.push({ x: boss.x - 40, y: boss.y + 44, w: 26, h: 20, type: "drone", hp: 1, maxHp: 1, phase: 0, fireCd: 2 });
          aliens.push({ x: boss.x + 40, y: boss.y + 44, w: 26, h: 20, type: "drone", hp: 1, maxHp: 1, phase: 1, fireCd: 2 });
        }
      }

      // Player shots
      for (var ps = playerShots.length - 1; ps >= 0; ps--) {
        var sh = playerShots[ps];
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        if (sh.y < -20 || sh.x < -20 || sh.x > W + 20) { playerShots.splice(ps, 1); continue; }

        var hitSomething = false;
        for (var b = bunkers.length - 1; b >= 0; b--) {
          var bk = bunkers[b];
          if (sh.x >= bk.x && sh.x <= bk.x + bk.w && sh.y >= bk.y && sh.y <= bk.y + bk.h) {
            bk.hp--;
            if (bk.hp <= 0) bunkers.splice(b, 1);
            playerShots.splice(ps, 1);
            hitSomething = true;
            break;
          }
        }
        if (hitSomething) continue;

        if (mothership && Math.abs(sh.x - mothership.x) < 26 && Math.abs(sh.y - mothership.y) < 14) {
          spawnParticles(mothership.x, mothership.y, "#facc15", 16);
          addScore(250, mothership.x, mothership.y);
          audio.explode(true);
          mothership = null;
          playerShots.splice(ps, 1);
          continue;
        }

        if (boss && Math.abs(sh.x - boss.x) < boss.w / 2 && Math.abs(sh.y - boss.y) < boss.h / 2) {
          boss.hp--;
          shakeTimer = 0.08;
          audio.hit();
          spawnParticles(sh.x, sh.y, "#ff2a85", 5);
          playerShots.splice(ps, 1);
          if (boss.hp <= 0) {
            spawnParticles(boss.x, boss.y, "#facc15", 32);
            audio.bossDefeat();
            addScore(500 + wave * 50, boss.x, boss.y);
            boss = null;
          }
          continue;
        }

        for (var a = aliens.length - 1; a >= 0; a--) {
          var aln = aliens[a];
          if (Math.abs(sh.x - aln.x) < aln.w / 2 + 3 && Math.abs(sh.y - aln.y) < aln.h / 2 + 4) {
            aln.hp--;
            sh.pierce--;
            if (aln.hp <= 0) {
              audio.explode(false);
              spawnParticles(aln.x, aln.y, "#00f3ff", 10);
              var pts = aln.type === "bomber" ? 80 : aln.type === "shielder" ? 70 : aln.type === "splitter" ? 60 : 40;
              addScore(pts, aln.x, aln.y);
              maybeDropPower(aln.x, aln.y);
              if (aln.type === "splitter") {
                aliens.push({ x: aln.x - 16, y: aln.y, w: 20, h: 16, type: "mini", hp: 1, maxHp: 1, phase: 0, fireCd: 2.5 });
                aliens.push({ x: aln.x + 16, y: aln.y, w: 20, h: 16, type: "mini", hp: 1, maxHp: 1, phase: 1.5, fireCd: 2.5 });
              }
              aliens.splice(a, 1);
            } else {
              audio.hit();
            }
            if (sh.pierce <= 0) {
              playerShots.splice(ps, 1);
              break;
            }
          }
        }
      }

      // Enemy shots
      for (var es = enemyShots.length - 1; es >= 0; es--) {
        var esh = enemyShots[es];
        esh.x += esh.vx * dt * timeScale;
        esh.y += esh.vy * dt * timeScale;
        if (esh.y > H + 20) { enemyShots.splice(es, 1); continue; }

        var hitB = false;
        for (var b2 = bunkers.length - 1; b2 >= 0; b2--) {
          var bk2 = bunkers[b2];
          if (esh.x >= bk2.x && esh.x <= bk2.x + bk2.w && esh.y >= bk2.y && esh.y <= bk2.y + bk2.h) {
            bk2.hp--;
            if (bk2.hp <= 0) bunkers.splice(b2, 1);
            enemyShots.splice(es, 1);
            hitB = true;
            break;
          }
        }
        if (hitB) continue;

        if (Math.abs(esh.x - player.x) < 18 && Math.abs(esh.y - player.y) < 14) {
          enemyShots.splice(es, 1);
          damagePlayer();
        }
      }

      // Drops
      for (var dr = drops.length - 1; dr >= 0; dr--) {
        var d = drops[dr];
        d.y += d.vy * dt;
        if (d.y > H + 20) { drops.splice(dr, 1); continue; }
        if (Math.abs(d.x - player.x) < 26 && Math.abs(d.y - player.y) < 20) {
          applyPower(d.type);
          drops.splice(dr, 1);
        }
      }

      // Particles & Texts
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

      // Wave clear check
      if (aliens.length === 0 && !boss) {
        audio.waveClear();
        var waveBonus = 150 + (waveDamageTaken ? 0 : 100);
        addScore(waveBonus);
        if (mode === "campaign" && wave >= 30) {
          endGame(true, "All 30 Alien Waves Defeated!");
          return;
        }
        setupWave(wave + 1);
      }
    }

    function endGame(won, reason) {
      screenState = "gameover";
      if (won) audio.bossDefeat();
      else audio.gameOver();
      if (mode === "daily") {
        state.dailyResults[todayKey()] = Math.max(score, state.dailyResults[todayKey()] || 0);
        saveState(state);
      }
      showModal(
        "<h2>" + (won ? "Earth Defended!" : "Game Over") + "</h2>" +
        "<p>" + reason + "<br>Score: <strong>" + score + "</strong> • Wave: <strong>" + wave + "</strong></p>" +
        '<div class="ai-btn-stack">' +
        '<button type="button" class="ai-btn-primary" data-act="restart">Play Again</button>' +
        '<button type="button" class="ai-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") opts.onGameOver({ won: won, score: score, wave: wave, mode: mode });
    }

    function startMode(selectedMode) {
      mode = selectedMode || mode;
      rng = mode === "daily" ? mulberry32(hashSeed(todayKey())) : Math.random;
      score = 0;
      lives = 3;
      comboCount = 0;
      powers = { rapid: 0, triple: 0, pierce: 0, slow: 0 };
      player.x = W / 2;
      player.invuln = 0;
      player.shieldBubble = false;
      drops = [];
      particles = [];
      texts = [];
      mothership = null;
      buildBunkers();
      setupWave(1);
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
        "<h2>ALIEN INVASION</h2>" +
        "<p>Defend Earth from 30 descending alien waves and multi-phase bosses!</p>" +
        '<div class="ai-btn-stack">' +
        '<button type="button" class="ai-btn-primary" data-mode="campaign">Campaign (30 Waves)</button>' +
        '<button type="button" class="ai-btn-secondary" data-mode="endless">Endless Mode</button>' +
        '<button type="button" class="ai-btn-secondary" data-mode="daily">Daily Challenge</button>' +
        '<button type="button" class="ai-btn-secondary" data-act="settings">Settings</button>' +
        '<button type="button" class="ai-btn-secondary" data-act="howto">How to Play</button>' +
        "</div>"
      );
      updateHud();
    }

    function showSettings() {
      screenState = "settings";
      showModal(
        "<h2>Settings</h2>" +
        '<p>On-Screen Touch Buttons: <strong>' + (state.settings.touchButtons ? "ON" : "OFF") + "</strong></p>" +
        '<div class="ai-btn-stack">' +
        '<button type="button" class="ai-btn-secondary" data-act="toggleTouch">Toggle On-Screen Buttons</button>' +
        '<button type="button" class="ai-btn-primary" data-act="back">' + (aliens.length || boss ? "Resume" : "Back") + "</button>" +
        "</div>"
      );
    }

    function showHowToPlay() {
      screenState = "howto";
      showModal(
        "<h2>How to Play</h2>" +
        "<p>Move with <strong>Arrow Keys / A-D</strong>, hold <strong>Space</strong> to shoot.<br>" +
        "On mobile, drag to move &amp; auto-fire or enable touch buttons in Settings.<br>" +
        "Every 5th wave brings a Boss. P = Pause, R = Restart.</p>" +
        '<button type="button" class="ai-btn-primary" data-act="menu">Back</button>'
      );
    }

    function pauseGame() {
      if (screenState !== "playing") return;
      screenState = "paused";
      showModal(
        "<h2>Paused</h2>" +
        "<p>Mission paused.</p>" +
        '<div class="ai-btn-stack">' +
        '<button type="button" class="ai-btn-primary" data-act="resume">Resume</button>' +
        '<button type="button" class="ai-btn-secondary" data-act="restart">Restart</button>' +
        '<button type="button" class="ai-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
    }

    function resumeGame() {
      if (screenState !== "paused" && screenState !== "settings") return;
      screenState = "playing";
      hideModal();
      updateHud();
    }

    function drawAlien(al) {
      var col = al.type === "bomber" ? "#facc15" : al.type === "shielder" ? "#b026ff" : al.type === "splitter" ? "#f97316" : al.type === "weaver" ? "#ff2a85" : "#22c55e";
      ctx.save();
      ctx.fillStyle = col;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(al.x, al.y - al.h / 2);
      ctx.lineTo(al.x + al.w / 2, al.y);
      ctx.lineTo(al.x + al.w / 3, al.y + al.h / 2);
      ctx.lineTo(al.x - al.w / 3, al.y + al.h / 2);
      ctx.lineTo(al.x - al.w / 2, al.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (al.type === "shielder" && al.hp > 1) {
        ctx.strokeStyle = "#00f3ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(al.x, al.y, al.w * 0.65, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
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

      // Stars
      ctx.fillStyle = "rgba(220, 245, 255, 0.75)";
      for (var s = 0; s < stars.length; s++) {
        ctx.fillRect(stars[s].x, stars[s].y, stars[s].r, stars[s].r);
      }

      // Bunkers
      for (var b = 0; b < bunkers.length; b++) {
        var bk = bunkers[b];
        ctx.fillStyle = bk.hp === 2 ? "#00f3ff" : "#3b82f6";
        ctx.fillRect(bk.x, bk.y, bk.w, bk.h);
      }

      // Mothership
      if (mothership) {
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.ellipse(mothership.x, mothership.y, 24, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Aliens
      for (var a = 0; a < aliens.length; a++) drawAlien(aliens[a]);

      // Boss
      if (boss) {
        ctx.save();
        ctx.fillStyle = "#ff2a85";
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(boss.x - boss.w / 2, boss.y - boss.h / 2, boss.w, boss.h, 14);
        ctx.fill();
        ctx.stroke();
        // Health bar
        ctx.fillStyle = "rgba(255,255,255,0.2)";
        ctx.fillRect(boss.x - 60, boss.y - 44, 120, 8);
        ctx.fillStyle = "#22c55e";
        ctx.fillRect(boss.x - 60, boss.y - 44, 120 * Math.max(0, boss.hp / boss.maxHp), 8);
        if (boss.laserActive > 0) {
          ctx.fillStyle = boss.laserActive < 0.55 ? "rgba(239, 68, 68, 0.78)" : "rgba(250, 204, 21, 0.28)";
          ctx.fillRect(boss.x - 16, boss.y + 28, 32, H - boss.y);
        }
        ctx.restore();
      }

      // Shots
      ctx.fillStyle = "#00f3ff";
      for (var ps = 0; ps < playerShots.length; ps++) {
        ctx.fillRect(playerShots[ps].x - 2, playerShots[ps].y - 8, 4, 14);
      }
      ctx.fillStyle = "#ef4444";
      for (var es = 0; es < enemyShots.length; es++) {
        ctx.beginPath();
        ctx.arc(enemyShots[es].x, enemyShots[es].y, enemyShots[es].r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drops
      for (var dr = 0; dr < drops.length; dr++) {
        var d = drops[dr];
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player
      if (player.invuln <= 0 || Math.floor(player.invuln * 12) % 2 === 0) {
        ctx.save();
        ctx.fillStyle = "#00f3ff";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - 14);
        ctx.lineTo(player.x + 20, player.y + 12);
        ctx.lineTo(player.x, player.y + 5);
        ctx.lineTo(player.x - 20, player.y + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (player.shieldBubble) {
          ctx.strokeStyle = "#22c55e";
          ctx.beginPath();
          ctx.arc(player.x, player.y, 26, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Particles & Floating text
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

      if (bannerTimer > 0) {
        ctx.fillStyle = "rgba(5, 8, 22, 0.78)";
        ctx.fillRect(90, H / 2 - 26, W - 180, 52);
        ctx.fillStyle = "#facc15";
        ctx.font = "900 20px Inter, Segoe UI, sans-serif";
        ctx.fillText(bannerText, W / 2, H / 2 + 7);
      }
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    }

    function resizeCanvas() {
      var rect = els.canvas.parentElement.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      els.canvas.width = Math.max(240, Math.floor(rect.width * dpr));
      els.canvas.height = Math.max(280, Math.floor(rect.height * dpr));
      ctx.setTransform(els.canvas.width / W, 0, 0, els.canvas.height / H, 0, 0);
    }

    function onKeyDown(ev) {
      if (screenState === "playing") {
        audio.unlock();
        if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") { ev.preventDefault(); keys.left = true; }
        else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") { ev.preventDefault(); keys.right = true; }
        else if (ev.key === " ") { ev.preventDefault(); keys.fire = true; }
        else if (ev.key === "p" || ev.key === "P") pauseGame();
        else if (ev.key === "r" || ev.key === "R") startMode(mode);
      } else if (screenState === "paused" && (ev.key === "p" || ev.key === "P")) {
        resumeGame();
      }
    }

    function onKeyUp(ev) {
      if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") keys.left = false;
      else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") keys.right = false;
      else if (ev.key === " ") keys.fire = false;
    }

    function pointerToX(ev) {
      var rect = els.canvas.getBoundingClientRect();
      return ((ev.clientX - rect.left) / rect.width) * W;
    }

    function onPointerDown(ev) {
      if (screenState !== "playing") return;
      audio.unlock();
      touchMove.active = true;
      touchMove.targetX = pointerToX(ev);
    }

    function onPointerMove(ev) {
      if (touchMove.active) touchMove.targetX = pointerToX(ev);
    }

    function onPointerUp() { touchMove.active = false; }

    function onModalClick(ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      audio.unlock();
      audio.click();
      var m = btn.getAttribute("data-mode");
      var act = btn.getAttribute("data-act");
      if (m) { startMode(m); return; }
      if (act === "howto") showHowToPlay();
      else if (act === "settings") showSettings();
      else if (act === "toggleTouch") { state.settings.touchButtons = !state.settings.touchButtons; saveState(state); updateHud(); showSettings(); }
      else if (act === "back") { if (aliens.length || boss) resumeGame(); else showStartMenu(); }
      else if (act === "menu") showStartMenu();
      else if (act === "resume") resumeGame();
      else if (act === "restart") startMode(mode);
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

    function bindHold(el, keyName) {
      function down(e) { e.preventDefault(); audio.unlock(); keys[keyName] = true; }
      function up() { keys[keyName] = false; }
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointerleave", up);
      return function () {
        el.removeEventListener("pointerdown", down);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointerleave", up);
      };
    }

    var unbindL = bindHold(els.leftBtn, "left");
    var unbindR = bindHold(els.rightBtn, "right");
    var unbindF = bindHold(els.fireBtn, "fire");

    els.canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    els.modal.addEventListener("click", onModalClick);
    els.soundBtn.addEventListener("click", onSoundClick);
    els.pauseBtn.addEventListener("click", function () { if (screenState === "paused") resumeGame(); else pauseGame(); });
    els.settingsBtn.addEventListener("click", showSettings);
    els.restartBtn.addEventListener("click", function () { audio.click(); startMode(mode); });
    els.exitBtn.addEventListener("click", function () { if (typeof opts.onExit === "function") opts.onExit(); });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", onVisibilityChange);

    resizeCanvas();
    showStartMenu();
    rafId = window.requestAnimationFrame(render);

    return {
      start: function () { startMode("campaign"); },
      pause: pauseGame,
      resume: resumeGame,
      restart: function () { startMode(mode); },
      getFps: function () { return measuredFps; },
      destroy: function () {
        destroyed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        unbindL(); unbindR(); unbindF();
        els.canvas.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        els.modal.removeEventListener("click", onModalClick);
        els.soundBtn.removeEventListener("click", onSoundClick);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("resize", resizeCanvas);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  window.createAlienInvasionGame = createAlienInvasionGame;
})();
