/* ==========================================================================
   PULSE BREAKER – BRICK CHAOS
   HTML5 Canvas Physics Engine, 10+ Levels, 9 Power-Ups, Audio & Public API
   ========================================================================== */

const W = 800;
const H = 600;
const STORAGE_KEY = "pulse_breaker_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  READY: "READY",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  GAME_OVER: "GAME_OVER"
};

const BLOCK_TYPES = {
  1: { name: "standard", hp: 1, pts: 10, color: "#00f3ff" },
  2: { name: "strong", hp: 2, pts: 25, color: "#b026ff" },
  3: { name: "armored", hp: 3, pts: 40, color: "#94a3b8" },
  4: { name: "moving", hp: 1, pts: 30, color: "#3b82f6" },
  5: { name: "explosive", hp: 1, pts: 50, color: "#ff2a85" },
  6: { name: "bonus", hp: 1, pts: 100, color: "#fbbf24" },
  9: { name: "steel", hp: 999, pts: 0, color: "#475569" }
};

const POWERUP_DEFS = [
  { id: "MULTI", label: "MULTI-BALL", short: "MUL", color: "#00f3ff", duration: 0 },
  { id: "EXPAND", label: "EXPAND", short: "EXP", color: "#10b981", duration: 10 },
  { id: "LASER", label: "LASER PADDLE", short: "LSR", color: "#ff2a85", duration: 9 },
  { id: "SLOW", label: "SLOW BALL", short: "SLW", color: "#a855f7", duration: 8 },
  { id: "FIREBALL", label: "FIREBALL", short: "FIR", color: "#f97316", duration: 7 },
  { id: "SHIELD", label: "SHIELD", short: "SHD", color: "#38bdf8", duration: 0 },
  { id: "MAGNET", label: "MAGNET", short: "MAG", color: "#fde047", duration: 11 },
  { id: "SCORE2X", label: "2X SCORE", short: "2X", color: "#00ff88", duration: 10 },
  { id: "LIFE", label: "+1 LIFE", short: "+HP", color: "#fb7185", duration: 0 }
];

// 10 handcrafted level layouts (10 cols x 6 rows)
const LEVEL_LAYOUTS = [
  [
    [1,1,1,1,1,1,1,1,1,1],
    [1,1,2,1,6,6,1,2,1,1],
    [1,1,1,1,1,1,1,1,1,1],
    [0,1,1,5,1,1,5,1,1,0]
  ],
  [
    [2,2,1,1,6,6,1,1,2,2],
    [1,1,2,2,1,1,2,2,1,1],
    [1,5,1,1,2,2,1,1,5,1],
    [1,1,1,1,1,1,1,1,1,1]
  ],
  [
    [3,1,2,1,6,6,1,2,1,3],
    [1,4,4,1,2,2,1,4,4,1],
    [1,1,5,1,1,1,1,5,1,1],
    [2,1,1,2,1,1,2,1,1,2]
  ],
  [
    [2,3,2,1,6,6,1,2,3,2],
    [1,2,5,2,1,1,2,5,2,1],
    [4,1,1,4,1,1,4,1,1,4],
    [9,0,1,1,2,2,1,1,0,9]
  ],
  [
    [6,6,6,6,6,6,6,6,6,6],
    [1,6,1,6,5,5,6,1,6,1],
    [6,1,6,1,6,6,1,6,1,6],
    [1,1,1,1,1,1,1,1,1,1]
  ],
  [
    [3,3,2,2,6,6,2,2,3,3],
    [2,5,2,4,1,1,4,2,5,2],
    [1,1,2,1,3,3,1,2,1,1],
    [1,9,0,1,1,1,1,0,9,1]
  ],
  [
    [4,2,4,2,6,6,2,4,2,4],
    [2,3,5,2,1,1,2,5,3,2],
    [1,2,1,3,2,2,3,1,2,1],
    [1,1,0,9,1,1,9,0,1,1]
  ],
  [
    [3,6,3,2,5,5,2,3,6,3],
    [2,2,4,4,2,2,4,4,2,2],
    [1,5,2,1,3,3,1,2,5,1],
    [2,1,1,0,9,9,0,1,1,2]
  ],
  [
    [3,3,5,3,6,6,3,5,3,3],
    [4,2,2,4,2,2,4,2,2,4],
    [2,5,3,2,1,1,2,3,5,2],
    [9,1,1,1,0,0,1,1,1,9]
  ],
  [
    [6,3,6,3,5,5,3,6,3,6],
    [3,4,3,4,3,3,4,3,4,3],
    [2,5,2,5,2,2,5,2,5,2],
    [1,2,9,1,6,6,1,9,2,1]
  ]
];

class StorageManager {
  constructor() {
    this.data = this.load();
  }

  _defaults() {
    return {
      bestScore: 0,
      highestLevel: 1,
      totalBlocks: 0,
      soundEnabled: true,
      volume: 0.75
    };
  }

  load() {
    const def = this._defaults();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const p = JSON.parse(raw);
      if (!p || typeof p !== "object") return def;
      const num = (v, fb, min = 0) => (Number.isFinite(Number(v)) && Number(v) >= min ? Math.floor(Number(v)) : fb);
      const vol = Number(p.volume);
      return {
        bestScore: num(p.bestScore, 0),
        highestLevel: num(p.highestLevel, 1, 1),
        totalBlocks: num(p.totalBlocks, 0),
        soundEnabled: typeof p.soundEnabled === "boolean" ? p.soundEnabled : true,
        volume: Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.75
      };
    } catch {
      return def;
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore
    }
  }

  record({ score, level, blocks }) {
    if (score > this.data.bestScore) this.data.bestScore = score;
    if (level > this.data.highestLevel) this.data.highestLevel = level;
    this.data.totalBlocks += blocks;
    this.save();
  }
}

