(function () {
  "use strict";

  var W = 768;
  var H = 448;
  var FIXED_DT = 1 / 60;
  var STORAGE_KEY = "trapTower_state";
  var MAX_PARTICLES = 150;

  var DEATH_LINES = [
    "Floor? What floor?",
    "Surprise! Spikes say hello.",
    "That door had trust issues.",
    "Ceiling inspection failed.",
    "Gravity sends its regards.",
    "Shiny coin, bad idea!",
    "Almost! Try one pixel earlier."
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

  function defaultState() {
    return {
      unlockedLevel: 1,
      stars: {},
      bestTimes: {},
      totalDeaths: 0,
      dailyCompleted: {},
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
      if (Number.isFinite(p.unlockedLevel) && p.unlockedLevel >= 1 && p.unlockedLevel <= 30) s.unlockedLevel = Math.floor(p.unlockedLevel);
      if (p.stars && typeof p.stars === "object") s.stars = p.stars;
      if (p.bestTimes && typeof p.bestTimes === "object") s.bestTimes = p.bestTimes;
      if (Number.isFinite(p.totalDeaths) && p.totalDeaths >= 0) s.totalDeaths = Math.floor(p.totalDeaths);
      if (p.dailyCompleted && typeof p.dailyCompleted === "object") s.dailyCompleted = p.dailyCompleted;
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
  AudioEngine.prototype.jump = function () { this.tone(280, 540, 0.09, "triangle", 0.14); };
  AudioEngine.prototype.land = function () { this.tone(160, 110, 0.04, "sine", 0.07); };
  AudioEngine.prototype.death = function () { this.tone(260, 70, 0.24, "sawtooth", 0.18); };
  AudioEngine.prototype.trap = function () { this.tone(420, 620, 0.09, "square", 0.1); };
  AudioEngine.prototype.coin = function () { this.tone(680, 1040, 0.12, "sine", 0.14); };
  AudioEngine.prototype.key = function () { this.tone(540, 920, 0.14, "triangle", 0.15); };
  AudioEngine.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 1.04, 0.14, "triangle", 0.18); }, i * 80);
    });
  };

  function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function createTrapTowerGame(container, options) {
    var opts = options || {};
    var data = window.TRAP_TOWER_DATA;
    var state = loadState();
    var mode = "story"; // story | daily
    var currentLevelIdx = 0;
    var levelData = null;

    var screenState = "start"; // start | levels | howto | playing | paused | win | allclear
    var levelDeaths = 0;
    var levelTime = 0;
    var showHintPath = false;

    var player = { x: 52, y: 340, w: 20, h: 26, vx: 0, vy: 0, grounded: false, coyote: 0, jumpBuf: 0, gravDir: 1, reversed: false };
    var platforms = [];
    var traps = [];
    var exitDoor = { x: 668, y: 204, w: 32, h: 52, locked: false };
    var coinObj = null;
    var keyObj = null;
    var hasCoin = false;
    var hasKey = false;

    var particles = [];
    var texts = [];
    var shakeTimer = 0;
    var slowMoTimer = 0;
    var keys = { left: false, right: false, jump: false };
    var accumulator = 0;
    var lastFrame = performance.now();
    var fpsSamples = [];
    var measuredFps = 60;
    var rafId = null;
    var destroyed = false;

    var audio = new AudioEngine(function () { return state.settings; }, function () { return screenState === "paused"; });

    container.innerHTML = [
      '<div class="tt-shell">',
      '  <div class="tt-hud">',
      '    <div class="tt-hud-top">',
      '      <div class="tt-title-group">',
      '        <span class="tt-badge" id="tt-lvl-badge">STAGE 1</span>',
      '        <span class="tt-game-name" id="tt-lvl-name">TRAP TOWER</span>',
      '      </div>',
      '      <div class="tt-hud-actions">',
      '        <button type="button" class="tt-icon-btn" id="tt-sound-btn" aria-label="Toggle sound">🔊 Sound</button>',
      '        <button type="button" class="tt-icon-btn" id="tt-restart-btn" aria-label="Restart level">↻</button>',
      '        <button type="button" class="tt-icon-btn" id="tt-exit-btn" aria-label="Exit to arcade">Exit</button>',
      '      </div>',
      '    </div>',
      '    <div class="tt-stats">',
      '      <div class="tt-stat"><span class="tt-stat-label">Deaths</span><span class="tt-stat-val" id="tt-deaths-val">0</span></div>',
      '      <div class="tt-stat"><span class="tt-stat-label">Total</span><span class="tt-stat-val" id="tt-total-val">0</span></div>',
      '      <div class="tt-stat"><span class="tt-stat-label">Time</span><span class="tt-stat-val" id="tt-time-val">0.0s</span></div>',
      '      <div class="tt-stat"><span class="tt-stat-label">Stars</span><span class="tt-stat-val" id="tt-stars-val">☆☆☆</span></div>',
      '    </div>',
      '  </div>',
      '  <div class="tt-death-msg" id="tt-death-msg" aria-live="polite"></div>',
      '  <div class="tt-stage">',
      '    <canvas class="tt-canvas" id="tt-canvas" aria-label="Trap Tower level"></canvas>',
      '    <div class="tt-overlay" id="tt-overlay"><div class="tt-modal" id="tt-modal"></div></div>',
      '  </div>',
      '  <div class="tt-controls">',
      '    <div class="tt-touch-move">',
      '      <button type="button" class="tt-ctrl-btn" id="tt-left-btn" aria-label="Move left">◀</button>',
      '      <button type="button" class="tt-ctrl-btn" id="tt-right-btn" aria-label="Move right">▶</button>',
      '      <button type="button" class="tt-ctrl-btn" id="tt-jump-btn" aria-label="Jump">▲ Jump</button>',
      '    </div>',
      '    <div class="tt-touch-move">',
      '      <button type="button" class="tt-ctrl-btn" id="tt-hint-btn" hidden>💡 Hint</button>',
      '      <button type="button" class="tt-ctrl-btn" id="tt-skip-btn" hidden>⏭ Skip</button>',
      '      <button type="button" class="tt-ctrl-btn" id="tt-pause-btn">⏸ Pause</button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("\n");

    var els = {
      lvlBadge: container.querySelector("#tt-lvl-badge"),
      lvlName: container.querySelector("#tt-lvl-name"),
      soundBtn: container.querySelector("#tt-sound-btn"),
      restartBtn: container.querySelector("#tt-restart-btn"),
      exitBtn: container.querySelector("#tt-exit-btn"),
      deathsVal: container.querySelector("#tt-deaths-val"),
      totalVal: container.querySelector("#tt-total-val"),
      timeVal: container.querySelector("#tt-time-val"),
      starsVal: container.querySelector("#tt-stars-val"),
      deathMsg: container.querySelector("#tt-death-msg"),
      canvas: container.querySelector("#tt-canvas"),
      overlay: container.querySelector("#tt-overlay"),
      modal: container.querySelector("#tt-modal"),
      leftBtn: container.querySelector("#tt-left-btn"),
      rightBtn: container.querySelector("#tt-right-btn"),
      jumpBtn: container.querySelector("#tt-jump-btn"),
      hintBtn: container.querySelector("#tt-hint-btn"),
      skipBtn: container.querySelector("#tt-skip-btn"),
      pauseBtn: container.querySelector("#tt-pause-btn")
    };

    var ctx = els.canvas.getContext("2d");

    function updateHud() {
      els.lvlBadge.textContent = mode === "daily" ? "DAILY" : "STAGE " + levelData.id;
      els.lvlName.textContent = levelData.name.toUpperCase();
      els.deathsVal.textContent = String(levelDeaths);
      els.totalVal.textContent = String(state.totalDeaths);
      els.timeVal.textContent = levelTime.toFixed(1) + "s";
      var st = mode === "story" ? (state.stars[String(levelData.id)] || 0) : 0;
      els.starsVal.textContent = "★".repeat(st) + "☆".repeat(3 - st);
      els.soundBtn.textContent = state.settings.soundEnabled ? "🔊 Sound" : "🔇 Muted";
      els.soundBtn.setAttribute("aria-pressed", state.settings.soundEnabled ? "true" : "false");
      els.hintBtn.hidden = levelDeaths < 10 || screenState !== "playing";
      els.skipBtn.hidden = levelDeaths < 15 || mode !== "story" || screenState !== "playing";
    }

    function cloneLevel(src) {
      levelData = src;
      platforms = src.platforms.map(function (p) {
        return { x: p.x, y: p.y, w: p.w, h: p.h, origW: p.w, kind: p.kind || "solid", active: true, timer: 0, falling: false, vy: 0 };
      });
      traps = src.traps.map(function (t) {
        return Object.assign({ triggered: false, active: t.type === "fakeExit" || t.type === "trickCoin" || t.type === "reverseZone" || t.type === "windZone" || t.type === "gravTile" || t.type === "jumpPad" || t.type === "triggerBtn" ? true : false, curX: t.x, curY: t.y, vy: 0 }, t);
      });
      exitDoor = { x: src.exit.x, y: src.exit.y, w: src.exit.w, h: src.exit.h, locked: !!src.exit.locked, moved: false };
      coinObj = src.coin ? { x: src.coin.x, y: src.coin.y, r: src.coin.r, taken: false } : null;
      keyObj = src.key ? { x: src.key.x, y: src.key.y, r: src.key.r, taken: false } : null;
      hasCoin = false;
      hasKey = false;
      player.x = src.spawn.x;
      player.y = src.spawn.y;
      player.vx = 0;
      player.vy = 0;
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuf = 0;
      player.gravDir = 1;
      player.reversed = false;
    }

    function spawnBurst(x, y, color, count) {
      for (var i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        var a = Math.random() * Math.PI * 2;
        var sp = 50 + Math.random() * 190;
        particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + Math.random() * 0.25, maxLife: 0.6, size: 2.5 + Math.random() * 3.5, color: color });
      }
    }

    function addFloatText(x, y, txt, color) {
      texts.push({ x: x, y: y, text: txt, color: color || "#facc15", life: 0.9, maxLife: 0.9 });
    }

    function die(msg) {
      levelDeaths++;
      state.totalDeaths++;
      saveState(state);
      audio.death();
      shakeTimer = 0.22;
      spawnBurst(player.x + player.w / 2, player.y + player.h / 2, "#00f3ff", 20);
      els.deathMsg.textContent = msg || DEATH_LINES[levelDeaths % DEATH_LINES.length];
      cloneLevel(levelData);
      updateHud();
    }

    function fixedStep(dt) {
      levelTime += dt;
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (slowMoTimer > 0) slowMoTimer = Math.max(0, slowMoTimer - dt);

      var stepDt = slowMoTimer > 0 ? dt * 0.5 : dt;

      // Check reverse & wind zones
      player.reversed = false;
      var windX = 0;
      for (var z = 0; z < traps.length; z++) {
        var tr = traps[z];
        if (tr.type === "reverseZone" && aabb(player.x, player.y, player.w, player.h, tr.x, tr.y, tr.w, tr.h)) {
          player.reversed = true;
        } else if (tr.type === "windZone" && aabb(player.x, player.y, player.w, player.h, tr.x, tr.y, tr.w, tr.h)) {
          windX += tr.fx || -80;
        }
      }

      var goLeft = player.reversed ? keys.right : keys.left;
      var goRight = player.reversed ? keys.left : keys.right;
      var targetVx = (goRight ? 215 : 0) - (goLeft ? 215 : 0) + windX;
      player.vx += (targetVx - player.vx) * Math.min(1, stepDt * 18);

      if (player.grounded) player.coyote = 0.1;
      else player.coyote = Math.max(0, player.coyote - stepDt);

      if (player.jumpBuf > 0) player.jumpBuf = Math.max(0, player.jumpBuf - stepDt);

      if (player.jumpBuf > 0 && player.coyote > 0) {
        player.vy = -470 * player.gravDir;
        player.grounded = false;
        player.coyote = 0;
        player.jumpBuf = 0;
        audio.jump();
      }

      player.vy += 1280 * player.gravDir * stepDt;
      player.vy = Math.max(-620, Math.min(620, player.vy));

      // Move X
      player.x += player.vx * stepDt;
      if (player.x < 0) { player.x = 0; player.vx = 0; }
      if (player.x + player.w > W) { player.x = W - player.w; player.vx = 0; }
      for (var px = 0; px < platforms.length; px++) {
        var pl = platforms[px];
        if (!pl.active || pl.kind === "fake") continue;
        if (aabb(player.x, player.y, player.w, player.h, pl.x, pl.y, pl.w, pl.h)) {
          if (player.vx > 0) player.x = pl.x - player.w;
          else if (player.vx < 0) player.x = pl.x + pl.w;
          player.vx = 0;
        }
      }

      // Move Y
      var wasGrounded = player.grounded;
      player.grounded = false;
      player.y += player.vy * stepDt;
      for (var py = 0; py < platforms.length; py++) {
        var p2 = platforms[py];
        if (!p2.active) continue;
        if (aabb(player.x, player.y, player.w, player.h, p2.x, p2.y, p2.w, p2.h)) {
          if (p2.kind === "fake") {
            p2.falling = true;
            audio.trap();
            addFloatText(p2.x + p2.w / 2, p2.y - 10, "GOTCHA!", "#ff2a85");
            continue;
          }
          if (player.vy > 0 && player.gravDir === 1) {
            player.y = p2.y - player.h;
            player.vy = 0;
            player.grounded = true;
            if (!wasGrounded) audio.land();
            if (p2.kind === "vanish" && p2.timer === 0) {
              p2.timer = 0.38;
              audio.trap();
            } else if (p2.kind === "shrink") {
              p2.w = Math.max(0, p2.w - 70 * stepDt);
              if (p2.w <= 4) p2.active = false;
            }
          } else if (player.vy < 0 && player.gravDir === -1) {
            player.y = p2.y + p2.h;
            player.vy = 0;
            player.grounded = true;
          } else if (player.vy < 0) {
            player.y = p2.y + p2.h;
            player.vy = 0;
          }
        }
      }

      // Update platforms (vanishing & falling fake)
      for (var pu = 0; pu < platforms.length; pu++) {
        var pf = platforms[pu];
        if (pf.timer > 0) {
          pf.timer -= stepDt;
          if (pf.timer <= 0) pf.active = false;
        }
        if (pf.falling) {
          pf.vy += 900 * stepDt;
          pf.y += pf.vy * stepDt;
          if (pf.y > H + 40) pf.active = false;
        }
      }

      if (player.y > H + 20 || player.y < -40) {
        die("Fell into the neon void!");
        return;
      }

      // Traps update & collision
      for (var t = 0; t < traps.length; t++) {
        var tp = traps[t];
        if (tp.type === "appearSpike") {
          if (!tp.triggered && Math.abs(player.x - tp.triggerX) < 42) {
            tp.triggered = true;
            tp.active = true;
            audio.trap();
            addFloatText(tp.x + 12, tp.y - 10, "SURPRISE!", "#ef4444");
          }
          if (tp.active && aabb(player.x + 2, player.y + 2, player.w - 4, player.h - 2, tp.x + 3, tp.y + 4, tp.w - 6, tp.h - 4)) {
            die("Surprise! Spikes say hello.");
            return;
          }
        } else if (tp.type === "wallSpike") {
          if (!tp.triggered && player.x >= tp.triggerX) {
            tp.triggered = true; tp.active = true; audio.trap();
          }
          if (tp.active && tp.curX > tp.x - 24) tp.curX -= 180 * stepDt;
          if (tp.active && aabb(player.x, player.y, player.w, player.h, tp.curX, tp.y, tp.w, tp.h)) {
            die("Wall spike got you!");
            return;
          }
        } else if (tp.type === "fallingBlock") {
          if (!tp.triggered && Math.abs(player.x - tp.triggerX) < 36) {
            tp.triggered = true; tp.active = true; audio.trap();
          }
          if (tp.active) {
            tp.vy += 1100 * stepDt;
            tp.curY += tp.vy * stepDt;
            if (aabb(player.x + 2, player.y + 2, player.w - 4, player.h - 4, tp.curX, tp.curY, tp.w, tp.h)) {
              die("Ceiling inspection failed!");
              return;
            }
          }
        } else if (tp.type === "movingDoor") {
          if (!exitDoor.moved && Math.abs(player.x - tp.triggerX) < 36) {
            exitDoor.moved = true;
            exitDoor.x = tp.altX;
            exitDoor.y = tp.altY;
            audio.trap();
            addFloatText(exitDoor.x, exitDoor.y - 12, "OVER HERE!", "#22c55e");
          }
        } else if (tp.type === "fakeExit") {
          if (aabb(player.x, player.y, player.w, player.h, tp.x, tp.y, tp.w, tp.h)) {
            die("That door had trust issues!");
            return;
          }
        } else if (tp.type === "gravTile") {
          if (aabb(player.x, player.y, player.w, player.h, tp.x, tp.y - 4, tp.w, tp.h + 6)) {
            player.vy = -560;
            player.grounded = false;
            audio.trap();
          }
        } else if (tp.type === "jumpPad") {
          if (aabb(player.x, player.y, player.w, player.h, tp.x, tp.y - 4, tp.w, tp.h + 6)) {
            player.vy = -610;
            player.grounded = false;
            audio.jump();
          }
        } else if (tp.type === "triggerBtn") {
          if (!tp.triggered && aabb(player.x, player.y, player.w, player.h, tp.x, tp.y - 4, tp.w, tp.h + 6)) {
            tp.triggered = true;
            audio.trap();
            addFloatText(tp.x, tp.y - 14, "TRAP ARMED!", "#facc15");
          }
        } else if (tp.type === "trickCoin") {
          if (Math.hypot(player.x + player.w / 2 - tp.x, player.y + player.h / 2 - tp.y) < tp.r + 10) {
            die("Shiny coin, bad idea!");
            return;
          }
        }
      }

      // Coin & Key
      if (coinObj && !coinObj.taken && Math.hypot(player.x + player.w / 2 - coinObj.x, player.y + player.h / 2 - coinObj.y) < coinObj.r + 12) {
        coinObj.taken = true;
        hasCoin = true;
        audio.coin();
        spawnBurst(coinObj.x, coinObj.y, "#facc15", 12);
      }

      if (keyObj && !keyObj.taken && Math.hypot(player.x + player.w / 2 - keyObj.x, player.y + player.h / 2 - keyObj.y) < keyObj.r + 12) {
        keyObj.taken = true;
        hasKey = true;
        exitDoor.locked = false;
        audio.key();
        spawnBurst(keyObj.x, keyObj.y, "#00f3ff", 12);
        addFloatText(keyObj.x, keyObj.y - 12, "DOOR UNLOCKED!", "#22c55e");
      }

      // Exit door
      if (!exitDoor.locked && aabb(player.x, player.y, player.w, player.h, exitDoor.x, exitDoor.y, exitDoor.w, exitDoor.h)) {
        completeLevel();
        return;
      }

      for (var pt = particles.length - 1; pt >= 0; pt--) {
        var p = particles[pt];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(pt, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      for (var tx = texts.length - 1; tx >= 0; tx--) {
        var t2 = texts[tx];
        t2.life -= dt;
        if (t2.life <= 0) { texts.splice(tx, 1); continue; }
        t2.y -= 26 * dt;
      }

      if (Math.floor(levelTime * 10) !== Math.floor((levelTime - dt) * 10)) {
        els.timeVal.textContent = levelTime.toFixed(1) + "s";
      }
    }

    function completeLevel(skipped) {
      screenState = "win";
      audio.win();
      var stars = skipped ? 0 : (levelDeaths <= levelData.parDeaths && hasCoin) ? 3 : (levelDeaths <= levelData.parDeaths || hasCoin) ? 2 : 1;

      if (mode === "story") {
        var k = String(levelData.id);
        if (!state.stars[k] || stars > state.stars[k]) state.stars[k] = stars;
        if (!skipped && (!state.bestTimes[k] || levelTime < state.bestTimes[k])) state.bestTimes[k] = parseFloat(levelTime.toFixed(2));
        if (levelData.id >= state.unlockedLevel && levelData.id < 30) state.unlockedLevel = levelData.id + 1;
      } else {
        state.dailyCompleted[todayKey()] = parseFloat(levelTime.toFixed(2));
      }
      saveState(state);
      updateHud();

      var isFinal = mode === "story" && levelData.id === 30;
      showModal(
        "<h2>" + (isFinal ? "Tower Conquered!" : "Stage " + (mode === "daily" ? "Daily" : levelData.id) + " Clear!") + "</h2>" +
        '<div style="font-size:1.5rem;color:#facc15;letter-spacing:5px;margin:6px 0">' + "★".repeat(stars) + "☆".repeat(3 - stars) + "</div>" +
        "<p>Deaths: <strong>" + levelDeaths + "</strong> • Time: <strong>" + levelTime.toFixed(1) + "s</strong></p>" +
        '<div class="tt-btn-stack">' +
        (mode === "story" && !isFinal ? '<button type="button" class="tt-btn-primary" data-act="next">Next Stage</button>' : "") +
        '<button type="button" class="tt-btn-secondary" data-act="restart">Replay</button>' +
        '<button type="button" class="tt-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") opts.onGameOver({ win: true, level: levelData.id, deaths: levelDeaths, time: levelTime, stars: stars });
    }

    function startLevel(idx, selectedMode) {
      mode = selectedMode || "story";
      currentLevelIdx = idx;
      levelDeaths = 0;
      levelTime = 0;
      showHintPath = false;
      els.deathMsg.textContent = "";
      var src = mode === "daily" ? data.generateDailyLevel(hashSeed(todayKey())) : data.LEVELS[idx];
      cloneLevel(src);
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
        "<h2>TRAP TOWER</h2>" +
        "<p>30 neon trick levels. Watch out for vanishing floors, fake doors, and pop-up spikes!</p>" +
        '<div class="tt-btn-stack">' +
        '<button type="button" class="tt-btn-primary" data-act="play">Play Story (Stage ' + state.unlockedLevel + ")</button>" +
        '<button type="button" class="tt-btn-secondary" data-act="levels">Level Select (30)</button>' +
        '<button type="button" class="tt-btn-secondary" data-act="daily">Daily Trick Level</button>' +
        '<button type="button" class="tt-btn-secondary" data-act="howto">How to Play</button>' +
        "</div>"
      );
    }

    function showLevelSelect() {
      screenState = "levels";
      var btns = "";
      for (var i = 1; i <= 30; i++) {
        var unlocked = i <= state.unlockedLevel;
        var st = state.stars[String(i)] || 0;
        btns += '<button type="button" class="tt-lvl-btn" data-lvl="' + i + '" ' + (unlocked ? "" : "disabled") + ">" + i + "<small>" + (st ? "★".repeat(st) : "&nbsp;") + "</small></button>";
      }
      showModal("<h2>Select Stage</h2><div class='tt-levels-grid'>" + btns + '</div><button type="button" class="tt-btn-secondary" data-act="menu">Back</button>');
    }

    function showHowToPlay() {
      screenState = "howto";
      showModal(
        "<h2>How to Play</h2>" +
        "<p>Move with <strong>A/D</strong> or <strong>Arrows</strong>, jump with <strong>Space/W/Up</strong>.<br>" +
        "Reach the green Exit Door. Grab Keys for locked doors and Coins for 3 stars.<br>" +
        "Hint unlocks after 10 deaths; Skip unlocks after 15 deaths.</p>" +
        '<button type="button" class="tt-btn-primary" data-act="menu">Back</button>'
      );
    }

    function pauseGame() {
      if (screenState !== "playing") return;
      screenState = "paused";
      showModal(
        "<h2>Paused</h2><p>Take a breath.</p>" +
        '<div class="tt-btn-stack">' +
        '<button type="button" class="tt-btn-primary" data-act="resume">Resume</button>' +
        '<button type="button" class="tt-btn-secondary" data-act="restart">Restart Stage</button>' +
        '<button type="button" class="tt-btn-secondary" data-act="menu">Main Menu</button>' +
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

      ctx.strokeStyle = "rgba(0, 243, 255, 0.06)";
      ctx.lineWidth = 1;
      for (var gx = 0; gx < W; gx += 32) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (var gy = 0; gy < H; gy += 32) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

      // Zones (reverse / wind)
      for (var z = 0; z < traps.length; z++) {
        var tr = traps[z];
        if (tr.type === "reverseZone") {
          ctx.fillStyle = "rgba(176, 38, 255, 0.14)";
          ctx.fillRect(tr.x, tr.y, tr.w, tr.h);
        } else if (tr.type === "windZone") {
          ctx.fillStyle = "rgba(0, 243, 255, 0.1)";
          ctx.fillRect(tr.x, tr.y, tr.w, tr.h);
        }
      }

      // Platforms
      for (var p = 0; p < platforms.length; p++) {
        var pl = platforms[p];
        if (!pl.active) continue;
        ctx.fillStyle = pl.kind === "vanish" ? "#6b21a8" : pl.kind === "fake" ? "#4c1d95" : "#2e1065";
        ctx.strokeStyle = pl.timer > 0 ? "#facc15" : "#ff2a85";
        ctx.lineWidth = 2;
        ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
        ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
      }

      // Hint path
      if (showHintPath && platforms.length > 1) {
        ctx.save();
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(platforms[0].x + platforms[0].w / 2, platforms[0].y - 14);
        for (var hp = 1; hp < platforms.length; hp++) {
          if (platforms[hp].kind !== "fake") ctx.lineTo(platforms[hp].x + platforms[hp].w / 2, platforms[hp].y - 14);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Exit Door
      ctx.fillStyle = exitDoor.locked ? "#334155" : "#14532d";
      ctx.strokeStyle = exitDoor.locked ? "#94a3b8" : "#22c55e";
      ctx.lineWidth = 3;
      ctx.fillRect(exitDoor.x, exitDoor.y, exitDoor.w, exitDoor.h);
      ctx.strokeRect(exitDoor.x, exitDoor.y, exitDoor.w, exitDoor.h);

      // Traps
      for (var t = 0; t < traps.length; t++) {
        var tp = traps[t];
        if ((tp.type === "appearSpike" || tp.type === "wallSpike") && tp.active) {
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.moveTo(tp.curX, tp.y + tp.h);
          ctx.lineTo(tp.curX + tp.w / 2, tp.y);
          ctx.lineTo(tp.curX + tp.w, tp.y + tp.h);
          ctx.closePath();
          ctx.fill();
        } else if (tp.type === "fallingBlock") {
          ctx.fillStyle = "#f97316";
          ctx.fillRect(tp.curX, tp.curY, tp.w, tp.h);
        } else if (tp.type === "fakeExit") {
          ctx.fillStyle = "#14532d";
          ctx.strokeStyle = "#22c55e";
          ctx.lineWidth = 2;
          ctx.fillRect(tp.x, tp.y, tp.w, tp.h);
          ctx.strokeRect(tp.x, tp.y, tp.w, tp.h);
        } else if (tp.type === "jumpPad" || tp.type === "gravTile" || tp.type === "triggerBtn") {
          ctx.fillStyle = tp.type === "jumpPad" ? "#22c55e" : "#facc15";
          ctx.fillRect(tp.x, tp.y, tp.w, tp.h);
        } else if (tp.type === "trickCoin") {
          ctx.fillStyle = "#ef4444";
          ctx.beginPath(); ctx.arc(tp.x, tp.y, tp.r, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Coin & Key
      if (coinObj && !coinObj.taken) {
        ctx.fillStyle = "#facc15";
        ctx.beginPath(); ctx.arc(coinObj.x, coinObj.y, coinObj.r, 0, Math.PI * 2); ctx.fill();
      }
      if (keyObj && !keyObj.taken) {
        ctx.fillStyle = "#00f3ff";
        ctx.beginPath(); ctx.arc(keyObj.x, keyObj.y, keyObj.r, 0, Math.PI * 2); ctx.fill();
      }

      // Player
      ctx.fillStyle = "#00f3ff";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.fillRect(player.x, player.y, player.w, player.h);
      ctx.strokeRect(player.x, player.y, player.w, player.h);

      for (var pt = 0; pt < particles.length; pt++) {
        var par = particles[pt];
        ctx.globalAlpha = Math.max(0, par.life / par.maxLife);
        ctx.fillStyle = par.color;
        ctx.fillRect(par.x, par.y, par.size, par.size);
      }
      ctx.globalAlpha = 1;

      ctx.font = "800 14px Inter, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      for (var tx = 0; tx < texts.length; tx++) {
        var f = texts[tx];
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = window.requestAnimationFrame(render);
    }

    function resizeCanvas() {
      var rect = els.canvas.parentElement.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      els.canvas.width = Math.max(240, Math.floor(rect.width * dpr));
      els.canvas.height = Math.max(140, Math.floor(rect.height * dpr));
      ctx.setTransform(els.canvas.width / W, 0, 0, els.canvas.height / H, 0, 0);
    }

    function onKeyDown(ev) {
      if (screenState === "playing") {
        audio.unlock();
        if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") { ev.preventDefault(); keys.left = true; }
        else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") { ev.preventDefault(); keys.right = true; }
        else if (ev.key === "ArrowUp" || ev.key === "w" || ev.key === "W" || ev.key === " ") {
          ev.preventDefault();
          if (!ev.repeat) player.jumpBuf = 0.1;
          keys.jump = true;
        }
        else if (ev.key === "p" || ev.key === "P") pauseGame();
        else if (ev.key === "r" || ev.key === "R") startLevel(currentLevelIdx, mode);
      } else if (screenState === "paused" && (ev.key === "p" || ev.key === "P")) {
        resumeGame();
      }
    }

    function onKeyUp(ev) {
      if (ev.key === "ArrowLeft" || ev.key === "a" || ev.key === "A") keys.left = false;
      else if (ev.key === "ArrowRight" || ev.key === "d" || ev.key === "D") keys.right = false;
      else if (ev.key === "ArrowUp" || ev.key === "w" || ev.key === "W" || ev.key === " ") {
        keys.jump = false;
        if (player.vy < 0) player.vy *= 0.5;
      }
    }

    function onModalClick(ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      audio.unlock();
      audio.click();
      var lvl = btn.getAttribute("data-lvl");
      var act = btn.getAttribute("data-act");
      if (lvl) { startLevel(parseInt(lvl, 10) - 1, "story"); return; }
      if (act === "play") startLevel(state.unlockedLevel - 1, "story");
      else if (act === "levels") showLevelSelect();
      else if (act === "daily") startLevel(0, "daily");
      else if (act === "howto") showHowToPlay();
      else if (act === "menu") showStartMenu();
      else if (act === "resume") resumeGame();
      else if (act === "restart") startLevel(currentLevelIdx, mode);
      else if (act === "next") startLevel(currentLevelIdx + 1, "story");
    }

    function bindHold(el, keyName, isJump) {
      function down(e) {
        e.preventDefault();
        audio.unlock();
        keys[keyName] = true;
        if (isJump) player.jumpBuf = 0.1;
      }
      function up() {
        keys[keyName] = false;
        if (isJump && player.vy < 0) player.vy *= 0.5;
      }
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointerleave", up);
      return function () {
        el.removeEventListener("pointerdown", down);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointerleave", up);
      };
    }

    var unbindL = bindHold(els.leftBtn, "left", false);
    var unbindR = bindHold(els.rightBtn, "right", false);
    var unbindJ = bindHold(els.jumpBtn, "jump", true);

    function onSoundClick() {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      saveState(state);
      if (state.settings.soundEnabled) { audio.unlock(); audio.click(); }
      updateHud();
    }

    function onVisibilityChange() {
      if (document.hidden && screenState === "playing") pauseGame();
    }

    els.modal.addEventListener("click", onModalClick);
    els.soundBtn.addEventListener("click", onSoundClick);
    els.pauseBtn.addEventListener("click", function () { if (screenState === "paused") resumeGame(); else pauseGame(); });
    els.restartBtn.addEventListener("click", function () { audio.click(); startLevel(currentLevelIdx, mode); });
    els.hintBtn.addEventListener("click", function () { showHintPath = true; audio.click(); });
    els.skipBtn.addEventListener("click", function () { completeLevel(true); });
    els.exitBtn.addEventListener("click", function () { if (typeof opts.onExit === "function") opts.onExit(); });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", onVisibilityChange);

    resizeCanvas();
    cloneLevel(data.LEVELS[0]);
    showStartMenu();
    updateHud();
    rafId = window.requestAnimationFrame(render);

    return {
      start: function () { startLevel(0, "story"); },
      pause: pauseGame,
      resume: resumeGame,
      restart: function () { startLevel(currentLevelIdx, mode); },
      getFps: function () { return measuredFps; },
      destroy: function () {
        destroyed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        unbindL(); unbindR(); unbindJ();
        els.modal.removeEventListener("click", onModalClick);
        els.soundBtn.removeEventListener("click", onSoundClick);
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("resize", resizeCanvas);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  window.createTrapTowerGame = createTrapTowerGame;
})();
