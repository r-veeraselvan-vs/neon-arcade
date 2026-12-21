(function () {
  "use strict";

  var BOARD = 600;
  var WALL = 28;
  var POCKET_R = 24;
  var COIN_R = 12.5;
  var STRIKER_R = 16.5;
  var SUBSTEPS = 6;
  var STORAGE_KEY = "neonCarrom_state";
  var MAX_PARTICLES = 150;

  var POCKETS = [
    { x: 48, y: 48 },
    { x: 552, y: 48 },
    { x: 48, y: 552 },
    { x: 552, y: 552 }
  ];

  var BASELINE_MIN_X = 124;
  var BASELINE_MAX_X = 476;
  var P1_BASE_Y = 486;
  var P2_BASE_Y = 114;

  function defaultState() {
    return {
      wins: { easy: 0, medium: 0, hard: 0 },
      losses: { easy: 0, medium: 0, hard: 0 },
      bestPractice: 0,
      soundEnabled: true,
      lastMode: "ai",
      lastDifficulty: "medium"
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaultState();
      var s = defaultState();
      if (parsed.wins && typeof parsed.wins === "object") {
        ["easy", "medium", "hard"].forEach(function (d) {
          if (Number.isFinite(parsed.wins[d]) && parsed.wins[d] >= 0) s.wins[d] = Math.floor(parsed.wins[d]);
        });
      }
      if (parsed.losses && typeof parsed.losses === "object") {
        ["easy", "medium", "hard"].forEach(function (d) {
          if (Number.isFinite(parsed.losses[d]) && parsed.losses[d] >= 0) s.losses[d] = Math.floor(parsed.losses[d]);
        });
      }
      s.bestPractice = Number.isFinite(parsed.bestPractice) && parsed.bestPractice >= 0 ? Math.floor(parsed.bestPractice) : 0;
      s.soundEnabled = typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true;
      if (["ai", "pvp", "practice", "freestyle"].indexOf(parsed.lastMode) !== -1) s.lastMode = parsed.lastMode;
      if (["easy", "medium", "hard"].indexOf(parsed.lastDifficulty) !== -1) s.lastDifficulty = parsed.lastDifficulty;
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
      g.gain.setValueAtTime(Math.max(0.01, Math.min(0.4, vol || 0.18)), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch (e) {}
  };

  AudioEngine.prototype.click = function () { this.tone(540, 680, 0.06, "triangle", 0.12); };
  AudioEngine.prototype.strikerHit = function () { this.tone(240, 120, 0.1, "triangle", 0.22); };
  AudioEngine.prototype.coinClick = function (strength) {
    var v = Math.min(0.24, Math.max(0.03, strength * 0.00035));
    this.tone(680, 420, 0.05, "sine", v);
  };
  AudioEngine.prototype.wallBounce = function (strength) {
    var v = Math.min(0.18, Math.max(0.02, strength * 0.00025));
    this.tone(220, 140, 0.06, "triangle", v);
  };
  AudioEngine.prototype.pocket = function () { this.tone(420, 840, 0.16, "triangle", 0.22); };
  AudioEngine.prototype.queen = function () { this.tone(520, 1180, 0.24, "sine", 0.24); };
  AudioEngine.prototype.foul = function () { this.tone(220, 110, 0.26, "sawtooth", 0.18); };
  AudioEngine.prototype.turn = function () { this.tone(440, 560, 0.1, "sine", 0.1); };
  AudioEngine.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 1.03, 0.16, "triangle", 0.2); }, i * 95);
    });
  };
  AudioEngine.prototype.lose = function () {
    var self = this;
    [340, 260, 190].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 0.85, 0.2, "sawtooth", 0.16); }, i * 120);
    });
  };

  function createNeonCarromGame(container, options) {
    var opts = options || {};
    var state = loadState();
    var mode = state.lastMode || "ai";
    var difficulty = state.lastDifficulty || "medium";

    var screenState = "start"; // start | howto | playing | paused | gameover
    var phase = "aim"; // aim | moving | aiWait
    var currentPlayer = 1; // 1 = Light (Cyan), 2 = Dark (Magenta/AI)
    var scores = { 1: 0, 2: 0 };
    var queenPending = 0; // 0 | 1 | 2
    var queenOwner = 0;
    var practiceTimer = 120;

    var coins = [];
    var striker = { x: 300, y: P1_BASE_Y, vx: 0, vy: 0, r: STRIKER_R, mass: 2.2, type: "striker", pocketed: false };
    var strikerTrail = [];
    var particles = [];
    var shotPocketed = { light: 0, dark: 0, queen: false, striker: false };

    var dragMode = null; // null | "slide" | "aim"
    var aimVec = { dx: 0, dy: -1, power: 0 };
    var keyAimAngle = -Math.PI / 2;
    var keyCharging = false;
    var keyChargeVal = 0.4;

    var timers = [];
    var rafId = null;
    var lastFrame = performance.now();
    var fpsSamples = [];
    var measuredFps = 60;
    var destroyed = false;

    var audio = new AudioEngine(function () { return state; }, function () { return screenState === "paused"; });

    container.innerHTML = [
      '<div class="nc-shell">',
      '  <div class="nc-hud">',
      '    <div class="nc-hud-top">',
      '      <div class="nc-title-group">',
      '        <span class="nc-badge" id="nc-mode-badge">VS AI • MEDIUM</span>',
      '        <span class="nc-game-name">NEON CARROM</span>',
      '      </div>',
      '      <div class="nc-hud-actions">',
      '        <button type="button" class="nc-icon-btn" id="nc-restart-btn" aria-label="Restart match">↻ Restart</button>',
      '        <button type="button" class="nc-icon-btn" id="nc-exit-btn" aria-label="Exit to arcade">Exit</button>',
      '      </div>',
      '    </div>',
      '    <div class="nc-stats">',
      '      <div class="nc-stat"><span class="nc-stat-label" id="nc-p1-label">P1 Light</span><span class="nc-stat-val" id="nc-p1-score">0</span></div>',
      '      <div class="nc-stat"><span class="nc-stat-label" id="nc-p2-label">AI Dark</span><span class="nc-stat-val" id="nc-p2-score">0</span></div>',
      '      <div class="nc-stat"><span class="nc-stat-label">Light Left</span><span class="nc-stat-val" id="nc-light-left">9</span></div>',
      '      <div class="nc-stat"><span class="nc-stat-label" id="nc-right-label">Dark Left</span><span class="nc-stat-val" id="nc-right-val">9</span></div>',
      '    </div>',
      '  </div>',
      '  <div class="nc-turn-banner" id="nc-turn-banner">Player 1 Turn — Slide &amp; Drag Striker to Shoot</div>',
      '  <div class="nc-board-stage">',
      '    <canvas class="nc-canvas" id="nc-canvas" aria-label="Neon Carrom Board"></canvas>',
      '    <div class="nc-overlay" id="nc-overlay">',
      '      <div class="nc-modal" id="nc-modal"></div>',
      '    </div>',
      '  </div>',
      '  <div class="nc-slider-row">',
      '    <label for="nc-striker-slider" class="nc-slider-label">Striker</label>',
      '    <input type="range" id="nc-striker-slider" class="nc-slider" min="124" max="476" value="300" aria-label="Position striker on baseline">',
      '  </div>',
      '  <div class="nc-bottom-bar">',
      '    <div class="nc-power-box">',
      '      <div class="nc-power-meta"><span>Power</span><span id="nc-power-pct">0%</span></div>',
      '      <div class="nc-power-track"><div class="nc-power-fill" id="nc-power-fill"></div></div>',
      '    </div>',
      '    <button type="button" class="nc-ctrl-btn" id="nc-sound-btn">🔊 Sound</button>',
      '    <button type="button" class="nc-ctrl-btn" id="nc-pause-btn">⏸ Pause</button>',
      '  </div>',
      '</div>'
    ].join("\n");

    var els = {
      modeBadge: container.querySelector("#nc-mode-badge"),
      restartBtn: container.querySelector("#nc-restart-btn"),
      exitBtn: container.querySelector("#nc-exit-btn"),
      p1Label: container.querySelector("#nc-p1-label"),
      p1Score: container.querySelector("#nc-p1-score"),
      p2Label: container.querySelector("#nc-p2-label"),
      p2Score: container.querySelector("#nc-p2-score"),
      lightLeft: container.querySelector("#nc-light-left"),
      rightLabel: container.querySelector("#nc-right-label"),
      rightVal: container.querySelector("#nc-right-val"),
      turnBanner: container.querySelector("#nc-turn-banner"),
      canvas: container.querySelector("#nc-canvas"),
      overlay: container.querySelector("#nc-overlay"),
      modal: container.querySelector("#nc-modal"),
      slider: container.querySelector("#nc-striker-slider"),
      powerPct: container.querySelector("#nc-power-pct"),
      powerFill: container.querySelector("#nc-power-fill"),
      soundBtn: container.querySelector("#nc-sound-btn"),
      pauseBtn: container.querySelector("#nc-pause-btn")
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

    function countCoins(type) {
      var n = 0;
      for (var i = 0; i < coins.length; i++) {
        if (!coins[i].pocketed && coins[i].type === type) n++;
      }
      return n;
    }

    function setBanner(text, variant) {
      els.turnBanner.textContent = text;
      els.turnBanner.className = "nc-turn-banner" + (variant ? " nc-turn-banner--" + variant : "");
    }

    function updatePowerUi(pct) {
      var p = Math.max(0, Math.min(100, Math.round(pct * 100)));
      els.powerPct.textContent = p + "%";
      els.powerFill.style.width = p + "%";
    }

    function updateSoundBtn() {
      els.soundBtn.textContent = state.soundEnabled ? "🔊 Sound" : "🔇 Muted";
      els.soundBtn.setAttribute("aria-pressed", state.soundEnabled ? "true" : "false");
    }

    function updateHud() {
      if (mode === "ai") {
        els.modeBadge.textContent = "VS AI • " + difficulty.toUpperCase();
        els.p1Label.textContent = "You (Light)";
        els.p2Label.textContent = "AI (Dark)";
        els.rightLabel.textContent = "Dark Left";
        els.rightVal.textContent = String(countCoins("dark"));
      } else if (mode === "pvp") {
        els.modeBadge.textContent = "2 PLAYER";
        els.p1Label.textContent = "P1 Light";
        els.p2Label.textContent = "P2 Dark";
        els.rightLabel.textContent = "Dark Left";
        els.rightVal.textContent = String(countCoins("dark"));
      } else if (mode === "practice") {
        els.modeBadge.textContent = "PRACTICE 120s";
        els.p1Label.textContent = "Score";
        els.p2Label.textContent = "Best";
        els.rightLabel.textContent = "Time";
        els.rightVal.textContent = Math.ceil(practiceTimer) + "s";
      } else {
        els.modeBadge.textContent = "FREESTYLE";
        els.p1Label.textContent = "Score";
        els.p2Label.textContent = "Queen";
        els.rightLabel.textContent = "Dark Left";
        els.rightVal.textContent = String(countCoins("dark"));
      }

      els.p1Score.textContent = String(scores[1]);
      els.p2Score.textContent = mode === "practice" ? String(state.bestPractice) : mode === "freestyle" ? (queenOwner ? "✓" : "On Board") : String(scores[2]);
      els.lightLeft.textContent = String(countCoins("light"));
      els.slider.disabled = !(screenState === "playing" && phase === "aim" && !(mode === "ai" && currentPlayer === 2));
      updateSoundBtn();
    }

    function setupRack() {
      coins = [];
      coins.push({ x: 300, y: 300, vx: 0, vy: 0, r: COIN_R, mass: 1, type: "queen", pocketed: false });

      var ring1 = 26.5;
      for (var i = 0; i < 6; i++) {
        var a1 = (i * Math.PI) / 3 - Math.PI / 2;
        coins.push({
          x: 300 + Math.cos(a1) * ring1,
          y: 300 + Math.sin(a1) * ring1,
          vx: 0, vy: 0, r: COIN_R, mass: 1,
          type: i % 2 === 0 ? "light" : "dark",
          pocketed: false
        });
      }

      var ring2 = 52.5;
      for (var j = 0; j < 12; j++) {
        var a2 = (j * Math.PI) / 6 - Math.PI / 2;
        coins.push({
          x: 300 + Math.cos(a2) * ring2,
          y: 300 + Math.sin(a2) * ring2,
          vx: 0, vy: 0, r: COIN_R, mass: 1,
          type: j % 2 === 0 ? "light" : "dark",
          pocketed: false
        });
      }
    }

    function isStrikerSpotFree(x, y) {
      for (var i = 0; i < coins.length; i++) {
        var c = coins[i];
        if (c.pocketed) continue;
        if (Math.hypot(c.x - x, c.y - y) < c.r + STRIKER_R + 2) return false;
      }
      return true;
    }

    function findFreeBaselineX(y) {
      if (isStrikerSpotFree(300, y)) return 300;
      for (var offset = 18; offset <= 176; offset += 18) {
        if (300 + offset <= BASELINE_MAX_X && isStrikerSpotFree(300 + offset, y)) return 300 + offset;
        if (300 - offset >= BASELINE_MIN_X && isStrikerSpotFree(300 - offset, y)) return 300 - offset;
      }
      return 300;
    }

    function resetStrikerForTurn() {
      var by = (mode === "pvp" || mode === "ai") && currentPlayer === 2 ? P2_BASE_Y : P1_BASE_Y;
      striker.x = findFreeBaselineX(by);
      striker.y = by;
      striker.vx = 0;
      striker.vy = 0;
      striker.pocketed = false;
      strikerTrail = [];
      els.slider.value = String(Math.round(striker.x));
      keyAimAngle = currentPlayer === 2 && (mode === "pvp" || mode === "ai") ? Math.PI / 2 : -Math.PI / 2;
      aimVec = { dx: Math.cos(keyAimAngle), dy: Math.sin(keyAimAngle), power: 0 };
      updatePowerUi(0);
    }

    function spawnBurst(x, y, color, count) {
      for (var i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        var a = Math.random() * Math.PI * 2;
        var spd = 45 + Math.random() * 140;
        particles.push({
          x: x, y: y,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          size: 2.5 + Math.random() * 3.5,
          color: color
        });
      }
    }

    function returnCoinToCenter(type) {
      for (var i = 0; i < coins.length; i++) {
        var c = coins[i];
        if (c.pocketed && c.type === type) {
          c.pocketed = false;
          c.vx = 0;
          c.vy = 0;
          var rx = 300;
          var ry = 300;
          for (var ring = 0; ring <= 80; ring += 16) {
            var placed = false;
            for (var a = 0; a < Math.PI * 2; a += Math.PI / 4) {
              var tx = 300 + Math.cos(a) * ring;
              var ty = 300 + Math.sin(a) * ring;
              var ok = true;
              for (var j = 0; j < coins.length; j++) {
                if (j !== i && !coins[j].pocketed && Math.hypot(coins[j].x - tx, coins[j].y - ty) < COIN_R * 2 + 2) {
                  ok = false; break;
                }
              }
              if (ok) { rx = tx; ry = ty; placed = true; break; }
            }
            if (placed) break;
          }
          c.x = rx;
          c.y = ry;
          return true;
        }
      }
      return false;
    }

    function fireShot(dx, dy, powerFrac) {
      if (phase !== "aim" || screenState !== "playing") return;
      if (!isStrikerSpotFree(striker.x, striker.y)) {
        striker.x = findFreeBaselineX(striker.y);
      }
      var len = Math.hypot(dx, dy) || 1;
      var speed = 320 + Math.max(0.15, Math.min(1, powerFrac)) * 960;
      striker.vx = (dx / len) * speed;
      striker.vy = (dy / len) * speed;
      shotPocketed = { light: 0, dark: 0, queen: false, striker: false };
      phase = "moving";
      dragMode = null;
      updatePowerUi(0);
      audio.strikerHit();
      updateHud();
    }

    function stepPhysics(dt) {
      var bodies = [striker];
      for (var i = 0; i < coins.length; i++) {
        if (!coins[i].pocketed) bodies.push(coins[i]);
      }

      var subDt = dt / SUBSTEPS;
      var damp = Math.pow(0.28, subDt);

      for (var s = 0; s < SUBSTEPS; s++) {
        for (var a = 0; a < bodies.length; a++) {
          var b = bodies[a];
          if (b.pocketed) continue;
          b.x += b.vx * subDt;
          b.y += b.vy * subDt;

          // Wall collisions
          if (b.x - b.r < WALL) {
            b.x = WALL + b.r;
            b.vx = Math.abs(b.vx) * 0.82;
            if (s === 0) audio.wallBounce(Math.abs(b.vx));
          } else if (b.x + b.r > BOARD - WALL) {
            b.x = BOARD - WALL - b.r;
            b.vx = -Math.abs(b.vx) * 0.82;
            if (s === 0) audio.wallBounce(Math.abs(b.vx));
          }
          if (b.y - b.r < WALL) {
            b.y = WALL + b.r;
            b.vy = Math.abs(b.vy) * 0.82;
            if (s === 0) audio.wallBounce(Math.abs(b.vy));
          } else if (b.y + b.r > BOARD - WALL) {
            b.y = BOARD - WALL - b.r;
            b.vy = -Math.abs(b.vy) * 0.82;
            if (s === 0) audio.wallBounce(Math.abs(b.vy));
          }

          // Pocket check
          for (var p = 0; p < POCKETS.length; p++) {
            var pk = POCKETS[p];
            if (Math.hypot(b.x - pk.x, b.y - pk.y) < POCKET_R - 2) {
              b.pocketed = true;
              b.vx = 0;
              b.vy = 0;
              if (b.type === "striker") {
                shotPocketed.striker = true;
                audio.foul();
                spawnBurst(pk.x, pk.y, "#ef4444", 14);
              } else if (b.type === "queen") {
                shotPocketed.queen = true;
                audio.queen();
                spawnBurst(pk.x, pk.y, "#ef4444", 18);
              } else {
                shotPocketed[b.type]++;
                audio.pocket();
                spawnBurst(pk.x, pk.y, b.type === "light" ? "#00f3ff" : "#ff2a85", 14);
              }
              break;
            }
          }
        }

        // Circle-circle collisions
        for (var i1 = 0; i1 < bodies.length; i1++) {
          var b1 = bodies[i1];
          if (b1.pocketed) continue;
          for (var i2 = i1 + 1; i2 < bodies.length; i2++) {
            var b2 = bodies[i2];
            if (b2.pocketed) continue;
            var dx = b2.x - b1.x;
            var dy = b2.y - b1.y;
            var dist = Math.hypot(dx, dy);
            var minDist = b1.r + b2.r;
            if (dist > 0 && dist < minDist) {
              var nx = dx / dist;
              var ny = dy / dist;
              var overlap = minDist - dist;
              var totalInvMass = 1 / b1.mass + 1 / b2.mass;
              b1.x -= nx * overlap * ((1 / b1.mass) / totalInvMass);
              b1.y -= ny * overlap * ((1 / b1.mass) / totalInvMass);
              b2.x += nx * overlap * ((1 / b2.mass) / totalInvMass);
              b2.y += ny * overlap * ((1 / b2.mass) / totalInvMass);

              var rvx = b2.vx - b1.vx;
              var rvy = b2.vy - b1.vy;
              var velAlongNormal = rvx * nx + rvy * ny;
              if (velAlongNormal < 0) {
                var e = 0.88;
                var j = (-(1 + e) * velAlongNormal) / totalInvMass;
                b1.vx -= (j / b1.mass) * nx;
                b1.vy -= (j / b1.mass) * ny;
                b2.vx += (j / b2.mass) * nx;
                b2.vy += (j / b2.mass) * ny;
                if (s === 0) {
                  var impact = Math.abs(velAlongNormal);
                  if (impact > 40) {
                    audio.coinClick(impact);
                    spawnBurst((b1.x + b2.x) / 2, (b1.y + b2.y) / 2, "#facc15", 4);
                  }
                }
              }
            }
          }
        }

        // Damping
        for (var d = 0; d < bodies.length; d++) {
          var bd = bodies[d];
          if (bd.pocketed) continue;
          bd.vx *= damp;
          bd.vy *= damp;
          if (Math.hypot(bd.vx, bd.vy) < 8) {
            bd.vx = 0;
            bd.vy = 0;
          }
        }
      }

      if (!striker.pocketed && Math.hypot(striker.vx, striker.vy) > 35) {
        strikerTrail.push({ x: striker.x, y: striker.y, life: 0.22 });
        if (strikerTrail.length > 18) strikerTrail.shift();
      }

      var anyMoving = false;
      for (var m = 0; m < bodies.length; m++) {
        if (!bodies[m].pocketed && (bodies[m].vx !== 0 || bodies[m].vy !== 0)) {
          anyMoving = true;
          break;
        }
      }
      if (!anyMoving) {
        resolveTurnEnd();
      }
    }

    function resolveTurnEnd() {
      if (mode === "practice" || mode === "freestyle") {
        var pts = shotPocketed.light + shotPocketed.dark + (shotPocketed.queen ? 3 : 0);
        if (shotPocketed.queen) queenOwner = 1;
        if (shotPocketed.striker) {
          scores[1] = Math.max(0, scores[1] - 1);
          setBanner("Striker Foul! -1 Point", "foul");
        } else if (pts > 0) {
          scores[1] += pts;
          if (mode === "practice" && scores[1] > state.bestPractice) {
            state.bestPractice = scores[1];
            saveState(state);
          }
          setBanner("Nice Shot! +" + pts + " Points", "");
        } else {
          setBanner("Your Turn — Aim & Shoot", "");
        }
        if (typeof opts.onScoreChange === "function") opts.onScoreChange(scores[1]);
        if (countCoins("light") + countCoins("dark") + countCoins("queen") === 0) {
          endMatch(1, "Board Cleared!");
          return;
        }
        phase = "aim";
        resetStrikerForTurn();
        updateHud();
        return;
      }

      var ownType = currentPlayer === 1 ? "light" : "dark";
      var keepTurn = false;
      var bannerMsg = "";
      var bannerVariant = "";

      if (shotPocketed.striker) {
        if (scores[currentPlayer] > 0) {
          scores[currentPlayer]--;
          returnCoinToCenter(ownType);
        }
        if (queenPending === currentPlayer) {
          returnCoinToCenter("queen");
          queenPending = 0;
        }
        bannerMsg = (currentPlayer === 1 ? "P1" : mode === "ai" ? "AI" : "P2") + " Striker Foul! Coin Returned";
        bannerVariant = "foul";
        keepTurn = false;
      } else {
        scores[1] += shotPocketed.light;
        scores[2] += shotPocketed.dark;

        if (shotPocketed.queen) {
          if (shotPocketed[ownType] > 0) {
            queenOwner = currentPlayer;
            scores[currentPlayer] += 3;
            queenPending = 0;
            bannerMsg = "Queen Covered! +3 Points";
            keepTurn = true;
          } else {
            queenPending = currentPlayer;
            bannerMsg = "Queen Pocketed — Cover It on Next Shot!";
            keepTurn = true;
          }
        } else if (queenPending === currentPlayer) {
          if (shotPocketed[ownType] > 0) {
            queenOwner = currentPlayer;
            scores[currentPlayer] += 3;
            queenPending = 0;
            bannerMsg = "Queen Covered! +3 Points";
            keepTurn = true;
          } else {
            returnCoinToCenter("queen");
            queenPending = 0;
            bannerMsg = "Queen Not Covered — Returned to Center!";
            bannerVariant = "foul";
            keepTurn = false;
          }
        } else if (shotPocketed[ownType] > 0) {
          keepTurn = true;
          bannerMsg = "Nice Shot! Keep Your Turn";
        }
      }

      if (typeof opts.onScoreChange === "function") opts.onScoreChange(scores[1]);

      if (countCoins("light") === 0) {
        endMatch(1, "Light Coins Cleared!");
        return;
      }
      if (countCoins("dark") === 0) {
        endMatch(2, "Dark Coins Cleared!");
        return;
      }

      if (!keepTurn) {
        currentPlayer = currentPlayer === 1 ? 2 : 1;
        audio.turn();
      }

      if (!bannerMsg) {
        bannerMsg = currentPlayer === 1
          ? "Player 1 Turn (Light)"
          : mode === "ai"
            ? "AI Thinking..."
            : "Player 2 Turn (Dark)";
      }
      setBanner(bannerMsg, bannerVariant || (currentPlayer === 2 ? "p2" : ""));

      resetStrikerForTurn();
      updateHud();

      if (mode === "ai" && currentPlayer === 2) {
        phase = "aiWait";
        schedule(runAiTurn, 750);
      } else {
        phase = "aim";
      }
    }

    function runAiTurn() {
      if (screenState !== "playing" || phase !== "aiWait" || currentPlayer !== 2) return;
      var targets = [];
      for (var i = 0; i < coins.length; i++) {
        var c = coins[i];
        if (!c.pocketed && (c.type === "dark" || (c.type === "queen" && (queenPending === 2 || countCoins("dark") <= 4)))) {
          targets.push(c);
        }
      }
      if (targets.length === 0) {
        phase = "aim";
        return;
      }

      var bestShot = null;
      var bestScore = -1e9;
      for (var bx = 140; bx <= 460; bx += 40) {
        if (!isStrikerSpotFree(bx, P2_BASE_Y)) continue;
        for (var t = 0; t < targets.length; t++) {
          var tg = targets[t];
          for (var p = 0; p < POCKETS.length; p++) {
            var pk = POCKETS[p];
            var toPktX = pk.x - tg.x;
            var toPktY = pk.y - tg.y;
            var distPkt = Math.hypot(toPktX, toPktY) || 1;
            var ghostX = tg.x - (toPktX / distPkt) * (COIN_R + STRIKER_R);
            var ghostY = tg.y - (toPktY / distPkt) * (COIN_R + STRIKER_R);
            var sdx = ghostX - bx;
            var sdy = ghostY - P2_BASE_Y;
            var sDist = Math.hypot(sdx, sdy) || 1;

            // Angle alignment between striker->ghost and coin->pocket
            var dot = (sdx / sDist) * (toPktX / distPkt) + (sdy / sDist) * (toPktY / distPkt);
            if (dot < 0.25) continue;

            var scoreEst = dot * 120 - distPkt * 0.12 - sDist * 0.08 + (tg.type === "queen" ? 25 : 0);
            if (scoreEst > bestScore) {
              bestScore = scoreEst;
              bestShot = { bx: bx, dx: sdx, dy: sdy, power: Math.min(0.92, Math.max(0.45, (sDist + distPkt) / 620)) };
            }
          }
        }
      }

      if (!bestShot) {
        var fallback = targets[0];
        bestShot = { bx: findFreeBaselineX(P2_BASE_Y), dx: fallback.x - 300, dy: fallback.y - P2_BASE_Y, power: 0.72 };
      }

      var noise = difficulty === "easy" ? 0.16 : difficulty === "medium" ? 0.06 : 0.015;
      var ang = Math.atan2(bestShot.dy, bestShot.dx) + (Math.random() - 0.5) * noise * 2;
      striker.x = bestShot.bx;
      striker.y = P2_BASE_Y;
      els.slider.value = String(Math.round(striker.x));
      phase = "aim";
      fireShot(Math.cos(ang), Math.sin(ang), bestShot.power);
    }

    function endMatch(winner, reason) {
      screenState = "gameover";
      phase = "aim";
      if (mode === "ai") {
        if (winner === 1) { state.wins[difficulty]++; audio.win(); }
        else { state.losses[difficulty]++; audio.lose(); }
        saveState(state);
      } else {
        audio.win();
      }

      var heading = mode === "practice" ? "Practice Complete!" :
                    mode === "freestyle" ? "Board Cleared!" :
                    winner === 1 ? "Player 1 Wins!" :
                    mode === "ai" ? "AI Wins!" : "Player 2 Wins!";

      showModal(
        "<h2>" + heading + "</h2>" +
        "<p>" + reason + "<br>Score: <strong>" + scores[1] + "</strong>" +
        (mode === "ai" || mode === "pvp" ? " vs <strong>" + scores[2] + "</strong>" : "") + "</p>" +
        '<div class="nc-btn-stack">' +
        '<button type="button" class="nc-btn-primary" data-act="restart">Play Again</button>' +
        '<button type="button" class="nc-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );

      if (typeof opts.onGameOver === "function") {
        opts.onGameOver({ winner: winner, mode: mode, difficulty: difficulty, scoreP1: scores[1], scoreP2: scores[2] });
      }
    }

    function startMatch(selectedMode) {
      clearTimers();
      mode = selectedMode || mode;
      state.lastMode = mode;
      state.lastDifficulty = difficulty;
      saveState(state);

      scores = { 1: 0, 2: 0 };
      currentPlayer = 1;
      queenPending = 0;
      queenOwner = 0;
      practiceTimer = 120;
      particles = [];
      setupRack();
      resetStrikerForTurn();
      screenState = "playing";
      phase = "aim";
      hideModal();
      setBanner(mode === "practice" ? "Practice Mode — Score Fast!" : mode === "freestyle" ? "Freestyle — Pocket Any Coin!" : "Player 1 Turn (Light)", "");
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
        "<h2>NEON CARROM</h2>" +
        "<p>Flick your striker, pocket your neon coins, cover the red Queen (+3), and win!</p>" +
        '<div class="nc-diff-row">' +
        '<button type="button" class="nc-diff-btn ' + (difficulty === "easy" ? "is-active" : "") + '" data-diff="easy">Easy</button>' +
        '<button type="button" class="nc-diff-btn ' + (difficulty === "medium" ? "is-active" : "") + '" data-diff="medium">Medium</button>' +
        '<button type="button" class="nc-diff-btn ' + (difficulty === "hard" ? "is-active" : "") + '" data-diff="hard">Hard</button>' +
        "</div>" +
        '<div class="nc-btn-stack">' +
        '<button type="button" class="nc-btn-primary" data-mode="ai">Play Vs Computer (' + difficulty.toUpperCase() + ")</button>" +
        '<button type="button" class="nc-btn-secondary" data-mode="pvp">Local 2-Player</button>' +
        '<button type="button" class="nc-btn-secondary" data-mode="practice">Practice (120s Timed)</button>' +
        '<button type="button" class="nc-btn-secondary" data-mode="freestyle">Freestyle (All Coins)</button>' +
        '<button type="button" class="nc-btn-secondary" data-act="howto">How to Play</button>' +
        "</div>"
      );
    }

    function showHowToPlay() {
      screenState = "howto";
      showModal(
        "<h2>How to Play</h2>" +
        "<p><strong>Place Striker:</strong> Slide along your baseline or use the Striker slider.<br>" +
        "<strong>Aim &amp; Shoot:</strong> Drag back from the striker and release.<br>" +
        "<strong>Rules:</strong> Pocket your color (1 pt). Queen = 3 pts if covered on same/next shot. Striker foul returns 1 coin.<br>" +
        "<strong>Keys:</strong> Left/Right = Slide, Up/Down = Aim, Space = Shoot, P = Pause, R = Restart.</p>" +
        '<button type="button" class="nc-btn-primary" data-act="menu">Back</button>'
      );
    }

    function pauseGame() {
      if (screenState !== "playing") return;
      screenState = "paused";
      showModal(
        "<h2>Paused</h2>" +
        "<p>Match paused.</p>" +
        '<div class="nc-btn-stack">' +
        '<button type="button" class="nc-btn-primary" data-act="resume">Resume</button>' +
        '<button type="button" class="nc-btn-secondary" data-act="restart">Restart</button>' +
        '<button type="button" class="nc-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
    }

    function resumeGame() {
      if (screenState !== "paused") return;
      screenState = "playing";
      hideModal();
      updateHud();
    }

    function drawAimPrediction(sx, sy, dx, dy) {
      var len = Math.hypot(dx, dy) || 1;
      var vx = dx / len;
      var vy = dy / len;
      var tx = Infinity;
      var ty = Infinity;
      if (vx > 0.001) tx = (BOARD - WALL - STRIKER_R - sx) / vx;
      else if (vx < -0.001) tx = (WALL + STRIKER_R - sx) / vx;
      if (vy > 0.001) ty = (BOARD - WALL - STRIKER_R - sy) / vy;
      else if (vy < -0.001) ty = (WALL + STRIKER_R - sy) / vy;

      var tHit = Math.min(tx, ty);
      var hx = sx + vx * tHit;
      var hy = sy + vy * tHit;

      ctx.save();
      ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      // First wall bounce reflection
      var rvx = tx < ty ? -vx : vx;
      var rvy = ty <= tx ? -vy : vy;
      ctx.strokeStyle = "rgba(0, 243, 255, 0.55)";
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + rvx * 110, hy + rvy * 110);
      ctx.stroke();
      ctx.restore();
    }

    function resizeCanvas() {
      var rect = els.canvas.parentElement.getBoundingClientRect();
      var size = Math.max(240, Math.floor(rect.width));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      els.canvas.width = size * dpr;
      els.canvas.height = size * dpr;
      ctx.setTransform((size * dpr) / BOARD, 0, 0, (size * dpr) / BOARD, 0, 0);
    }

    function render(now) {
      if (destroyed) return;
      var rawDt = Math.max(0.001, (now - lastFrame) / 1000);
      var dt = Math.min(0.033, rawDt);
      lastFrame = now;

      fpsSamples.push(1 / rawDt);
      if (fpsSamples.length > 30) fpsSamples.shift();
      var sum = 0;
      for (var fs = 0; fs < fpsSamples.length; fs++) sum += fpsSamples[fs];
      measuredFps = Math.round(sum / fpsSamples.length);

      if (screenState === "playing") {
        if (mode === "practice") {
          var prevS = Math.ceil(practiceTimer);
          practiceTimer = Math.max(0, practiceTimer - dt);
          if (Math.ceil(practiceTimer) !== prevS) updateHud();
          if (practiceTimer <= 0) {
            endMatch(1, "120s Practice Complete!");
          }
        }
        if (phase === "moving") {
          stepPhysics(dt);
        } else if (keyCharging && phase === "aim") {
          keyChargeVal = Math.min(1, keyChargeVal + dt * 0.9);
          updatePowerUi(keyChargeVal);
        }
      }

      // Draw Board
      ctx.clearRect(0, 0, BOARD, BOARD);
      ctx.fillStyle = "#080d24";
      ctx.fillRect(0, 0, BOARD, BOARD);

      // Outer Frame
      ctx.strokeStyle = "#00f3ff";
      ctx.lineWidth = 4;
      ctx.strokeRect(WALL - 6, WALL - 6, BOARD - (WALL - 6) * 2, BOARD - (WALL - 6) * 2);
      ctx.strokeStyle = "rgba(176, 38, 255, 0.5)";
      ctx.lineWidth = 2;
      ctx.strokeRect(WALL, WALL, BOARD - WALL * 2, BOARD - WALL * 2);

      // Center circles
      ctx.strokeStyle = "rgba(0, 243, 255, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(300, 300, 68, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255, 42, 133, 0.45)";
      ctx.beginPath(); ctx.arc(300, 300, 16, 0, Math.PI * 2); ctx.stroke();

      // Baselines
      [P1_BASE_Y, P2_BASE_Y].forEach(function (by) {
        ctx.strokeStyle = "rgba(0, 243, 255, 0.38)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(BASELINE_MIN_X, by - 11); ctx.lineTo(BASELINE_MAX_X, by - 11);
        ctx.moveTo(BASELINE_MIN_X, by + 11); ctx.lineTo(BASELINE_MAX_X, by + 11);
        ctx.stroke();
        [BASELINE_MIN_X, BASELINE_MAX_X].forEach(function (bx) {
          ctx.fillStyle = "rgba(255, 42, 133, 0.55)";
          ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); ctx.fill();
        });
      });

      // Pockets
      for (var p = 0; p < POCKETS.length; p++) {
        var pk = POCKETS[p];
        ctx.fillStyle = "#02040a";
        ctx.strokeStyle = "#00f3ff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pk.x, pk.y, POCKET_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Striker trail
      for (var t = strikerTrail.length - 1; t >= 0; t--) {
        var tr = strikerTrail[t];
        tr.life -= dt;
        if (tr.life <= 0) { strikerTrail.splice(t, 1); continue; }
        ctx.fillStyle = "rgba(250, 204, 21, " + (tr.life * 1.8) + ")";
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, STRIKER_R * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Coins
      for (var c = 0; c < coins.length; c++) {
        var cn = coins[c];
        if (cn.pocketed) continue;
        ctx.save();
        var col = cn.type === "light" ? "#00f3ff" : cn.type === "dark" ? "#ff2a85" : "#ef4444";
        var inner = cn.type === "light" ? "#e0f2fe" : cn.type === "dark" ? "#831843" : "#991b1b";
        ctx.shadowColor = col;
        ctx.shadowBlur = cn.type === "queen" ? 14 : 8;
        ctx.fillStyle = inner;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cn.x, cn.y, cn.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cn.x, cn.y, cn.r * 0.45, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255,255,255,0.65)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // Striker
      if (!striker.pocketed) {
        if (phase === "aim" && screenState === "playing" && (dragMode === "aim" || keyCharging || aimVec.power > 0)) {
          drawAimPrediction(striker.x, striker.y, aimVec.dx, aimVec.dy);
        }
        ctx.save();
        ctx.shadowColor = "#facc15";
        ctx.shadowBlur = 14;
        ctx.fillStyle = "#854d0e";
        ctx.strokeStyle = isStrikerSpotFree(striker.x, striker.y) || phase === "moving" ? "#facc15" : "#ef4444";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(striker.x, striker.y, striker.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(striker.x, striker.y, striker.r * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Particles
      for (var pt = particles.length - 1; pt >= 0; pt--) {
        var par = particles[pt];
        par.life -= dt;
        if (par.life <= 0) { particles.splice(pt, 1); continue; }
        par.x += par.vx * dt;
        par.y += par.vy * dt;
        ctx.globalAlpha = Math.max(0, par.life / par.maxLife);
        ctx.fillStyle = par.color;
        ctx.fillRect(par.x - par.size / 2, par.y - par.size / 2, par.size, par.size);
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(render);
    }

    function toBoardCoords(ev) {
      var rect = els.canvas.getBoundingClientRect();
      return {
        x: ((ev.clientX - rect.left) / rect.width) * BOARD,
        y: ((ev.clientY - rect.top) / rect.height) * BOARD
      };
    }

    function onPointerDown(ev) {
      if (screenState !== "playing" || phase !== "aim" || (mode === "ai" && currentPlayer === 2)) return;
      audio.unlock();
      var pt = toBoardCoords(ev);
      var distToStriker = Math.hypot(pt.x - striker.x, pt.y - striker.y);
      if (distToStriker <= striker.r * 2.4) {
        dragMode = "aim";
        aimVec = { dx: 0, dy: currentPlayer === 2 ? 1 : -1, power: 0 };
      } else if (Math.abs(pt.y - striker.y) < 34 && pt.x >= BASELINE_MIN_X && pt.x <= BASELINE_MAX_X) {
        dragMode = "slide";
        striker.x = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, pt.x));
        els.slider.value = String(Math.round(striker.x));
      }
    }

    function onPointerMove(ev) {
      if (!dragMode || screenState !== "playing" || phase !== "aim") return;
      var pt = toBoardCoords(ev);
      if (dragMode === "slide") {
        striker.x = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, pt.x));
        els.slider.value = String(Math.round(striker.x));
      } else if (dragMode === "aim") {
        var pullX = striker.x - pt.x;
        var pullY = striker.y - pt.y;
        var pullDist = Math.hypot(pullX, pullY);
        var power = Math.min(1, pullDist / 130);
        if (pullDist > 6) {
          aimVec = { dx: pullX, dy: pullY, power: power };
        }
        updatePowerUi(power);
      }
    }

    function onPointerUp() {
      if (dragMode === "aim") {
        if (aimVec.power >= 0.12) {
          fireShot(aimVec.dx, aimVec.dy, aimVec.power);
        } else {
          updatePowerUi(0);
        }
      }
      dragMode = null;
    }

    function onSliderInput() {
      if (screenState !== "playing" || phase !== "aim" || (mode === "ai" && currentPlayer === 2)) return;
      striker.x = parseFloat(els.slider.value);
    }

    function onKeyDown(ev) {
      if (screenState === "playing") {
        if (phase === "aim" && !(mode === "ai" && currentPlayer === 2)) {
          if (ev.key === "ArrowLeft") {
            ev.preventDefault();
            striker.x = Math.max(BASELINE_MIN_X, striker.x - 14);
            els.slider.value = String(Math.round(striker.x));
          } else if (ev.key === "ArrowRight") {
            ev.preventDefault();
            striker.x = Math.min(BASELINE_MAX_X, striker.x + 14);
            els.slider.value = String(Math.round(striker.x));
          } else if (ev.key === "ArrowUp") {
            ev.preventDefault();
            keyAimAngle -= 0.08;
            aimVec = { dx: Math.cos(keyAimAngle), dy: Math.sin(keyAimAngle), power: keyChargeVal };
          } else if (ev.key === "ArrowDown") {
            ev.preventDefault();
            keyAimAngle += 0.08;
            aimVec = { dx: Math.cos(keyAimAngle), dy: Math.sin(keyAimAngle), power: keyChargeVal };
          } else if (ev.key === " " && !keyCharging) {
            ev.preventDefault();
            audio.unlock();
            keyCharging = true;
            keyChargeVal = 0.45;
            aimVec = { dx: Math.cos(keyAimAngle), dy: Math.sin(keyAimAngle), power: keyChargeVal };
            updatePowerUi(keyChargeVal);
          }
        }
        if (ev.key === "p" || ev.key === "P") pauseGame();
        else if (ev.key === "r" || ev.key === "R") startMatch(mode);
      } else if (screenState === "paused" && (ev.key === "p" || ev.key === "P")) {
        resumeGame();
      }
    }

    function onKeyUp(ev) {
      if (ev.key === " " && keyCharging && screenState === "playing" && phase === "aim") {
        ev.preventDefault();
        keyCharging = false;
        fireShot(Math.cos(keyAimAngle), Math.sin(keyAimAngle), keyChargeVal);
      }
    }

    function onModalClick(ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      audio.unlock();
      audio.click();
      var diff = btn.getAttribute("data-diff");
      var m = btn.getAttribute("data-mode");
      var act = btn.getAttribute("data-act");
      if (diff) { difficulty = diff; showStartMenu(); return; }
      if (m) { startMatch(m); return; }
      if (act === "howto") showHowToPlay();
      else if (act === "menu") showStartMenu();
      else if (act === "resume") resumeGame();
      else if (act === "restart") startMatch(mode);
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

    els.canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    els.slider.addEventListener("input", onSliderInput);
    els.modal.addEventListener("click", onModalClick);
    els.soundBtn.addEventListener("click", onSoundClick);
    els.pauseBtn.addEventListener("click", onPauseClick);
    els.restartBtn.addEventListener("click", onRestartClick);
    els.exitBtn.addEventListener("click", onExitClick);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", onVisibilityChange);

    resizeCanvas();
    setupRack();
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
        clearTimers();
        if (rafId) window.cancelAnimationFrame(rafId);
        els.canvas.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        els.slider.removeEventListener("input", onSliderInput);
        els.modal.removeEventListener("click", onModalClick);
        els.soundBtn.removeEventListener("click", onSoundClick);
        els.pauseBtn.removeEventListener("click", onPauseClick);
        els.restartBtn.removeEventListener("click", onRestartClick);
        els.exitBtn.removeEventListener("click", onExitClick);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("resize", resizeCanvas);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  window.createNeonCarromGame = createNeonCarromGame;
})();