class AudioManager {
  constructor(enabled = true, volume = 0.75) {
    this.enabled = Boolean(enabled);
    this.volume = volume;
    this.ctx = null;
    this.lastPlayed = {};
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled && this.ctx?.state === "running") this.ctx.suspend().catch(() => {});
    else if (this.enabled && this.ctx?.state === "suspended") this.ctx.resume().catch(() => {});
  }

  setVolume(vol) {
    this.volume = Math.min(1, Math.max(0, Number(vol) || 0));
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }

  tone({ key = "sfx", minGap = 35, freq = 440, endFreq = null, duration = 0.09, type = "sine", gain = 0.11, delay = 0 }) {
    if (!this.enabled || this.volume <= 0) return;
    const nowMs = performance.now();
    if (this.lastPlayed[key] && nowMs - this.lastPlayed[key] < minGap) return;
    this.lastPlayed[key] = nowMs;

    this.unlock();
    if (!this.ctx || this.ctx.state !== "running") return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const vol = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    vol.gain.setValueAtTime(0.001, now);
    vol.gain.linearRampToValueAtTime(Math.max(0.001, gain * this.volume), now + 0.01);
    vol.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(vol);
    vol.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  click() { this.tone({ key: "clk", freq: 600, endFreq: 840, duration: 0.05, type: "triangle", gain: 0.08 }); }
  bounce() { this.tone({ key: "bnc", minGap: 35, freq: 380, endFreq: 480, duration: 0.05, gain: 0.08 }); }
  hit() { this.tone({ key: "hit", minGap: 35, freq: 520, endFreq: 340, duration: 0.06, type: "triangle", gain: 0.08 }); }
  destroyBrick() { this.tone({ key: "brk", minGap: 35, freq: 680, endFreq: 980, duration: 0.08, gain: 0.1 }); }
  explosion() { this.tone({ key: "exp", minGap: 50, freq: 180, endFreq: 45, duration: 0.2, type: "sawtooth", gain: 0.13 }); }
  powerup() { this.tone({ key: "pwr", freq: 540, endFreq: 1080, duration: 0.13, gain: 0.11 }); }
  laser() { this.tone({ key: "lsr", minGap: 85, freq: 820, endFreq: 320, duration: 0.06, type: "triangle", gain: 0.06 }); }
  lifeLost() { this.tone({ key: "lost", freq: 240, endFreq: 80, duration: 0.24, type: "sawtooth", gain: 0.14 }); }
  levelClear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone({ key: `lc${i}`, minGap: 10, freq: f, duration: 0.13, type: "triangle", gain: 0.1, delay: i * 0.07 });
    });
  }
  gameover() {
    this.tone({ key: "go1", freq: 260, endFreq: 85, duration: 0.28, type: "sawtooth", gain: 0.15 });
    this.tone({ key: "go2", freq: 170, endFreq: 55, duration: 0.34, type: "square", gain: 0.11, delay: 0.16 });
  }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

class ParticleSystem {
  constructor(size = 200) {
    this.pool = Array.from({ length: size }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 2, color: "#00f3ff"
    }));
    this.popups = [];
  }

  reset() {
    for (const p of this.pool) p.active = false;
    this.popups.length = 0;
  }

  burst(x, y, color = "#00f3ff", count = 12, speed = 150) {
    let n = 0;
    for (const p of this.pool) {
      if (p.active) continue;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.3 + Math.random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd;
      p.maxLife = 0.28 + Math.random() * 0.32;
      p.life = p.maxLife;
      p.size = 2 + Math.random() * 2.5;
      p.color = color;
      if (++n >= count) break;
    }
  }

  popup(x, y, text, color = "#fbbf24") {
    this.popups.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].life -= dt;
      this.popups[i].y -= 28 * dt;
      if (this.popups[i].life <= 0) this.popups.splice(i, 1);
    }
  }
}

