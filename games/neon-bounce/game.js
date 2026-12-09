(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_bounce_save_v1';
  const LOGICAL_W = 480;
  const LOGICAL_H = 760;
  const GRAVITY = 1580;
  const BASE_JUMP_VY = -730;
  const SPRING_JUMP_VY = -1120;
  const BOOST_JUMP_VY = -1340;
  const MOVE_SPEED = 390;

  const CHARACTERS = [
    { id: 'volt', name: 'Volt Orb', cost: 0, primary: '#00f3ff', secondary: '#3b82f6', desc: 'Classic cyber jumper with electric cyan trail.' },
    { id: 'nova', name: 'Nova Fox', cost: 80, primary: '#ec4899', secondary: '#a855f7', desc: 'Agile neon fox with magenta twin-ears.' },
    { id: 'pulse', name: 'Pulse Bot', cost: 180, primary: '#38bdf8', secondary: '#22c55e', desc: 'Compact arcade droid with antenna beacon.' },
    { id: 'prism', name: 'Prism Star', cost: 320, primary: '#facc15', secondary: '#a855f7', desc: 'Radiant star core with golden plasma sparks.' },
    { id: 'specter', name: 'Neon Specter', cost: 500, primary: '#22c55e', secondary: '#00f3ff', desc: 'Phantom glider leaving emerald afterimages.' },
    { id: 'zenith', name: 'Zenith Core', cost: 800, primary: '#f97316', secondary: '#ec4899', desc: 'Solar singularity crown for master climbers.' }
  ];

  const MODES = [
    { id: 'endless', name: 'Endless Climb', desc: 'Climb as high as possible without falling.' },
    { id: 'time', name: 'Time Attack', desc: '60s sprint! Reach maximum height before time runs out.' },
    { id: 'coin', name: 'Coin Rush', desc: '45s treasure climb with extra coins & crystals.' },
    { id: 'challenge', name: 'Challenge Mode', desc: 'Reach 1,000m AND collect 25 coins in one run.' },
    { id: 'daily', name: 'Daily Challenge', desc: 'Seeded daily tower! Reach 800m to claim +100 coins.' }
  ];

  const ACHIEVEMENTS = [
    { id: 'h100', name: 'Sky Rookie', desc: 'Reach 100m height in a single run.' },
    { id: 'h500', name: 'Cloud Piercer', desc: 'Reach 500m height in a single run.' },
    { id: 'h1500', name: 'Stratosphere', desc: 'Reach 1,500m height in a single run.' },
    { id: 'coins50', name: 'Spark Hunter', desc: 'Collect 50+ coins in a single run.' },
    { id: 'spring10', name: 'Hyper Spring', desc: 'Use 5 spring or boost pads in one run.' },
    { id: 'shieldSave', name: 'Close Call', desc: 'Block a hazard using an Energy Shield.' },
    { id: 'challengeWin', name: 'Challenger', desc: 'Complete Challenge Mode.' },
    { id: 'dailyWin', name: 'Daily Hero', desc: 'Complete today’s Daily Challenge.' }
  ];

  const POWERUP_META = {
    jet: { label: 'JET', color: '#f97316', duration: 2.4 },
    shield: { label: 'SHIELD', color: '#00f3ff', duration: 14 },
    magnet: { label: 'MAGNET', color: '#ec4899', duration: 10 },
    slowmo: { label: 'SLOWMO', color: '#a855f7', duration: 8 },
    double: { label: '2X PTS', color: '#facc15', duration: 12 },
    hover: { label: 'HOVER', color: '#22c55e', duration: 6 }
  };

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function makeSeededRng(seedStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return function () {
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadSave() {
    const defaults = {
      bestScore: 0,
      bestHeight: 0,
      coins: 0,
      unlockedChars: ['volt'],
      selectedChar: 'volt',
      achievements: [],
      dailyCompletedDate: '',
      settings: {
        sfx: true,
        music: true,
        volume: 0.65,
        mouseSteer: false
      }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        unlockedChars: Array.isArray(parsed.unlockedChars) && parsed.unlockedChars.length ? parsed.unlockedChars : ['volt'],
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
        settings: { ...defaults.settings, ...(parsed.settings || {}) }
      };
    } catch {
      return defaults;
    }
  }

  function persistSave(save) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }

  class SoundEngine {
    constructor(settings) {
      this.settings = settings;
      this.ctx = null;
      this.bgmTimer = null;
      this.bgmStep = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    playTone(freq, endFreq, dur, type = 'sine', gainVal = 0.14) {
      if (!this.settings.sfx || this.settings.volume <= 0) return;
      this.ensureContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);

      const vol = Math.max(0.001, gainVal * this.settings.volume);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    play(name) {
      switch (name) {
        case 'bounce':
          this.playTone(260, 480, 0.11, 'triangle', 0.16);
          break;
        case 'highBounce':
          this.playTone(340, 880, 0.22, 'sawtooth', 0.14);
          break;
        case 'coin':
          this.playTone(740, 1180, 0.1, 'sine', 0.14);
          break;
        case 'crystal':
          this.playTone(620, 1420, 0.18, 'triangle', 0.16);
          break;
        case 'powerup':
          this.playTone(440, 1320, 0.25, 'sine', 0.18);
          break;
        case 'shield':
          this.playTone(520, 220, 0.2, 'square', 0.13);
          break;
        case 'break':
          this.playTone(220, 90, 0.14, 'sawtooth', 0.14);
          break;
        case 'fall':
          this.playTone(420, 110, 0.35, 'sawtooth', 0.15);
          break;
        case 'gameover':
          this.playTone(300, 75, 0.45, 'triangle', 0.18);
          break;
        case 'click':
          this.playTone(520, 660, 0.05, 'sine', 0.08);
          break;
      }
    }

    startBgm() {
      this.stopBgm();
      if (!this.settings.music || this.settings.volume <= 0) return;
      const notes = [220, 261.63, 329.63, 392, 329.63, 261.63, 293.66, 349.23];
      this.bgmTimer = window.setInterval(() => {
        if (!this.settings.music || !this.ctx || this.ctx.state !== 'running') return;
        const note = notes[this.bgmStep % notes.length];
        this.bgmStep++;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);
        const v = 0.032 * this.settings.volume;
        gain.gain.setValueAtTime(Math.max(0.001, v), now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      }, 260);
    }

    stopBgm() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }
  }

  function createNeonBounceGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');

    const save = loadSave();
    if (typeof options.soundEnabled === 'boolean') {
      save.settings.sfx = options.soundEnabled;
    }
    const sound = new SoundEngine(save.settings);

    container.innerHTML = `
      <header class="neon-bounce-header">
        <div class="neon-bounce-brand">
          <button type="button" class="neon-bounce-back-btn" data-nb="back" title="Back to Arcade">
            <span>←</span><span class="neon-bounce-btn-label">Arcade</span>
          </button>
          <div class="neon-bounce-title-wrap">
            <div class="neon-bounce-logo">NEON BOUNCE</div>
            <div class="neon-bounce-subtitle">SKY JUMPER</div>
          </div>
        </div>
        <div class="neon-bounce-actions">
          <button type="button" class="neon-bounce-icon-btn" data-nb="sound" title="Toggle Sound">
            <span data-nb="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-bounce-btn-label">Sound</span>
          </button>
          <button type="button" class="neon-bounce-icon-btn" data-nb="pause" title="Pause">
            <span>⏸</span><span class="neon-bounce-btn-label">Pause</span>
          </button>
          <button type="button" class="neon-bounce-icon-btn" data-nb="restart" title="Restart">
            <span>↻</span><span class="neon-bounce-btn-label">Restart</span>
          </button>
          <button type="button" class="neon-bounce-icon-btn" data-nb="settings" title="Settings">
            <span>⚙</span><span class="neon-bounce-btn-label">Settings</span>
          </button>
        </div>
      </header>

      <div class="neon-bounce-hud">
        <div class="neon-bounce-stat">
          <span class="neon-bounce-stat-label">Score</span>
          <span class="neon-bounce-stat-val" data-nb="score">0</span>
        </div>
        <div class="neon-bounce-stat">
          <span class="neon-bounce-stat-label">Height</span>
          <span class="neon-bounce-stat-val" data-nb="height">0m</span>
        </div>
        <div class="neon-bounce-stat">
          <span class="neon-bounce-stat-label">Best</span>
          <span class="neon-bounce-stat-val purple" data-nb="best">${save.bestHeight}m</span>
        </div>
        <div class="neon-bounce-stat">
          <span class="neon-bounce-stat-label">Coins</span>
          <span class="neon-bounce-stat-val gold" data-nb="coins">${save.coins}</span>
        </div>
        <div class="neon-bounce-stat">
          <span class="neon-bounce-stat-label">Combo</span>
          <span class="neon-bounce-stat-val pink" data-nb="combo">1x</span>
        </div>
        <div class="neon-bounce-stat">
          <span class="neon-bounce-stat-label" data-nb="extraLabel">Power</span>
          <span class="neon-bounce-stat-val" data-nb="power">NONE</span>
        </div>
      </div>

      <main class="neon-bounce-stage">
        <canvas class="neon-bounce-canvas"></canvas>
        <div class="neon-bounce-touch-bar">
          <button type="button" class="neon-bounce-touch-btn" data-nb="left" aria-label="Move Left">←</button>
          <button type="button" class="neon-bounce-touch-btn" data-nb="right" aria-label="Move Right">→</button>
        </div>
        <div class="neon-bounce-overlay" data-nb="overlay">
          <div class="neon-bounce-modal" data-nb="modal"></div>
        </div>
      </main>
    `;

    const el = {
      canvas: container.querySelector('.neon-bounce-canvas'),
      overlay: container.querySelector('[data-nb="overlay"]'),
      modal: container.querySelector('[data-nb="modal"]'),
      score: container.querySelector('[data-nb="score"]'),
      height: container.querySelector('[data-nb="height"]'),
      best: container.querySelector('[data-nb="best"]'),
      coins: container.querySelector('[data-nb="coins"]'),
      combo: container.querySelector('[data-nb="combo"]'),
      power: container.querySelector('[data-nb="power"]'),
      extraLabel: container.querySelector('[data-nb="extraLabel"]'),
      soundIcon: container.querySelector('[data-nb="soundIcon"]'),
      leftBtn: container.querySelector('[data-nb="left"]'),
      rightBtn: container.querySelector('[data-nb="right"]')
    };

    const ctx = el.canvas.getContext('2d');

    const state = {
      screen: 'MENU', // MENU, CHARS, MODES, ACHIEVEMENTS, SETTINGS, PLAYING, PAUSED, GAMEOVER
      mode: 'endless',
      rng: Math.random,
      destroyed: false,
      rafId: 0,
      lastTs: 0,
      time: 0,
      modeTimer: 0,
      cameraY: 0,
      startY: 640,
      maxHeightM: 0,
      score: 0,
      runCoins: 0,
      combo: 1,
      bounces: 0,
      springsUsed: 0,
      shake: 0,
      highestPlatY: 640,
      nextObstacleY: 220,
      goalCompleted: false,
      keys: { left: false, right: false },
      pointerSteerX: null,
      pointerActive: false,
      player: {
        x: LOGICAL_W / 2,
        y: 610,
        vx: 0,
        vy: BASE_JUMP_VY,
        r: 18,
        squash: 0,
        trail: []
      },
      powerups: {
        jet: 0,
        shield: 0,
        magnet: 0,
        slowmo: 0,
        double: 0,
        hover: 0
      },
      platforms: [],
      collectibles: [],
      powerupItems: [],
      obstacles: [],
      particles: [],
      popups: [],
      stars: []
    };

    for (let i = 0; i < 65; i++) {
      state.stars.push({
        x: Math.random() * LOGICAL_W,
        y: Math.random() * LOGICAL_H,
        r: 0.8 + Math.random() * 1.8,
        speed: 0.12 + Math.random() * 0.4,
        alpha: 0.35 + Math.random() * 0.65
      });
    }

    function resizeCanvas() {
      const rect = el.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      el.canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      el.canvas.height = Math.max(300, Math.floor(rect.height * dpr));
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    function unlockAchievement(id) {
      if (!save.achievements.includes(id)) {
        save.achievements.push(id);
        persistSave(save);
        const ach = ACHIEVEMENTS.find((a) => a.id === id);
        if (ach) {
          addPopup(state.player.x, state.player.y - 40, `🏆 ${ach.name}`, '#facc15');
        }
      }
    }

    function addPopup(x, y, text, color = '#00f3ff') {
      state.popups.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
    }

    function spawnParticles(x, y, color, count = 12, speed = 170) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const spd = speed * (0.4 + Math.random() * 0.8);
        state.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 3,
          color,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8
        });
      }
    }

    function pickPlatformType(heightM) {
      const r = state.rng();
      if (heightM < 80) {
        if (r < 0.72) return 'normal';
        if (r < 0.88) return 'moving';
        return 'spring';
      }
      if (r < 0.42) return 'normal';
      if (r < 0.60) return 'moving';
      if (r < 0.72) return 'breakable';
      if (r < 0.81) return 'spring';
      if (r < 0.89) return 'disappearing';
      if (r < 0.94) return 'boost';
      return 'dangerous';
    }

    function generateUpTo(targetY) {
      while (state.highestPlatY > targetY) {
        const heightM = Math.max(0, Math.floor((state.startY - state.highestPlatY) / 14));
        const difficulty = Math.min(1, heightM / 2200);
        const gap = 58 + state.rng() * (56 + difficulty * 38);
        const nextY = state.highestPlatY - gap;
        const w = Math.max(62, 96 - difficulty * 22);
        const x = 18 + state.rng() * (LOGICAL_W - w - 36);
        let type = pickPlatformType(heightM);

        // Ensure dangerous or breakable platforms don't starve safe path
        state.platforms.push({
          x,
          y: nextY,
          w,
          h: 14,
          type,
          vx: type === 'moving' ? (state.rng() < 0.5 ? -1 : 1) * (65 + difficulty * 95) : 0,
          broken: false,
          fadeTimer: 0,
          used: false
        });

        // Guarantee companion safe platform if a dangerous one spawned
        if (type === 'dangerous' || type === 'breakable') {
          const safeX = (x + LOGICAL_W * 0.45) % (LOGICAL_W - w - 20) + 10;
          state.platforms.push({
            x: safeX,
            y: nextY - 12,
            w: w + 8,
            h: 14,
            type: 'normal',
            vx: 0,
            broken: false,
            fadeTimer: 0,
            used: false
          });
        }

        // Collectibles
        const coinChance = state.mode === 'coin' ? 0.68 : 0.36;
        if (type !== 'dangerous' && state.rng() < coinChance) {
          const cr = state.rng();
          const cType = cr < 0.1 ? 'token' : cr < 0.32 ? 'crystal' : 'coin';
          state.collectibles.push({
            x: x + w / 2,
            y: nextY - 24,
            r: cType === 'token' ? 12 : 10,
            type: cType,
            bob: state.rng() * Math.PI * 2
          });
        }

        // Power-up item
        if (type === 'normal' && state.rng() < 0.065) {
          const keys = Object.keys(POWERUP_META);
          const pType = keys[Math.floor(state.rng() * keys.length)];
          state.powerupItems.push({
            x: x + w / 2,
            y: nextY - 26,
            r: 13,
            type: pType,
            bob: state.rng() * Math.PI * 2
          });
        }

        // Obstacles
        if (heightM > 60 && nextY < state.nextObstacleY) {
          const obsTypes = ['drone', 'spike', 'laser', 'falling'];
          const oType = obsTypes[Math.floor(state.rng() * obsTypes.length)];
          state.obstacles.push({
            type: oType,
            x: 40 + state.rng() * (LOGICAL_W - 80),
            y: nextY - 45,
            w: oType === 'laser' ? 110 : 28,
            h: oType === 'laser' ? 10 : 28,
            vx: oType === 'drone' || oType === 'laser' ? (state.rng() < 0.5 ? -1 : 1) * (80 + difficulty * 90) : 0,
            vy: oType === 'falling' ? 140 + difficulty * 110 : 0,
            angle: 0
          });
          state.nextObstacleY = nextY - (290 - difficulty * 110);
        }

        state.highestPlatY = nextY;
      }
    }

    function resetRun(modeId = state.mode) {
      state.mode = modeId;
      state.rng = modeId === 'daily' ? makeSeededRng(`neon-bounce-${getTodayKey()}`) : Math.random;
      state.time = 0;
      state.modeTimer = modeId === 'time' ? 60 : modeId === 'coin' ? 45 : 0;
      state.cameraY = 0;
      state.startY = 640;
      state.maxHeightM = 0;
      state.score = 0;
      state.runCoins = 0;
      state.combo = 1;
      state.bounces = 0;
      state.springsUsed = 0;
      state.shake = 0;
      state.highestPlatY = 640;
      state.nextObstacleY = 180;
      state.goalCompleted = false;

      state.player = {
        x: LOGICAL_W / 2,
        y: 600,
        vx: 0,
        vy: BASE_JUMP_VY,
        r: 18,
        squash: 0,
        trail: []
      };

      Object.keys(state.powerups).forEach((k) => {
        state.powerups[k] = 0;
      });

      state.platforms = [
        { x: LOGICAL_W / 2 - 70, y: 640, w: 140, h: 16, type: 'normal', vx: 0, broken: false, fadeTimer: 0, used: false },
        { x: 40, y: 560, w: 96, h: 14, type: 'normal', vx: 0, broken: false, fadeTimer: 0, used: false },
        { x: 320, y: 490, w: 96, h: 14, type: 'normal', vx: 0, broken: false, fadeTimer: 0, used: false }
      ];
      state.highestPlatY = 490;
      state.collectibles = [];
      state.powerupItems = [];
      state.obstacles = [];
      state.particles = [];
      state.popups = [];

      generateUpTo(-400);
      updateHud();
    }

    function startRun(modeId = state.mode) {
      sound.ensureContext();
      sound.play('click');
      sound.startBgm();
      resetRun(modeId);
      state.screen = 'PLAYING';
      el.overlay.classList.add('hidden');
    }

    function finishRun(reason = 'FELL') {
      state.screen = 'GAMEOVER';
      sound.stopBgm();
      sound.play('gameover');

      save.coins += state.runCoins;
      if (state.score > save.bestScore) save.bestScore = state.score;
      if (state.maxHeightM > save.bestHeight) save.bestHeight = state.maxHeightM;

      if (state.mode === 'challenge' && state.maxHeightM >= 1000 && state.runCoins >= 25) {
        state.goalCompleted = true;
        save.coins += 120;
        unlockAchievement('challengeWin');
      }
      if (state.mode === 'daily' && state.maxHeightM >= 800 && save.dailyCompletedDate !== getTodayKey()) {
        state.goalCompleted = true;
        save.dailyCompletedDate = getTodayKey();
        save.coins += 100;
        unlockAchievement('dailyWin');
      }

      persistSave(save);
      updateHud();
      renderOverlay();

      if (typeof options.onGameOver === 'function') {
        options.onGameOver({
          score: state.score,
          height: state.maxHeightM,
          coins: state.runCoins,
          mode: state.mode,
          reason
        });
      }
    }

    function updateHud() {
      el.score.textContent = state.score.toLocaleString();
      el.height.textContent = `${state.maxHeightM}m`;
      el.best.textContent = `${Math.max(save.bestHeight, state.maxHeightM)}m`;
      el.coins.textContent = `${save.coins + state.runCoins}`;
      el.combo.textContent = `${state.combo}x`;

      const activePower = Object.entries(state.powerups).find(([, v]) => v > 0);
      if (state.mode === 'time' || state.mode === 'coin') {
        el.extraLabel.textContent = 'Time';
        el.power.textContent = `${Math.max(0, Math.ceil(state.modeTimer))}s`;
      } else if (activePower) {
        el.extraLabel.textContent = 'Power';
        el.power.textContent = `${POWERUP_META[activePower[0]].label} ${Math.ceil(activePower[1])}s`;
      } else {
        el.extraLabel.textContent = 'Power';
        el.power.textContent = 'NONE';
      }
    }

    function updateGame(dt) {
      if (state.screen !== 'PLAYING') return;

      state.time += dt;
      if (state.mode === 'time' || state.mode === 'coin') {
        state.modeTimer -= dt;
        if (state.modeTimer <= 0) {
          state.modeTimer = 0;
          finishRun('TIME_UP');
          return;
        }
      }

      // Active power-ups countdown
      Object.keys(state.powerups).forEach((k) => {
        if (state.powerups[k] > 0) {
          state.powerups[k] = Math.max(0, state.powerups[k] - dt);
        }
      });

      const slowFactor = state.powerups.slowmo > 0 ? 0.45 : 1;
      const scoreMult = (state.powerups.double > 0 ? 2 : 1) * state.combo;

      // Player steering
      const p = state.player;
      let moveDir = 0;
      if (state.keys.left) moveDir -= 1;
      if (state.keys.right) moveDir += 1;

      if (moveDir !== 0) {
        p.vx = moveDir * MOVE_SPEED;
      } else if (state.pointerActive && state.pointerSteerX !== null) {
        const diff = state.pointerSteerX - p.x;
        p.vx = Math.max(-MOVE_SPEED, Math.min(MOVE_SPEED, diff * 7.5));
      } else if (save.settings.mouseSteer && state.pointerSteerX !== null) {
        const diff = state.pointerSteerX - p.x;
        p.vx = Math.max(-MOVE_SPEED, Math.min(MOVE_SPEED, diff * 6.5));
      } else {
        p.vx *= Math.pow(0.001, dt);
      }

      p.x += p.vx * dt;
      if (p.x < -p.r) p.x = LOGICAL_W + p.r;
      if (p.x > LOGICAL_W + p.r) p.x = -p.r;

      if (state.powerups.jet > 0) {
        p.vy = -860;
        spawnParticles(p.x, p.y + p.r, '#f97316', 2, 90);
      } else {
        const grav = state.powerups.hover > 0 && p.vy > 0 ? GRAVITY * 0.25 : GRAVITY;
        p.vy += grav * dt;
      }

      const prevBottom = p.y + p.r;
      p.y += p.vy * dt;
      p.squash = Math.max(0, p.squash - dt * 4.5);

      // Trail
      p.trail.unshift({ x: p.x, y: p.y, alpha: 0.7 });
      if (p.trail.length > 10) p.trail.pop();

      // Update platforms & check landings
      for (let i = state.platforms.length - 1; i >= 0; i--) {
        const plat = state.platforms[i];
        if (plat.type === 'moving') {
          plat.x += plat.vx * dt * slowFactor;
          if (plat.x < 10) {
            plat.x = 10;
            plat.vx = Math.abs(plat.vx);
          } else if (plat.x + plat.w > LOGICAL_W - 10) {
            plat.x = LOGICAL_W - 10 - plat.w;
            plat.vx = -Math.abs(plat.vx);
          }
        }

        if (plat.type === 'disappearing' && plat.used) {
          plat.fadeTimer -= dt;
          if (plat.fadeTimer <= 0) plat.broken = true;
        }

        if (plat.broken) {
          state.platforms.splice(i, 1);
          continue;
        }

        if (
          p.vy > 0 &&
          prevBottom <= plat.y + 10 &&
          p.y + p.r >= plat.y &&
          p.x + p.r * 0.7 >= plat.x &&
          p.x - p.r * 0.7 <= plat.x + plat.w
        ) {
          if (plat.type === 'dangerous') {
            if (state.powerups.shield > 0 || state.powerups.jet > 0 || state.powerups.hover > 0) {
              if (state.powerups.shield > 0) {
                state.powerups.shield = 0;
                unlockAchievement('shieldSave');
                sound.play('shield');
              }
              p.vy = BASE_JUMP_VY;
              plat.broken = true;
              spawnParticles(p.x, plat.y, '#ef4444', 14, 210);
              addPopup(p.x, plat.y - 16, 'SHIELDED!', '#00f3ff');
            } else {
              state.shake = 0.35;
              spawnParticles(p.x, p.y, '#ef4444', 20, 240);
              finishRun('HAZARD');
              return;
            }
          } else if (plat.type === 'breakable') {
            plat.broken = true;
            p.vy = BASE_JUMP_VY * 0.96;
            sound.play('break');
            spawnParticles(plat.x + plat.w / 2, plat.y, '#f59e0b', 14, 180);
          } else if (plat.type === 'spring') {
            p.vy = SPRING_JUMP_VY;
            state.springsUsed++;
            sound.play('highBounce');
            state.shake = 0.14;
            spawnParticles(p.x, plat.y, '#22c55e', 16, 220);
            addPopup(p.x, plat.y - 18, 'SPRING!', '#22c55e');
          } else if (plat.type === 'boost') {
            p.vy = BOOST_JUMP_VY;
            state.springsUsed++;
            sound.play('highBounce');
            state.shake = 0.18;
            spawnParticles(p.x, plat.y, '#ec4899', 18, 250);
            addPopup(p.x, plat.y - 18, 'HYPER BOOST!', '#ec4899');
          } else {
            p.vy = BASE_JUMP_VY;
            sound.play('bounce');
            spawnParticles(p.x, plat.y, '#00f3ff', 7, 110);
            if (plat.type === 'disappearing' && !plat.used) {
              plat.used = true;
              plat.fadeTimer = 0.35;
            }
          }

          p.y = plat.y - p.r;
          p.squash = 1;
          state.bounces++;
          if (state.bounces % 4 === 0) {
            state.combo = Math.min(5, state.combo + 1);
          }
          if (state.springsUsed >= 5) unlockAchievement('spring10');
        }
      }

      // Camera follow
      const targetCam = p.y - LOGICAL_H * 0.42;
      if (targetCam < state.cameraY) {
        state.cameraY = targetCam;
      }

      // Height & score
      const curHeight = Math.max(0, Math.floor((state.startY - p.y) / 14));
      if (curHeight > state.maxHeightM) {
        const deltaH = curHeight - state.maxHeightM;
        state.maxHeightM = curHeight;
        state.score += deltaH * 2 * scoreMult;

        if (state.maxHeightM >= 100) unlockAchievement('h100');
        if (state.maxHeightM >= 500) unlockAchievement('h500');
        if (state.maxHeightM >= 1500) unlockAchievement('h1500');

        if (typeof options.onScoreChange === 'function') options.onScoreChange(state.score);
        if (typeof options.onHeightChange === 'function') options.onHeightChange(state.maxHeightM);
      }

      // Generate ahead & prune behind
      generateUpTo(state.cameraY - 420);
      const bottomLimit = state.cameraY + LOGICAL_H + 80;
      state.platforms = state.platforms.filter((pl) => pl.y < bottomLimit);
      state.collectibles = state.collectibles.filter((c) => c.y < bottomLimit);
      state.powerupItems = state.powerupItems.filter((pu) => pu.y < bottomLimit);
      state.obstacles = state.obstacles.filter((o) => o.y < bottomLimit);

      // Collectibles
      for (let i = state.collectibles.length - 1; i >= 0; i--) {
        const c = state.collectibles[i];
        c.bob += dt * 4;
        if (state.powerups.magnet > 0) {
          const dx = p.x - c.x;
          const dy = p.y - c.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 220 && dist > 1) {
            c.x += (dx / dist) * 340 * dt;
            c.y += (dy / dist) * 340 * dt;
          }
        }
        if (Math.hypot(p.x - c.x, p.y - c.y) < p.r + c.r + 4) {
          const coinGain = c.type === 'token' ? 10 : c.type === 'crystal' ? 3 : 1;
          const ptsGain = (c.type === 'token' ? 200 : c.type === 'crystal' ? 75 : 25) * scoreMult;
          state.runCoins += coinGain;
          state.score += ptsGain;
          sound.play(c.type === 'coin' ? 'coin' : 'crystal');
          spawnParticles(c.x, c.y, c.type === 'token' ? '#ec4899' : '#facc15', 10, 140);
          addPopup(c.x, c.y, `+${ptsGain}`, '#facc15');
          state.collectibles.splice(i, 1);
          if (state.runCoins >= 50) unlockAchievement('coins50');
        }
      }

      // Power-ups
      for (let i = state.powerupItems.length - 1; i >= 0; i--) {
        const item = state.powerupItems[i];
        item.bob += dt * 3.5;
        if (Math.hypot(p.x - item.x, p.y - item.y) < p.r + item.r + 4) {
          const meta = POWERUP_META[item.type];
          state.powerups[item.type] = meta.duration;
          state.score += 50 * scoreMult;
          sound.play('powerup');
          spawnParticles(item.x, item.y, meta.color, 16, 180);
          addPopup(item.x, item.y, meta.label, meta.color);
          state.powerupItems.splice(i, 1);
        }
      }

      // Obstacles
      for (let i = state.obstacles.length - 1; i >= 0; i--) {
        const o = state.obstacles[i];
        o.angle += dt * 3.5 * slowFactor;
        if (o.type === 'drone' || o.type === 'laser') {
          o.x += o.vx * dt * slowFactor;
          if (o.x < o.w / 2 + 12 || o.x > LOGICAL_W - o.w / 2 - 12) o.vx *= -1;
        } else if (o.type === 'falling') {
          if (o.y > state.cameraY - 40) {
            o.y += o.vy * dt * slowFactor;
          }
        }

        const hit =
          Math.abs(p.x - o.x) < o.w / 2 + p.r * 0.72 &&
          Math.abs(p.y - o.y) < o.h / 2 + p.r * 0.72;

        if (hit) {
          if (state.powerups.jet > 0) {
            state.obstacles.splice(i, 1);
            spawnParticles(o.x, o.y, '#f97316', 14, 200);
          } else if (state.powerups.shield > 0) {
            state.powerups.shield = 0;
            unlockAchievement('shieldSave');
            sound.play('shield');
            state.obstacles.splice(i, 1);
            spawnParticles(o.x, o.y, '#00f3ff', 16, 200);
            addPopup(p.x, p.y - 20, 'SHIELD SAVED!', '#00f3ff');
          } else {
            state.shake = 0.35;
            spawnParticles(p.x, p.y, '#ef4444', 22, 240);
            finishRun('OBSTACLE');
            return;
          }
        }
      }

      // Particles & popups
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pop = state.popups[i];
        pop.y -= 36 * dt;
        pop.life -= dt;
        if (pop.life <= 0) state.popups.splice(i, 1);
      }

      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

      // Fall check
      if (p.y - state.cameraY > LOGICAL_H + 36) {
        if (state.powerups.hover > 0) {
          p.vy = BASE_JUMP_VY * 1.05;
          state.powerups.hover = 0;
          addPopup(p.x, state.cameraY + LOGICAL_H - 40, 'HOVER SAVE!', '#22c55e');
        } else {
          sound.play('fall');
          finishRun('FELL');
          return;
        }
      }

      updateHud();
    }

    function drawCharacter(charDef, p) {
      const sx = p.x;
      const sy = p.y - state.cameraY;
      const scaleX = 1 + p.squash * 0.24;
      const scaleY = 1 - p.squash * 0.22;

      // Trail
      for (let i = p.trail.length - 1; i >= 0; i--) {
        const t = p.trail[i];
        const ratio = 1 - i / p.trail.length;
        ctx.beginPath();
        ctx.arc(t.x, t.y - state.cameraY, p.r * ratio * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = `${charDef.primary}${Math.floor(ratio * 65).toString(16).padStart(2, '0')}`;
        ctx.fill();
      }

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(scaleX, scaleY);

      if (state.powerups.shield > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 9, 0, Math.PI * 2);
        ctx.strokeStyle = '#00f3ff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      const grad = ctx.createRadialGradient(-5, -5, 3, 0, 0, p.r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, charDef.primary);
      grad.addColorStop(1, charDef.secondary);

      ctx.shadowColor = charDef.primary;
      ctx.shadowBlur = 16;
      ctx.fillStyle = grad;

      if (charDef.id === 'prism') {
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? p.r + 3 : p.r * 0.55;
          const ang = (Math.PI / 4) * k + state.time * 2;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (charDef.id === 'nova') {
        ctx.beginPath();
        ctx.moveTo(-12, -10);
        ctx.lineTo(-16, -24);
        ctx.lineTo(-4, -15);
        ctx.moveTo(12, -10);
        ctx.lineTo(16, -24);
        ctx.lineTo(4, -15);
        ctx.fillStyle = charDef.secondary;
        ctx.fill();
      } else if (charDef.id === 'pulse') {
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -p.r);
        ctx.lineTo(0, -p.r - 9);
        ctx.stroke();
      }

      // Cute cyber eyes
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#050714';
      const eyeY = p.vy < 0 ? -3 : 2;
      ctx.beginPath();
      ctx.arc(-6, eyeY, 2.8, 0, Math.PI * 2);
      ctx.arc(6, eyeY, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    function renderGame() {
      const w = el.canvas.width;
      const h = el.canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      const scale = Math.min(w / LOGICAL_W, h / LOGICAL_H);
      const offsetX = (w - LOGICAL_W * scale) / 2;
      const offsetY = (h - LOGICAL_H * scale) / 2;
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      if (state.shake > 0) {
        ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      }

      // Height-based background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      if (state.maxHeightM < 500) {
        bgGrad.addColorStop(0, '#09102e');
        bgGrad.addColorStop(1, '#040614');
      } else if (state.maxHeightM < 1500) {
        bgGrad.addColorStop(0, '#1e0b36');
        bgGrad.addColorStop(1, '#06081c');
      } else {
        bgGrad.addColorStop(0, '#2a092b');
        bgGrad.addColorStop(1, '#050616');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Clip arena
      ctx.beginPath();
      ctx.rect(0, 0, LOGICAL_W, LOGICAL_H);
      ctx.clip();

      // Parallax stars & faint neon grid
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.06)';
      ctx.lineWidth = 1;
      const gridOff = ((-state.cameraY * 0.4) % 48 + 48) % 48;
      for (let gx = 0; gx <= LOGICAL_W; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, LOGICAL_H);
        ctx.stroke();
      }
      for (let gy = gridOff; gy <= LOGICAL_H; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(LOGICAL_W, gy);
        ctx.stroke();
      }

      state.stars.forEach((st) => {
        const sy = ((st.y - state.cameraY * st.speed) % LOGICAL_H + LOGICAL_H) % LOGICAL_H;
        ctx.fillStyle = `rgba(226, 232, 240, ${st.alpha})`;
        ctx.beginPath();
        ctx.arc(st.x, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Platforms
      state.platforms.forEach((pl) => {
        const py = pl.y - state.cameraY;
        let color = '#00f3ff';
        if (pl.type === 'moving') color = '#3b82f6';
        else if (pl.type === 'breakable') color = '#f59e0b';
        else if (pl.type === 'spring') color = '#22c55e';
        else if (pl.type === 'disappearing') color = '#a855f7';
        else if (pl.type === 'boost') color = '#ec4899';
        else if (pl.type === 'dangerous') color = '#ef4444';

        ctx.save();
        if (pl.type === 'disappearing' && pl.used) {
          ctx.globalAlpha = Math.max(0.2, pl.fadeTimer / 0.35);
        }
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(pl.x, py, pl.w, pl.h, 7);
        ctx.fill();

        if (pl.type === 'spring') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(pl.x + pl.w * 0.35, py - 5, pl.w * 0.3, 5);
        } else if (pl.type === 'dangerous') {
          ctx.fillStyle = '#fca5a5';
          for (let sx = pl.x + 8; sx < pl.x + pl.w - 6; sx += 14) {
            ctx.beginPath();
            ctx.moveTo(sx - 4, py);
            ctx.lineTo(sx, py - 7);
            ctx.lineTo(sx + 4, py);
            ctx.fill();
          }
        }
        ctx.restore();
      });

      // Collectibles
      state.collectibles.forEach((c) => {
        const cy = c.y - state.cameraY + Math.sin(c.bob) * 4;
        ctx.save();
        const col = c.type === 'token' ? '#ec4899' : c.type === 'crystal' ? '#38bdf8' : '#facc15';
        ctx.shadowColor = col;
        ctx.shadowBlur = 12;
        ctx.fillStyle = col;
        ctx.beginPath();
        if (c.type === 'crystal') {
          ctx.moveTo(c.x, cy - c.r);
          ctx.lineTo(c.x + c.r * 0.8, cy);
          ctx.lineTo(c.x, cy + c.r);
          ctx.lineTo(c.x - c.r * 0.8, cy);
          ctx.closePath();
        } else {
          ctx.arc(c.x, cy, c.r, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      });

      // Power-ups
      state.powerupItems.forEach((pu) => {
        const py = pu.y - state.cameraY + Math.sin(pu.bob) * 4;
        const meta = POWERUP_META[pu.type];
        ctx.save();
        ctx.shadowColor = meta.color;
        ctx.shadowBlur = 14;
        ctx.strokeStyle = meta.color;
        ctx.fillStyle = 'rgba(10, 15, 36, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pu.x, py, pu.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.label[0], pu.x, py);
        ctx.restore();
      });

      // Obstacles
      state.obstacles.forEach((o) => {
        const oy = o.y - state.cameraY;
        ctx.save();
        ctx.translate(o.x, oy);
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 14;
        if (o.type === 'laser') {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-o.w / 2, -o.h / 2, o.w, o.h);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-o.w / 2, -2, o.w, 4);
        } else {
          ctx.rotate(o.angle);
          ctx.fillStyle = o.type === 'drone' ? '#f43f5e' : '#ef4444';
          ctx.beginPath();
          ctx.moveTo(0, -15);
          ctx.lineTo(15, 0);
          ctx.lineTo(0, 15);
          ctx.lineTo(-15, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      });

      // Particles
      state.particles.forEach((pt) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y - state.cameraY, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Player
      const charDef = CHARACTERS.find((c) => c.id === save.selectedChar) || CHARACTERS[0];
      drawCharacter(charDef, state.player);

      // Popups
      state.popups.forEach((pop) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.fillStyle = pop.color;
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pop.text, pop.x, pop.y - state.cameraY);
        ctx.restore();
      });

      ctx.restore();
    }

    function renderOverlay() {
      const m = el.modal;
      if (state.screen === 'PLAYING') {
        el.overlay.classList.add('hidden');
        return;
      }
      el.overlay.classList.remove('hidden');

      if (state.screen === 'MENU') {
        const curMode = MODES.find((x) => x.id === state.mode) || MODES[0];
        const curChar = CHARACTERS.find((x) => x.id === save.selectedChar) || CHARACTERS[0];
        m.innerHTML = `
          <h1 class="neon-bounce-modal-title">NEON BOUNCE</h1>
          <p class="neon-bounce-modal-sub">Sky Jumper • Bounce automatically, wrap across screen edges, dodge cyber hazards & climb forever.</p>
          <div class="neon-bounce-summary-grid">
            <div class="neon-bounce-summary-item"><span>Mode</span><strong>${curMode.name}</strong></div>
            <div class="neon-bounce-summary-item"><span>Jumper</span><strong>${curChar.name}</strong></div>
            <div class="neon-bounce-summary-item"><span>Best Height</span><strong>${save.bestHeight}m</strong></div>
            <div class="neon-bounce-summary-item"><span>Coin Bank</span><strong>${save.coins}</strong></div>
          </div>
          <div class="neon-bounce-btn-row">
            <button type="button" class="neon-bounce-btn primary" data-nb-act="play">▶ START CLIMB</button>
          </div>
          <div class="neon-bounce-btn-row">
            <button type="button" class="neon-bounce-btn" data-nb-act="modes">Modes</button>
            <button type="button" class="neon-bounce-btn" data-nb-act="chars">Characters</button>
            <button type="button" class="neon-bounce-btn" data-nb-act="achievements">Achievements</button>
            <button type="button" class="neon-bounce-btn" data-nb-act="settings">Settings</button>
          </div>
        `;
      } else if (state.screen === 'MODES') {
        m.innerHTML = `
          <h2 class="neon-bounce-modal-title">SELECT MODE</h2>
          <div class="neon-bounce-grid">
            ${MODES.map((md) => `
              <button type="button" class="neon-bounce-card ${state.mode === md.id ? 'selected' : ''}" data-nb-mode="${md.id}">
                <div class="neon-bounce-card-head">
                  <span>${md.name}</span>
                  <span>${state.mode === md.id ? '✓' : ''}</span>
                </div>
                <div class="neon-bounce-card-desc">${md.desc}</div>
              </button>
            `).join('')}
          </div>
          <div class="neon-bounce-btn-row">
            <button type="button" class="neon-bounce-btn primary" data-nb-act="play">▶ PLAY SELECTED</button>
            <button type="button" class="neon-bounce-btn" data-nb-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'CHARS') {
        m.innerHTML = `
          <h2 class="neon-bounce-modal-title">JUMPERS (${save.coins} Coins)</h2>
          <div class="neon-bounce-grid">
            ${CHARACTERS.map((ch) => {
              const unlocked = save.unlockedChars.includes(ch.id);
              const selected = save.selectedChar === ch.id;
              return `
                <button type="button" class="neon-bounce-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-nb-char="${ch.id}">
                  <div class="neon-bounce-card-head">
                    <span style="color:${ch.primary}">${ch.name}</span>
                    <span>${selected ? 'EQUIPPED' : unlocked ? 'OWNED' : `🪙 ${ch.cost}`}</span>
                  </div>
                  <div class="neon-bounce-card-desc">${ch.desc}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="neon-bounce-btn-row">
            <button type="button" class="neon-bounce-btn" data-nb-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'ACHIEVEMENTS') {
        m.innerHTML = `
          <h2 class="neon-bounce-modal-title">ACHIEVEMENTS (${save.achievements.length}/${ACHIEVEMENTS.length})</h2>
          <div class="neon-bounce-grid">
            ${ACHIEVEMENTS.map((a) => {
              const done = save.achievements.includes(a.id);
              return `
                <div class="neon-bounce-card ${done ? 'selected' : 'locked'}">
                  <div class="neon-bounce-card-head">
                    <span>${done ? '🏆' : '🔒'} ${a.name}</span>
                  </div>
                  <div class="neon-bounce-card-desc">${a.desc}</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="neon-bounce-btn-row">
            <button type="button" class="neon-bounce-btn" data-nb-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-bounce-modal-title">SETTINGS</h2>
          <div class="neon-bounce-setting-row">
            <span>Sound Effects</span>
            <button type="button" class="neon-bounce-btn" data-nb-set="sfx">${save.settings.sfx ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-bounce-setting-row">
            <span>Synth Music</span>
            <button type="button" class="neon-bounce-btn" data-nb-set="music">${save.settings.music ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-bounce-setting-row">
            <span>Master Volume</span>
            <input type="range" min="0" max="100" value="${Math.round(save.settings.volume * 100)}" class="neon-bounce-range" data-nb-vol />
          </div>
          <div class="neon-bounce-setting-row">
            <span>Mouse Hover Steering</span>
            <button type="button" class="neon-bounce-btn" data-nb-set="mouse">${save.settings.mouseSteer ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-bounce-btn-row">
            <button type="button" class="neon-bounce-btn" data-nb-act="menu">Done</button>
          </div>
        `;
      } else if (state.screen === 'PAUSED') {
        m.innerHTML = `
          <h2 class="neon-bounce-modal-title">PAUSED</h2>
          <p class="neon-bounce-modal-sub">Current Height: ${state.maxHeightM}m • Score: ${state.score.toLocaleString()}</p>
          <div class="neon-bounce-btn-row">
            <button type="button" class="neon-bounce-btn primary" data-nb-act="resume">▶ RESUME</button>
            <button type="button" class="neon-bounce-btn" data-nb-act="restart">↻ RESTART</button>
            <button type="button" class="neon-bounce-btn" data-nb-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'GAMEOVER') {
        m.innerHTML = `
          <h2 class="neon-bounce-modal-title">${state.goalCompleted ? 'MISSION CLEAR!' : 'SIGNAL LOST'}</h2>
          <p class="neon-bounce-modal-sub">${state.goalCompleted ? 'Objective completed! Bonus coins awarded.' : 'Your jumper fell out of the neon grid.'}</p>
          <div class="neon-bounce-summary-grid">
            <div class="neon-bounce-summary-item"><span>Final Score</span><strong>${state.score.toLocaleString()}</strong></div>
            <div class="neon-bounce-summary-item"><span>Height Reached</span><strong>${state.maxHeightM}m</strong></div>
            <div class="neon-bounce-summary-item"><span>Best Height</span><strong>${save.bestHeight}m</strong></div>
            <div class="neon-bounce-summary-item"><span>Coins Earned</span><strong>+${state.runCoins}</strong></div>
          </div>
          <div class="neon-bounce-btn-row">
            <button type="button" class="neon-bounce-btn primary" data-nb-act="restart">↻ PLAY AGAIN</button>
            <button type="button" class="neon-bounce-btn" data-nb-act="chars">Jumpers</button>
            <button type="button" class="neon-bounce-btn" data-nb-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    // Event bindings
    function handleHeaderClick(e) {
      const btn = e.target.closest('[data-nb]');
      if (!btn) return;
      const action = btn.getAttribute('data-nb');
      if (action === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (action === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        if (!save.settings.sfx) sound.stopBgm();
        else if (state.screen === 'PLAYING' && save.settings.music) sound.startBgm();
        persistSave(save);
      } else if (action === 'pause') {
        if (state.screen === 'PLAYING') pause();
        else if (state.screen === 'PAUSED') resume();
      } else if (action === 'restart') {
        startRun(state.mode);
      } else if (action === 'settings') {
        if (state.screen === 'PLAYING') state.screen = 'PAUSED';
        state.screen = 'SETTINGS';
        renderOverlay();
      }
    }

    function handleModalClick(e) {
      const actBtn = e.target.closest('[data-nb-act]');
      if (actBtn) {
        const act = actBtn.getAttribute('data-nb-act');
        sound.play('click');
        if (act === 'play' || act === 'restart') startRun(state.mode);
        else if (act === 'resume') resume();
        else if (act === 'menu') {
          state.screen = 'MENU';
          renderOverlay();
        } else if (act === 'modes') {
          state.screen = 'MODES';
          renderOverlay();
        } else if (act === 'chars') {
          state.screen = 'CHARS';
          renderOverlay();
        } else if (act === 'achievements') {
          state.screen = 'ACHIEVEMENTS';
          renderOverlay();
        } else if (act === 'settings') {
          state.screen = 'SETTINGS';
          renderOverlay();
        }
        return;
      }

      const modeBtn = e.target.closest('[data-nb-mode]');
      if (modeBtn) {
        state.mode = modeBtn.getAttribute('data-nb-mode');
        sound.play('click');
        renderOverlay();
        return;
      }

      const charBtn = e.target.closest('[data-nb-char]');
      if (charBtn) {
        const id = charBtn.getAttribute('data-nb-char');
        const ch = CHARACTERS.find((c) => c.id === id);
        if (!ch) return;
        if (save.unlockedChars.includes(id)) {
          save.selectedChar = id;
          sound.play('click');
        } else if (save.coins >= ch.cost) {
          save.coins -= ch.cost;
          save.unlockedChars.push(id);
          save.selectedChar = id;
          sound.play('powerup');
        } else {
          sound.play('shield');
        }
        persistSave(save);
        updateHud();
        renderOverlay();
        return;
      }

      const setBtn = e.target.closest('[data-nb-set]');
      if (setBtn) {
        const key = setBtn.getAttribute('data-nb-set');
        if (key === 'sfx') {
          save.settings.sfx = !save.settings.sfx;
          el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        } else if (key === 'music') {
          save.settings.music = !save.settings.music;
          if (!save.settings.music) sound.stopBgm();
        } else if (key === 'mouse') {
          save.settings.mouseSteer = !save.settings.mouseSteer;
        }
        persistSave(save);
        renderOverlay();
      }
    }

    function handleModalInput(e) {
      if (e.target.matches('[data-nb-vol]')) {
        save.settings.volume = Number(e.target.value) / 100;
        persistSave(save);
      }
    }

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = true;
      if (e.key === 'Escape') {
        if (state.screen === 'PLAYING') pause();
        else if (state.screen === 'PAUSED') resume();
      }
    }

    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = false;
    }

    function updatePointerCoords(clientX) {
      const rect = el.canvas.getBoundingClientRect();
      const normX = ((clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W;
      state.pointerSteerX = Math.max(0, Math.min(LOGICAL_W, normX));
    }

    function onCanvasPointerDown(e) {
      state.pointerActive = true;
      updatePointerCoords(e.clientX);
    }
    function onCanvasPointerMove(e) {
      if (state.pointerActive || save.settings.mouseSteer) {
        updatePointerCoords(e.clientX);
      }
    }
    function onCanvasPointerUp() {
      state.pointerActive = false;
    }

    function bindHoldButton(btn, keyName) {
      const start = (e) => {
        e.preventDefault();
        state.keys[keyName] = true;
        btn.classList.add('active');
      };
      const end = (e) => {
        e.preventDefault();
        state.keys[keyName] = false;
        btn.classList.remove('active');
      };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointercancel', end);
      btn.addEventListener('pointerleave', end);
    }

    bindHoldButton(el.leftBtn, 'left');
    bindHoldButton(el.rightBtn, 'right');

    container.querySelector('.neon-bounce-header').addEventListener('click', handleHeaderClick);
    el.modal.addEventListener('click', handleModalClick);
    el.modal.addEventListener('input', handleModalInput);
    el.canvas.addEventListener('pointerdown', onCanvasPointerDown);
    el.canvas.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;

      updateGame(dt);
      renderGame();
      state.rafId = requestAnimationFrame(loop);
    }

    function start() {
      startRun(state.mode);
    }

    function pause() {
      if (state.screen === 'PLAYING') {
        state.screen = 'PAUSED';
        sound.stopBgm();
        renderOverlay();
      }
    }

    function resume() {
      if (state.screen === 'PAUSED') {
        state.screen = 'PLAYING';
        sound.startBgm();
        el.overlay.classList.add('hidden');
      }
    }

    function restart() {
      startRun(state.mode);
    }

    function destroy() {
      state.destroyed = true;
      cancelAnimationFrame(state.rafId);
      sound.stopBgm();
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointerup', onCanvasPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      container.innerHTML = '';
    }

    resetRun('endless');
    renderOverlay();
    state.rafId = requestAnimationFrame(loop);

    return { start, pause, resume, restart, destroy };
  }

  global.createNeonBounceGame = createNeonBounceGame;
})(window);