export class PulseBreakerGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.volume);
    this.particles = new ParticleSystem(200);

    this.stars = Array.from({ length: 55 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      size: 1 + Math.random() * 1.6,
      alpha: 0.2 + Math.random() * 0.5
    }));

    this.score = 0;
    this.level = 1;
    this.lives = 3;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.blocksDestroyed = 0;
    this.levelBlocksDestroyed = 0;

    this.paddle = { x: W / 2, y: H - 36, baseW: 112, w: 112, h: 14, speed: 540 };
    this.powerUps = { EXPAND: 0, LASER: 0, SLOW: 0, FIREBALL: 0, SHIELD: false, MAGNET: 0, SCORE2X: 0 };
    this.laserCooldown = 0;

    this.balls = [];
    this.bricks = [];
    this.fallingPowerUps = [];
    this.lasers = [];
    this.keys = { left: false, right: false };

    this.rafId = null;
    this.lastTime = 0;
    this.destroyed = false;

    this._buildUI();
    this._bindEvents();
    this._syncSoundUI();
    this._resetGame();
    this._setState(GAME_STATES.MAIN_MENU);
    this._startLoop();
  }

  _buildUI() {
    this.container.innerHTML = `
      <div class="pulse-breaker-app">
        <header class="pulse-breaker-header">
          <div class="pulse-breaker-brand-group">
            <button type="button" class="pulse-breaker-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="pulse-breaker-logo-wrap">
              <h1 class="pulse-breaker-logo">PULSE <span class="pulse-breaker-logo-accent">BREAKER</span></h1>
              <p class="pulse-breaker-subtitle">BRICK CHAOS</p>
            </div>
          </div>
          <div class="pulse-breaker-header-actions">
            <button type="button" class="pulse-breaker-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Mute (M)">
              <span aria-hidden="true">&#128266;</span>
              <span class="pulse-breaker-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="pulse-breaker-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (P)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="pulse-breaker-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="pulse-breaker-icon-btn" data-action="fullscreen" aria-label="Toggle Fullscreen" title="Fullscreen">
              <span aria-hidden="true">&#x26F6;</span>
            </button>
            <button type="button" class="pulse-breaker-icon-btn" data-action="restart" aria-label="Restart Game" title="Restart Game" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="pulse-breaker-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="pulse-breaker-hud" aria-label="Game HUD">
          <div class="pulse-breaker-stat"><span class="pulse-breaker-stat-label">Score</span><span class="pulse-breaker-stat-val" data-el="hud-score">0</span></div>
          <div class="pulse-breaker-stat"><span class="pulse-breaker-stat-label">Best</span><span class="pulse-breaker-stat-val pulse-breaker-stat-val--purple" data-el="hud-best">0</span></div>
          <div class="pulse-breaker-stat"><span class="pulse-breaker-stat-label">Level</span><span class="pulse-breaker-stat-val pulse-breaker-stat-val--amber" data-el="hud-level">1</span></div>
          <div class="pulse-breaker-stat"><span class="pulse-breaker-stat-label">Lives</span><span class="pulse-breaker-stat-val pulse-breaker-stat-val--pink" data-el="hud-lives">3</span></div>
          <div class="pulse-breaker-stat"><span class="pulse-breaker-stat-label">Combo</span><span class="pulse-breaker-stat-val pulse-breaker-stat-val--green" data-el="hud-combo">1x</span></div>
          <div class="pulse-breaker-stat"><span class="pulse-breaker-stat-label">Bricks</span><span class="pulse-breaker-stat-val" data-el="hud-bricks">0</span></div>
        </section>

        <div class="pulse-breaker-powerups" data-el="power-bar" aria-live="polite"></div>

        <main class="pulse-breaker-stage-wrap">
          <div class="pulse-breaker-stage" data-el="stage">
            <canvas class="pulse-breaker-canvas" data-el="canvas" aria-label="Pulse Breaker Arena"></canvas>
            <div class="pulse-breaker-banner pulse-breaker-hidden" data-el="banner">LEVEL 1</div>

            <!-- MAIN MENU -->
            <section class="pulse-breaker-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="pulse-breaker-modal">
                <p class="pulse-breaker-tag">SMASH. BOUNCE. DOMINATE.</p>
                <h2 class="pulse-breaker-title">PULSE BREAKER</h2>
                <p class="pulse-breaker-desc">Shatter neon brick formations, catch 9 power-ups, trigger multi-ball chaos, and conquer 10+ levels.</p>
                <div class="pulse-breaker-best-pill">BEST SCORE: <span data-el="menu-best">0</span></div>
                <div class="pulse-breaker-btn-stack">
                  <button type="button" class="pulse-breaker-btn pulse-breaker-btn--primary" data-action="start">PLAY</button>
                  <div class="pulse-breaker-btn-row">
                    <button type="button" class="pulse-breaker-btn pulse-breaker-btn--secondary" data-action="howto">INSTRUCTIONS</button>
                    <button type="button" class="pulse-breaker-btn pulse-breaker-btn--secondary" data-action="sound">
                      <span data-el="menu-sound-label">SOUND: ON</span>
                    </button>
                  </div>
                </div>
                <div class="pulse-breaker-volume-row">
                  <label for="pb-vol">Volume</label>
                  <input id="pb-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
              </div>
            </section>

            <!-- INSTRUCTIONS -->
            <section class="pulse-breaker-overlay" data-el="overlay-howto" hidden aria-label="Instructions">
              <div class="pulse-breaker-modal">
                <p class="pulse-breaker-tag">ARENA BRIEFING</p>
                <h2 class="pulse-breaker-title">INSTRUCTIONS</h2>
                <div class="pulse-breaker-howto">
                  <div><strong>Desktop:</strong> Move paddle with Mouse or <strong>A/D</strong> / <strong>&larr;/&rarr;</strong>. Press <strong>Space</strong> to launch ball. <strong>P</strong> Pause, <strong>M</strong> Mute.</div>
                  <div><strong>Mobile:</strong> Touch &amp; drag paddle; tap arena or <strong>LAUNCH BALL</strong> button below.</div>
                  <div><strong>Blocks:</strong> Standard (+10), Strong (+25), Armored (+40), Moving (+30), Explosive (+50), Bonus (+100), and Steel obstacles.</div>
                  <div><strong>Power-Ups:</strong> Multi-Ball, Expand, Laser, Slow, Fireball, Shield, Magnet, 2X Score, Extra Life.</div>
                </div>
                <button type="button" class="pulse-breaker-btn pulse-breaker-btn--primary" data-action="close-howto">BACK TO MENU</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="pulse-breaker-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="pulse-breaker-modal">
                <p class="pulse-breaker-tag">SIMULATION HALTED</p>
                <h2 class="pulse-breaker-title">PAUSED</h2>
                <div class="pulse-breaker-btn-stack">
                  <button type="button" class="pulse-breaker-btn pulse-breaker-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="pulse-breaker-btn pulse-breaker-btn--secondary" data-action="restart-level">RESTART LEVEL</button>
                  <button type="button" class="pulse-breaker-btn pulse-breaker-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- LEVEL COMPLETE -->
            <section class="pulse-breaker-overlay" data-el="overlay-level" hidden aria-label="Level Complete">
              <div class="pulse-breaker-modal">
                <p class="pulse-breaker-tag">SECTOR CLEARED</p>
                <h2 class="pulse-breaker-title">LEVEL COMPLETE!</h2>
                <div class="pulse-breaker-go-grid">
                  <div class="pulse-breaker-go-box"><span class="pulse-breaker-go-label">Current Score</span><span class="pulse-breaker-go-val" data-el="lc-score">0</span></div>
                  <div class="pulse-breaker-go-box"><span class="pulse-breaker-go-label">Bricks Cleared</span><span class="pulse-breaker-go-val" data-el="lc-bricks">0</span></div>
                </div>
                <button type="button" class="pulse-breaker-btn pulse-breaker-btn--primary" data-action="next-level">NEXT LEVEL</button>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="pulse-breaker-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="pulse-breaker-modal">
                <p class="pulse-breaker-tag pulse-breaker-tag--danger">PADDLE OFFLINE</p>
                <h2 class="pulse-breaker-title">GAME OVER</h2>
                <div class="pulse-breaker-go-grid">
                  <div class="pulse-breaker-go-box"><span class="pulse-breaker-go-label">Final Score</span><span class="pulse-breaker-go-val" data-el="go-score">0</span></div>
                  <div class="pulse-breaker-go-box"><span class="pulse-breaker-go-label">Best Score</span><span class="pulse-breaker-go-val" data-el="go-best">0</span></div>
                  <div class="pulse-breaker-go-box"><span class="pulse-breaker-go-label">Levels Reached</span><span class="pulse-breaker-go-val" data-el="go-level">1</span></div>
                  <div class="pulse-breaker-go-box"><span class="pulse-breaker-go-label">Bricks Destroyed</span><span class="pulse-breaker-go-val" data-el="go-bricks">0</span></div>
                </div>
                <div class="pulse-breaker-btn-stack">
                  <button type="button" class="pulse-breaker-btn pulse-breaker-btn--primary" data-action="restart">RESTART</button>
                  <button type="button" class="pulse-breaker-btn pulse-breaker-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="pulse-breaker-action-bar">
            <button type="button" class="pulse-breaker-launch-btn" data-action="launch" disabled>
              LAUNCH BALL [SPACE]
            </button>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".pulse-breaker-app");
    this.els = {};
    this.root.querySelectorAll("[data-el]").forEach((el) => {
      this.els[el.getAttribute("data-el")] = el;
    });
    this.els.pauseBtn = this.root.querySelector('[data-action="pause"]');
    this.els.restartBtn = this.root.querySelector('[data-action="restart"]');
    this.els.launchBtn = this.root.querySelector('[data-action="launch"]');
    this.els.soundBtns = this.root.querySelectorAll('[data-action="sound"]');
    this.ctx = this.els.canvas.getContext("2d");
  }

  _bindEvents() {
    this._onClick = (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const act = btn.getAttribute("data-action");
      if (act === "start") this.start();
      else if (act === "pause") this.togglePause();
      else if (act === "resume") this.resume();
      else if (act === "restart") this.restart();
      else if (act === "restart-level") this._restartCurrentLevel();
      else if (act === "next-level") this._advanceNextLevel();
      else if (act === "menu") this.goToMenu();
      else if (act === "sound") this.toggleSound();
      else if (act === "launch") this._launchAttachedBalls();
      else if (act === "fullscreen") {
        this.audio.click();
        if (!document.fullscreenElement) this.root.requestFullscreen?.().catch(() => {});
        else document.exitFullscreen?.().catch(() => {});
      } else if (act === "howto") {
        this.audio.click();
        this.els["overlay-howto"].hidden = false;
        this.els["overlay-menu"].hidden = true;
      } else if (act === "close-howto") {
        this.audio.click();
        this.els["overlay-howto"].hidden = true;
        this.els["overlay-menu"].hidden = false;
      } else if (act === "back") {
        this.audio.click();
        if (typeof this.options.onExit === "function") this.options.onExit();
        else window.location.href = "../../index.html";
      }
    };

    this._onVolInput = (e) => {
      const val = Number(e.target.value) / 100;
      this.audio.setVolume(val);
      this.storage.data.volume = val;
      this.storage.save();
    };

    this._onKeyDown = (e) => {
      if (e.code === "KeyM" && this.state !== GAME_STATES.LOADING) {
        this.toggleSound();
        return;
      }
      if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.PAUSED) return;
      if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); this.keys.left = true; }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); this.keys.right = true; }
      else if (e.code === "Space") { e.preventDefault(); if (this.state === GAME_STATES.PLAYING) this._launchAttachedBalls(); }
      else if (e.code === "KeyP") { e.preventDefault(); this.togglePause(); }
    };

    this._onKeyUp = (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") this.keys.left = false;
      else if (e.code === "ArrowRight" || e.code === "KeyD") this.keys.right = false;
    };

    this._onPointerMove = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      const rect = this.els.stage.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      this.paddle.x = Math.max(this.paddle.w / 2 + 8, Math.min(W - this.paddle.w / 2 - 8, x));
    };

    this._onPointerDown = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      this._onPointerMove(e);
      this._launchAttachedBalls();
    };

    this._onVisibility = () => {
      if (document.hidden && this.state === GAME_STATES.PLAYING) this.pause();
    };

    this.root.addEventListener("click", this._onClick);
    this.els["vol-slider"].value = String(Math.round(this.audio.volume * 100));
    this.els["vol-slider"].addEventListener("input", this._onVolInput);
    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    window.addEventListener("keyup", this._onKeyUp);
    this.els.stage.addEventListener("pointermove", this._onPointerMove);
    this.els.stage.addEventListener("pointerdown", this._onPointerDown);
    document.addEventListener("visibilitychange", this._onVisibility);

    this._resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(180, Math.floor(entry.contentRect.height));
        this.els.canvas.width = Math.floor(w * dpr);
        this.els.canvas.height = Math.floor(h * dpr);
        this._scaleX = w / W;
        this._scaleY = h / H;
        this._dpr = dpr;
      }
    });
    this._resizeObserver.observe(this.els.stage);
  }

  _syncSoundUI() {
    const label = this.audio.enabled ? "SOUND: ON" : "SOUND: OFF";
    this.els["sound-label"].textContent = label;
    this.els["menu-sound-label"].textContent = label;
    this.els.soundBtns.forEach((b) => b.classList.toggle("is-muted", !this.audio.enabled));
  }

  toggleSound() {
    const next = !this.audio.enabled;
    this.audio.setEnabled(next);
    this.storage.data.soundEnabled = next;
    this.storage.save();
    this._syncSoundUI();
    if (next) this.audio.click();
  }

  _setState(nextState) {
    this.state = nextState;
    this.els["overlay-menu"].hidden = nextState !== GAME_STATES.MAIN_MENU;
    this.els["overlay-howto"].hidden = true;
    this.els["overlay-pause"].hidden = nextState !== GAME_STATES.PAUSED;
    this.els["overlay-level"].hidden = nextState !== GAME_STATES.LEVEL_COMPLETE;
    this.els["overlay-gameover"].hidden = nextState !== GAME_STATES.GAME_OVER;
    this.els["menu-best"].textContent = String(this.storage.data.bestScore);

    const active = nextState === GAME_STATES.PLAYING || nextState === GAME_STATES.PAUSED;
    this.els.pauseBtn.disabled = !active;
    this.els.restartBtn.disabled = !active;
    this.els.launchBtn.disabled = nextState !== GAME_STATES.PLAYING;
    this.els["pause-label"].textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";

    if (nextState === GAME_STATES.LEVEL_COMPLETE) {
      this.els["lc-score"].textContent = String(this.score);
      this.els["lc-bricks"].textContent = String(this.levelBlocksDestroyed);
    } else if (nextState === GAME_STATES.GAME_OVER) {
      this.els["go-score"].textContent = String(this.score);
      this.els["go-best"].textContent = String(this.storage.data.bestScore);
      this.els["go-level"].textContent = String(this.level);
      this.els["go-bricks"].textContent = String(this.blocksDestroyed);
    }
    this._syncHUD();
  }

  _resetGame() {
    this.score = 0;
    this.level = 1;
    this.lives = 3;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.blocksDestroyed = 0;
    this._loadLevel(this.level);
  }

  _loadLevel(lvl) {
    this.levelBlocksDestroyed = 0;
    this.paddle.x = W / 2;
    this.paddle.w = this.paddle.baseW;
    this.powerUps = { EXPAND: 0, LASER: 0, SLOW: 0, FIREBALL: 0, SHIELD: false, MAGNET: 0, SCORE2X: 0 };
    this.fallingPowerUps.length = 0;
    this.lasers.length = 0;
    this.particles.reset();
    this._spawnAttachedBall();

    this.bricks = [];
    const cols = 10;
    const brickW = 68;
    const brickH = 24;
    const gap = 6;
    const startX = (W - (cols * brickW + (cols - 1) * gap)) / 2;
    const startY = 64;

    const layout = lvl <= LEVEL_LAYOUTS.length ? LEVEL_LAYOUTS[lvl - 1] : this._generateProceduralLayout(lvl);
    layout.forEach((row, rIdx) => {
      row.forEach((code, cIdx) => {
        if (!code || !BLOCK_TYPES[code]) return;
        const def = BLOCK_TYPES[code];
        const bonusHp = lvl > 10 && code !== 9 ? Math.floor((lvl - 10) / 3) : 0;
        this.bricks.push({
          code,
          x: startX + cIdx * (brickW + gap),
          y: startY + rIdx * (brickH + gap),
          w: brickW,
          h: brickH,
          hp: def.hp + bonusHp,
          maxHp: def.hp + bonusHp,
          pts: def.pts,
          color: def.color,
          vx: code === 4 ? (rIdx % 2 === 0 ? 75 : -75) : 0
        });
      });
    });
    this._syncHUD();
  }

  _generateProceduralLayout(lvl) {
    const rows = 5;
    const layout = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < 10; c++) {
        const roll = Math.random();
        if (roll < 0.12) row.push(0);
        else if (roll < 0.2) row.push(5);
        else if (roll < 0.3) row.push(4);
        else if (roll < 0.45) row.push(3);
        else if (roll < 0.65) row.push(2);
        else if (roll < 0.72 && lvl % 5 === 0) row.push(6);
        else row.push(1);
      }
      layout.push(row);
    }
    return layout;
  }

  _spawnAttachedBall() {
    this.balls = [{
      x: this.paddle.x,
      y: this.paddle.y - 14,
      vx: 210,
      vy: -320,
      r: 8,
      attached: true,
      trail: []
    }];
  }

  _launchAttachedBalls() {
    let launched = false;
    for (const b of this.balls) {
      if (b.attached) {
        b.attached = false;
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.45;
        const spd = 390 + Math.min(160, (this.level - 1) * 14);
        b.vx = Math.cos(angle) * spd;
        b.vy = Math.sin(angle) * spd;
        launched = true;
      }
    }
    if (launched) this.audio.bounce();
  }

  start() {
    this.audio.unlock();
    this.audio.click();
    this._resetGame();
    this._setState(GAME_STATES.READY);
    this._setState(GAME_STATES.PLAYING);
    this._showBanner(this.level % 5 === 0 ? `BONUS STAGE ${this.level}` : `LEVEL ${this.level}`);
  }

  pause() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.audio.click();
    this._setState(GAME_STATES.PAUSED);
  }

  resume() {
    if (this.state !== GAME_STATES.PAUSED) return;
    this.audio.click();
    this.lastTime = performance.now();
    this._setState(GAME_STATES.PLAYING);
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) this.pause();
    else if (this.state === GAME_STATES.PAUSED) this.resume();
  }

  restart() {
    this.start();
  }

  _restartCurrentLevel() {
    this.audio.click();
    this._loadLevel(this.level);
    this._setState(GAME_STATES.PLAYING);
    this._showBanner(`LEVEL ${this.level}`);
  }

  _advanceNextLevel() {
    this.audio.click();
    this.level += 1;
    this.options.onLevelChange?.(this.level);
    this._loadLevel(this.level);
    this._setState(GAME_STATES.PLAYING);
    this._showBanner(this.level % 5 === 0 ? `BONUS STAGE ${this.level}` : `LEVEL ${this.level}`);
  }

  goToMenu() {
    this.audio.click();
    this._resetGame();
    this._setState(GAME_STATES.MAIN_MENU);
  }

  _showBanner(text) {
    const b = this.els.banner;
    b.textContent = text;
    b.classList.remove("pulse-breaker-hidden");
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => b.classList.add("pulse-breaker-hidden"), 1700);
  }

  _startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.04, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (this.state === GAME_STATES.PLAYING) this._update(dt);
      this._render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  _update(dt) {
    this.particles.update(dt);

    // Power-up timers
    for (const k of ["EXPAND", "LASER", "SLOW", "FIREBALL", "MAGNET", "SCORE2X"]) {
      if (this.powerUps[k] > 0) this.powerUps[k] = Math.max(0, this.powerUps[k] - dt);
    }
    this.paddle.w = this.powerUps.EXPAND > 0 ? 162 : this.paddle.baseW;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.multiplier = 1;
      }
    }

    // Keyboard paddle movement
    const moveDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    if (moveDir !== 0) {
      this.paddle.x += moveDir * this.paddle.speed * dt;
      this.paddle.x = Math.max(this.paddle.w / 2 + 8, Math.min(W - this.paddle.w / 2 - 8, this.paddle.x));
    }

    // Laser paddle auto-fire
    if (this.powerUps.LASER > 0) {
      this.laserCooldown -= dt;
      if (this.laserCooldown <= 0) {
        this.laserCooldown = 0.28;
        this.audio.laser();
        this.lasers.push({ x: this.paddle.x - this.paddle.w * 0.35, y: this.paddle.y - 10, vy: -580 });
        this.lasers.push({ x: this.paddle.x + this.paddle.w * 0.35, y: this.paddle.y - 10, vy: -580 });
      }
    }

    // Update moving bricks
    for (const br of this.bricks) {
      if (br.vx !== 0) {
        br.x += br.vx * dt;
        if (br.x < 16 || br.x + br.w > W - 16) br.vx *= -1;
      }
    }

    // Update lasers
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.y += l.vy * dt;
      if (l.y < -20) {
        this.lasers.splice(i, 1);
        continue;
      }
      for (let j = this.bricks.length - 1; j >= 0; j--) {
        const br = this.bricks[j];
        if (l.x >= br.x && l.x <= br.x + br.w && l.y >= br.y && l.y <= br.y + br.h) {
          this.lasers.splice(i, 1);
          this._hitBrick(j, br);
          break;
        }
      }
    }

    // Sub-stepped ball physics (prevents tunneling)
    const speedFactor = this.powerUps.SLOW > 0 ? 0.65 : 1;
    const subSteps = 3;
    const subDt = (dt * speedFactor) / subSteps;

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      if (b.attached) {
        b.x = this.paddle.x;
        b.y = this.paddle.y - 14;
        continue;
      }

      for (let s = 0; s < subSteps; s++) {
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // Walls
        if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); this.audio.bounce(); }
        if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); this.audio.bounce(); }
        if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); this.audio.bounce(); }

        // Paddle collision
        const pTop = this.paddle.y - this.paddle.h / 2;
        const pLeft = this.paddle.x - this.paddle.w / 2;
        const pRight = this.paddle.x + this.paddle.w / 2;
        if (b.vy > 0 && b.y + b.r >= pTop && b.y - b.r <= pTop + this.paddle.h && b.x >= pLeft - 4 && b.x <= pRight + 4) {
          if (this.powerUps.MAGNET > 0) {
            b.attached = true;
            b.y = this.paddle.y - 14;
            break;
          }
          const hitOffset = (b.x - this.paddle.x) / (this.paddle.w / 2);
          const angle = hitOffset * (Math.PI / 3) - Math.PI / 2;
          const spd = Math.min(620, Math.hypot(b.vx, b.vy) * 1.015);
          b.vx = Math.cos(angle) * spd;
          b.vy = Math.sin(angle) * spd;
          b.y = pTop - b.r - 1;
          this.audio.bounce();
          this.particles.burst(b.x, pTop, "#00f3ff", 6, 80);
        }

        // Brick collisions
        for (let j = this.bricks.length - 1; j >= 0; j--) {
          const br = this.bricks[j];
          const cx = Math.max(br.x, Math.min(b.x, br.x + br.w));
          const cy = Math.max(br.y, Math.min(b.y, br.y + br.h));
          if (Math.hypot(b.x - cx, b.y - cy) <= b.r) {
            if (this.powerUps.FIREBALL <= 0 || br.code === 9) {
              const overlapX = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
              const overlapY = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
              if (overlapX < overlapY) b.vx *= -1;
              else b.vy *= -1;
              // Prevent near-horizontal traps
              if (Math.abs(b.vy) < 70) b.vy = (b.vy >= 0 ? 1 : -1) * 90;
            }
            this._hitBrick(j, br);
            break;
          }
        }
      }

      b.trail.unshift({ x: b.x, y: b.y });
      if (b.trail.length > 7) b.trail.pop();

      // Bottom boundary / Shield
      if (b.y - b.r > H) {
        if (this.powerUps.SHIELD) {
          this.powerUps.SHIELD = false;
          b.y = H - b.r - 4;
          b.vy = -Math.abs(b.vy);
          this.audio.bounce();
          this.particles.popup(b.x, H - 30, "SHIELD SAVED!", "#38bdf8");
        } else {
          this.balls.splice(i, 1);
        }
      }
    }

    // Check lost all balls
    if (this.balls.length === 0) {
      this.lives -= 1;
      this.combo = 0;
      this.multiplier = 1;
      this.els.stage.classList.remove("is-shaking");
      void this.els.stage.offsetWidth;
      this.els.stage.classList.add("is-shaking");

      if (this.lives <= 0) {
        this.audio.gameover();
        this.storage.record({ score: this.score, level: this.level, blocks: this.blocksDestroyed });
        this._setState(GAME_STATES.GAME_OVER);
        this.options.onGameOver?.({
          score: this.score,
          best: this.storage.data.bestScore,
          level: this.level,
          blocksDestroyed: this.blocksDestroyed
        });
        return;
      } else {
        this.audio.lifeLost();
        this._spawnAttachedBall();
      }
    }

    // Update falling power-ups
    for (let i = this.fallingPowerUps.length - 1; i >= 0; i--) {
      const p = this.fallingPowerUps[i];
      p.y += p.vy * dt;
      if (
        p.y + p.r >= this.paddle.y - this.paddle.h / 2 &&
        p.y - p.r <= this.paddle.y + this.paddle.h / 2 &&
        Math.abs(p.x - this.paddle.x) <= this.paddle.w / 2 + p.r
      ) {
        this._collectPowerUp(p);
        this.fallingPowerUps.splice(i, 1);
        continue;
      }
      if (p.y > H + 25) this.fallingPowerUps.splice(i, 1);
    }

    // Check level complete (all non-steel bricks cleared)
    const remainingBreakable = this.bricks.some((br) => br.code !== 9);
    if (!remainingBreakable && this.state === GAME_STATES.PLAYING) {
      this.audio.levelClear();
      this._addScore(250, W / 2, H / 2, "#00ff88", "CLEAR +");
      this.storage.record({ score: this.score, level: this.level, blocks: 0 });
      this._setState(GAME_STATES.LEVEL_COMPLETE);
      return;
    }

    this._syncHUD();
  }

  _hitBrick(index, br) {
    if (br.code === 9) {
      this.audio.hit();
      this.particles.burst(br.x + br.w / 2, br.y + br.h / 2, "#94a3b8", 5, 70);
      return;
    }

    br.hp -= this.powerUps.FIREBALL > 0 ? 3 : 1;
    if (br.hp > 0) {
      this.audio.hit();
      this.particles.burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 6, 90);
      return;
    }

    // Destroyed
    this.bricks.splice(index, 1);
    this.blocksDestroyed += 1;
    this.levelBlocksDestroyed += 1;
    this.combo += 1;
    this.comboTimer = 3.5;
    this.multiplier = this.combo >= 15 ? 5 : this.combo >= 10 ? 4 : this.combo >= 6 ? 3 : this.combo >= 3 ? 2 : 1;

    this.audio.destroyBrick();
    this.particles.burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 14, 150);
    this._addScore(br.pts, br.x + br.w / 2, br.y + br.h / 2, br.color);

    // Explosive brick chain reaction
    if (br.code === 5) {
      this.audio.explosion();
      this.els.stage.classList.remove("is-shaking");
      void this.els.stage.offsetWidth;
      this.els.stage.classList.add("is-shaking");
      const cx = br.x + br.w / 2;
      const cy = br.y + br.h / 2;
      for (let k = this.bricks.length - 1; k >= 0; k--) {
        const nb = this.bricks[k];
        if (nb.code !== 9 && Math.hypot(nb.x + nb.w / 2 - cx, nb.y + nb.h / 2 - cy) < 95) {
          this._hitBrick(k, nb);
        }
      }
    }

    // Spawn power-up 20% chance
    if (Math.random() < 0.2) {
      const def = POWERUP_DEFS[Math.floor(Math.random() * POWERUP_DEFS.length)];
      this.fallingPowerUps.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, vy: 145, r: 13, def });
    }
  }

  _collectPowerUp(p) {
    this.audio.powerup();
    this._addScore(25, p.x, p.y - 10, p.def.color, `${p.def.label} +`);

    if (p.def.id === "MULTI") {
      const ref = this.balls[0];
      if (ref) {
        [-0.35, 0.35].forEach((offset) => {
          const ang = -Math.PI / 2 + offset;
          this.balls.push({
            x: ref.x,
            y: ref.y,
            vx: Math.cos(ang) * 400,
            vy: Math.sin(ang) * 400,
            r: 8,
            attached: false,
            trail: []
          });
        });
      }
    } else if (p.def.id === "LIFE") {
      this.lives = Math.min(5, this.lives + 1);
    } else if (p.def.id === "SHIELD") {
      this.powerUps.SHIELD = true;
    } else {
      this.powerUps[p.def.id] = p.def.duration;
    }
  }

  _addScore(raw, x, y, color = "#fbbf24", prefix = "+") {
    const dbl = this.powerUps.SCORE2X > 0 ? 2 : 1;
    const pts = Math.round(raw * this.multiplier * dbl);
    this.score += pts;
    this.options.onScoreChange?.(this.score);
    if (x !== null) this.particles.popup(x, y, `${prefix}${pts}`, color);
  }

  _syncHUD() {
    const best = Math.max(this.score, this.storage.data.bestScore);
    this.els["hud-score"].textContent = String(this.score);
    this.els["hud-best"].textContent = String(best);
    this.els["hud-level"].textContent = String(this.level);
    this.els["hud-lives"].textContent = String(Math.max(0, this.lives));
    this.els["hud-combo"].textContent = `${this.multiplier}x`;
    this.els["hud-bricks"].textContent = String(this.blocksDestroyed);

    const bar = this.els["power-bar"];
    bar.innerHTML = "";
    if (this.powerUps.SHIELD) {
      const s = document.createElement("span");
      s.className = "pulse-breaker-power-pill";
      s.style.color = "#38bdf8";
      s.textContent = "SHIELD: ACTIVE";
      bar.appendChild(s);
    }
    for (const def of POWERUP_DEFS) {
      if (def.duration <= 0) continue;
      const rem = this.powerUps[def.id];
      if (rem > 0) {
        const s = document.createElement("span");
        s.className = "pulse-breaker-power-pill";
        s.style.color = def.color;
        s.textContent = `${def.label}: ${rem.toFixed(1)}s`;
        bar.appendChild(s);
      }
    }
  }

  _render() {
    const ctx = this.ctx;
    const sx = (this._scaleX || 1) * (this._dpr || 1);
    const sy = (this._scaleY || 1) * (this._dpr || 1);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    ctx.fillStyle = "#040817";
    ctx.fillRect(0, 0, W, H);

    for (const st of this.stars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${st.alpha})`;
      ctx.fillRect(st.x, st.y, st.size, st.size);
    }

    // Bottom shield
    if (this.powerUps.SHIELD) {
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, H - 4);
      ctx.lineTo(W, H - 4);
      ctx.stroke();
    }

    // Bricks
    for (const br of this.bricks) {
      ctx.fillStyle = br.color;
      ctx.globalAlpha = br.code === 9 ? 0.9 : 0.35 + 0.65 * (br.hp / br.maxHp);
      ctx.beginPath();
      ctx.roundRect(br.x, br.y, br.w, br.h, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = br.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Lasers
    ctx.fillStyle = "#ff2a85";
    for (const l of this.lasers) {
      ctx.fillRect(l.x - 2, l.y - 10, 4, 14);
    }

    // Falling power-ups
    for (const p of this.fallingPowerUps) {
      ctx.fillStyle = "rgba(8, 15, 36, 0.92)";
      ctx.strokeStyle = p.def.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.def.color;
      ctx.font = "800 9px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.def.short, p.x, p.y + 0.5);
    }

    // Paddle
    ctx.fillStyle = this.powerUps.LASER > 0 ? "#ff2a85" : "#00f3ff";
    ctx.beginPath();
    ctx.roundRect(this.paddle.x - this.paddle.w / 2, this.paddle.y - this.paddle.h / 2, this.paddle.w, this.paddle.h, 7);
    ctx.fill();

    // Balls & trails
    for (const b of this.balls) {
      const col = this.powerUps.FIREBALL > 0 ? "#f97316" : "#ffffff";
      for (let t = b.trail.length - 1; t >= 0; t--) {
        ctx.fillStyle = this.powerUps.FIREBALL > 0 ? "#f97316" : "#00f3ff";
        ctx.globalAlpha = (1 - t / b.trail.length) * 0.25;
        ctx.beginPath();
        ctx.arc(b.trail[t].x, b.trail[t].y, b.r * (1 - t * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles & popups
    for (const pt of this.particles.pool) {
      if (!pt.active) continue;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    ctx.font = "800 13px monospace";
    ctx.textAlign = "center";
    for (const pop of this.particles.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    clearTimeout(this._bannerTimer);
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this._resizeObserver.disconnect();
    this.root.removeEventListener("click", this._onClick);
    this.els["vol-slider"].removeEventListener("input", this._onVolInput);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    this.els.stage.removeEventListener("pointermove", this._onPointerMove);
    this.els.stage.removeEventListener("pointerdown", this._onPointerDown);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

export function createPulseBreakerGame(container, options = {}) {
  if (!container) throw new Error("createPulseBreakerGame requires a valid DOM container.");
  const game = new PulseBreakerGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createPulseBreakerGame = createPulseBreakerGame;

const standaloneRoot = document.getElementById("pulse-breaker-root");
if (standaloneRoot) {
  createPulseBreakerGame(standaloneRoot);
}
