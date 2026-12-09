/* ==========================================================================
   NEON RUSH – LASER ESCAPE
   Complete HTML5 Canvas Arcade Engine, Audio, Storage & Public API
   ========================================================================== */

const LOGICAL_W = 800;
const LOGICAL_H = 600;
const STORAGE_KEY = "neon_rush_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  READY: "READY",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_UP: "LEVEL_UP",
  GAME_OVER: "GAME_OVER"
};

const MODES = {
  classic: { label: "CLASSIC", lives: 3, speedMult: 1.0, spawnMult: 1.0, scoreMult: 1.0 },
  survival: { label: "SURVIVAL", lives: 2, speedMult: 1.24, spawnMult: 0.82, scoreMult: 1.25 },
  endless: { label: "ENDLESS", lives: 3, speedMult: 1.1, spawnMult: 0.9, scoreMult: 1.1 }
};

const POWERUP_DEFS = [
  { id: "SHIELD", label: "SHIELD", short: "SHD", color: "#00f3ff", duration: 0 },
  { id: "SPEED", label: "SPEED BOOST", short: "SPD", color: "#3b82f6", duration: 7.0 },
  { id: "SLOW", label: "SLOW MO", short: "SLW", color: "#b026ff", duration: 6.0 },
  { id: "MAGNET", label: "MAGNET", short: "MAG", color: "#fbbf24", duration: 8.0 },
  { id: "DOUBLE", label: "2X SCORE", short: "2X", color: "#10b981", duration: 8.0 },
  { id: "INVINCIBLE", label: "INVINCIBLE", short: "INV", color: "#ff2a85", duration: 5.5 }
];

/* --------------------------------------------------------------------------
   Storage Manager
   -------------------------------------------------------------------------- */
class StorageManager {
  constructor() {
    this.data = this.load();
  }

  _defaults() {
    return {
      bestOverall: 0,
      bestByMode: { classic: 0, survival: 0, endless: 0 },
      totalGames: 0,
      totalCoins: 0,
      highestLevel: 1,
      soundEnabled: true,
      sfxVolume: 0.8,
      lastMode: "classic"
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
      const vol = Number(p.sfxVolume);
      return {
        bestOverall: num(p.bestOverall, 0),
        bestByMode: {
          classic: num(p.bestByMode?.classic, 0),
          survival: num(p.bestByMode?.survival, 0),
          endless: num(p.bestByMode?.endless, 0)
        },
        totalGames: num(p.totalGames, 0),
        totalCoins: num(p.totalCoins, 0),
        highestLevel: num(p.highestLevel, 1, 1),
        soundEnabled: typeof p.soundEnabled === "boolean" ? p.soundEnabled : true,
        sfxVolume: Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.8,
        lastMode: MODES[p.lastMode] ? p.lastMode : "classic"
      };
    } catch {
      return def;
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore unavailable storage
    }
  }

  recordResult({ mode, score, coins, level }) {
    this.data.totalGames += 1;
    this.data.totalCoins += coins;
    if (level > this.data.highestLevel) this.data.highestLevel = level;
    if (score > this.data.bestOverall) this.data.bestOverall = score;
    if (this.data.bestByMode[mode] !== undefined && score > this.data.bestByMode[mode]) {
      this.data.bestByMode[mode] = score;
    }
    this.save();
  }
}

/* --------------------------------------------------------------------------
   Web Audio Synthesizer
   -------------------------------------------------------------------------- */
class AudioManager {
  constructor(enabled = true, volume = 0.8) {
    this.enabled = Boolean(enabled);
    this.volume = volume;
    this.ctx = null;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled && this.ctx?.state === "running") {
      this.ctx.suspend().catch(() => {});
    } else if (this.enabled && this.ctx?.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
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
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  tone({ freq = 440, endFreq = null, duration = 0.12, type = "sine", gain = 0.14, delay = 0 }) {
    if (!this.enabled || this.volume <= 0) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== "running") return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const vol = this.ctx.createGain();
    const finalGain = Math.max(0.001, gain * this.volume);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    vol.gain.setValueAtTime(0.001, now);
    vol.gain.linearRampToValueAtTime(finalGain, now + 0.012);
    vol.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(vol);
    vol.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  click() { this.tone({ freq: 640, endFreq: 860, duration: 0.05, type: "triangle", gain: 0.08 }); }
  start() {
    this.tone({ freq: 340, endFreq: 680, duration: 0.14, gain: 0.12 });
    this.tone({ freq: 520, endFreq: 1040, duration: 0.16, type: "triangle", gain: 0.1, delay: 0.09 });
  }
  coin() { this.tone({ freq: 720, endFreq: 1120, duration: 0.09, gain: 0.12 }); }
  bonus() {
    this.tone({ freq: 780, endFreq: 1170, duration: 0.1, type: "triangle", gain: 0.12 });
    this.tone({ freq: 1170, endFreq: 1560, duration: 0.14, gain: 0.11, delay: 0.08 });
  }
  warning() { this.tone({ freq: 320, endFreq: 420, duration: 0.11, type: "sawtooth", gain: 0.07 }); }
  powerup() {
    this.tone({ freq: 480, endFreq: 960, duration: 0.13, type: "sawtooth", gain: 0.09 });
    this.tone({ freq: 720, endFreq: 1440, duration: 0.17, gain: 0.1, delay: 0.08 });
  }
  damage() { this.tone({ freq: 240, endFreq: 80, duration: 0.24, type: "sawtooth", gain: 0.16 }); }
  levelup() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone({ freq: f, duration: 0.13, type: "triangle", gain: 0.1, delay: i * 0.07 });
    });
  }
  gameover() {
    this.tone({ freq: 280, endFreq: 95, duration: 0.28, type: "sawtooth", gain: 0.16 });
    this.tone({ freq: 190, endFreq: 55, duration: 0.36, type: "square", gain: 0.11, delay: 0.16 });
  }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

/* --------------------------------------------------------------------------
   Object-Pooled Particle & Score Popup System
   -------------------------------------------------------------------------- */
class ParticlePool {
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

  burst(x, y, color = "#00f3ff", count = 14, speed = 150) {
    let n = 0;
    for (const p of this.pool) {
      if (p.active) continue;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.65);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd;
      p.maxLife = 0.32 + Math.random() * 0.32;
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
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y -= 32 * dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }
}

/* --------------------------------------------------------------------------
   Main Neon Rush Game Engine
   -------------------------------------------------------------------------- */
export class NeonRushGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initialSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initialSound, this.storage.data.sfxVolume);
    this.particles = new ParticlePool(200);

    this.mode = this.storage.data.lastMode || "classic";
    this.score = 0;
    this.survivalAccum = 0;
    this.elapsed = 0;
    this.level = 1;
    this.coinsCollected = 0;
    this.comboCount = 0;
    this.multiplier = 1;
    this.lives = 3;
    this.gridOffset = 0;

    this.player = {
      x: LOGICAL_W / 2,
      y: LOGICAL_H - 64,
      radius: 17,
      baseSpeed: 390,
      trail: [],
      hurtTimer: 0,
      iFrames: 0
    };

    this.inputState = { left: false, right: false, dragActive: false, dragTargetX: null };
    this.powerUps = { active: { SHIELD: false, SPEED: 0, SLOW: 0, MAGNET: 0, DOUBLE: 0, INVINCIBLE: 0 }, items: [] };
    this.coins = [];
    this.lasers = [];
    this.blocks = [];
    this.barriers = [];
    this.mines = [];
    this.rotators = [];

    this.timers = { block: 0.9, laser: 2.8, coin: 1.1, power: 7.5, wave: 8.0, rotator: 12.0 };
    this.rafId = null;
    this.lastTime = 0;
    this.accumulator = 0;
    this.destroyed = false;

    this._buildUI();
    this._bindEvents();
    this._syncModeUI();
    this._syncSoundUI();
    this._resetRound();
    this._setState(GAME_STATES.MAIN_MENU);
    this._startLoop();
  }

  _buildUI() {
    this.container.innerHTML = `
      <div class="neon-rush-app">
        <header class="neon-rush-header">
          <div class="neon-rush-brand-group">
            <button type="button" class="neon-rush-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="neon-rush-logo-wrap">
              <h1 class="neon-rush-logo">NEON <span class="neon-rush-logo-accent">RUSH</span></h1>
              <p class="neon-rush-subtitle">LASER ESCAPE</p>
            </div>
          </div>
          <div class="neon-rush-header-actions">
            <button type="button" class="neon-rush-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Toggle Sound">
              <span aria-hidden="true">&#128266;</span>
              <span class="neon-rush-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="neon-rush-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (Space)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="neon-rush-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="neon-rush-icon-btn" data-action="restart" aria-label="Restart Game" title="Restart (R)" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="neon-rush-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="neon-rush-hud" aria-label="Game HUD">
          <div class="neon-rush-stat"><span class="neon-rush-stat-label">Score</span><span class="neon-rush-stat-val" data-el="hud-score">0</span></div>
          <div class="neon-rush-stat"><span class="neon-rush-stat-label">Best</span><span class="neon-rush-stat-val neon-rush-stat-val--purple" data-el="hud-best">0</span></div>
          <div class="neon-rush-stat"><span class="neon-rush-stat-label">Time</span><span class="neon-rush-stat-val" data-el="hud-time">0.0s</span></div>
          <div class="neon-rush-stat"><span class="neon-rush-stat-label">Level</span><span class="neon-rush-stat-val neon-rush-stat-val--yellow" data-el="hud-level">1</span></div>
          <div class="neon-rush-stat"><span class="neon-rush-stat-label">Coins</span><span class="neon-rush-stat-val neon-rush-stat-val--yellow" data-el="hud-coins">0</span></div>
          <div class="neon-rush-stat"><span class="neon-rush-stat-label">Multi</span><span class="neon-rush-stat-val neon-rush-stat-val--magenta" data-el="hud-multi">1x</span></div>
          <div class="neon-rush-stat"><span class="neon-rush-stat-label">Lives</span><span class="neon-rush-stat-val neon-rush-stat-val--red" data-el="hud-lives">3</span></div>
        </section>

        <div class="neon-rush-powerups" data-el="power-bar" aria-live="polite"></div>

        <main class="neon-rush-stage-wrap">
          <div class="neon-rush-stage" data-el="stage">
            <canvas class="neon-rush-canvas" data-el="canvas" aria-label="Neon Rush Gameplay Arena"></canvas>
            <div class="neon-rush-banner neon-rush-hidden" data-el="level-banner">LEVEL UP!</div>

            <!-- MAIN MENU -->
            <section class="neon-rush-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="neon-rush-modal">
                <p class="neon-rush-tag">DODGE. COLLECT. SURVIVE.</p>
                <h2 class="neon-rush-title">NEON RUSH</h2>
                <p class="neon-rush-desc">Evade incoming laser beams, rotating hazards, and falling blocks while grabbing energy coins.</p>
                <div class="neon-rush-modes">
                  <button type="button" class="neon-rush-mode-btn is-active" data-mode="classic">
                    <span class="neon-rush-mode-name">CLASSIC</span>
                    <span class="neon-rush-mode-best" data-best="classic">Best: 0</span>
                  </button>
                  <button type="button" class="neon-rush-mode-btn" data-mode="survival">
                    <span class="neon-rush-mode-name">SURVIVAL</span>
                    <span class="neon-rush-mode-best" data-best="survival">Best: 0</span>
                  </button>
                  <button type="button" class="neon-rush-mode-btn" data-mode="endless">
                    <span class="neon-rush-mode-name">ENDLESS</span>
                    <span class="neon-rush-mode-best" data-best="endless">Best: 0</span>
                  </button>
                </div>
                <div class="neon-rush-btn-stack">
                  <button type="button" class="neon-rush-btn neon-rush-btn--primary" data-action="start">START GAME</button>
                  <div class="neon-rush-btn-row">
                    <button type="button" class="neon-rush-btn neon-rush-btn--secondary" data-action="howto">HOW TO PLAY</button>
                    <button type="button" class="neon-rush-btn neon-rush-btn--secondary" data-action="sound">
                      <span data-el="menu-sound-label">SOUND: ON</span>
                    </button>
                  </div>
                </div>
                <div class="neon-rush-volume-row">
                  <label for="nr-sfx-vol">SFX Volume</label>
                  <input id="nr-sfx-vol" type="range" min="0" max="100" value="80" data-el="sfx-slider">
                </div>
              </div>
            </section>

            <!-- HOW TO PLAY -->
            <section class="neon-rush-overlay" data-el="overlay-howto" hidden aria-label="How to Play">
              <div class="neon-rush-modal">
                <p class="neon-rush-tag">TACTICAL BRIEFING</p>
                <h2 class="neon-rush-title">HOW TO PLAY</h2>
                <div class="neon-rush-howto">
                  <div><strong>Move:</strong> Arrow Left/Right or A/D on desktop. Drag, swipe, or tap Left/Right buttons on mobile.</div>
                  <div><strong>Hazards:</strong> Watch for red Laser Warning lines before beams fire, plus Falling Blocks, Moving Barriers, Mines, and Rotating Lasers.</div>
                  <div><strong>Scoring:</strong> Coins (+10/+25/+50), Near Miss (+5), Wave Clear (+20), Survival (+1/s), and up to 5x Combo Multiplier.</div>
                  <div><strong>Power-Ups:</strong> Shield, Speed Boost, Slow Mo, Magnet, 2X Score, and Invincibility.</div>
                </div>
                <button type="button" class="neon-rush-btn neon-rush-btn--primary" data-action="close-howto">BACK TO MENU</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="neon-rush-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="neon-rush-modal">
                <p class="neon-rush-tag">SYSTEM SUSPENDED</p>
                <h2 class="neon-rush-title">PAUSED</h2>
                <div class="neon-rush-btn-stack">
                  <button type="button" class="neon-rush-btn neon-rush-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="neon-rush-btn neon-rush-btn--secondary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-rush-btn neon-rush-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="neon-rush-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="neon-rush-modal">
                <p class="neon-rush-tag neon-rush-tag--danger">LASER BREACH DETECTED</p>
                <h2 class="neon-rush-title">SYSTEM FAILURE</h2>
                <div class="neon-rush-go-grid">
                  <div class="neon-rush-go-box"><span class="neon-rush-go-label">Final Score</span><span class="neon-rush-go-val" data-el="go-score">0</span></div>
                  <div class="neon-rush-go-box"><span class="neon-rush-go-label">Best Score</span><span class="neon-rush-go-val" data-el="go-best">0</span></div>
                  <div class="neon-rush-go-box"><span class="neon-rush-go-label">Survival Time</span><span class="neon-rush-go-val" data-el="go-time">0.0s</span></div>
                  <div class="neon-rush-go-box"><span class="neon-rush-go-label">Coins Collected</span><span class="neon-rush-go-val" data-el="go-coins">0</span></div>
                  <div class="neon-rush-go-box" style="grid-column: span 2"><span class="neon-rush-go-label">Highest Level</span><span class="neon-rush-go-val" data-el="go-level">1</span></div>
                </div>
                <div class="neon-rush-btn-stack">
                  <button type="button" class="neon-rush-btn neon-rush-btn--primary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-rush-btn neon-rush-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="neon-rush-touch-bar" data-el="touch-bar">
            <button type="button" class="neon-rush-touch-btn" data-touch="left" aria-label="Move Left">&larr; LEFT</button>
            <button type="button" class="neon-rush-touch-btn" data-touch="right" aria-label="Move Right">RIGHT &rarr;</button>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".neon-rush-app");
    this.els = {};
    this.root.querySelectorAll("[data-el]").forEach((el) => {
      this.els[el.getAttribute("data-el")] = el;
    });
    this.els.pauseBtn = this.root.querySelector('[data-action="pause"]');
    this.els.restartBtn = this.root.querySelector('[data-action="restart"]');
    this.els.soundBtns = this.root.querySelectorAll('[data-action="sound"]');
    this.els.modeBtns = this.root.querySelectorAll("[data-mode]");
    this.ctx = this.els.canvas.getContext("2d");
  }

  _bindEvents() {
    this._onClick = (e) => {
      const modeBtn = e.target.closest("[data-mode]");
      if (modeBtn) {
        this.audio.click();
        this.mode = modeBtn.getAttribute("data-mode");
        this.storage.data.lastMode = this.mode;
        this.storage.save();
        this._syncModeUI();
        this._syncHUD();
        return;
      }

      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const act = btn.getAttribute("data-action");
      if (act === "start") this.start();
      else if (act === "pause") this.togglePause();
      else if (act === "resume") this.resume();
      else if (act === "restart") this.restart();
      else if (act === "menu") this.goToMenu();
      else if (act === "sound") this.toggleSound();
      else if (act === "howto") {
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
      this.storage.data.sfxVolume = val;
      this.storage.save();
    };

    this._onKeyDown = (e) => {
      if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.PAUSED) return;
      if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); this.inputState.left = true; }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); this.inputState.right = true; }
      else if (e.code === "Space") { e.preventDefault(); this.togglePause(); }
      else if (e.code === "KeyR") { e.preventDefault(); this.restart(); }
    };

    this._onKeyUp = (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") this.inputState.left = false;
      else if (e.code === "ArrowRight" || e.code === "KeyD") this.inputState.right = false;
    };

    this._onPointerDown = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      this.inputState.dragActive = true;
      this._updateDragX(e.clientX);
    };

    this._onPointerMove = (e) => {
      if (!this.inputState.dragActive || this.state !== GAME_STATES.PLAYING) return;
      this._updateDragX(e.clientX);
    };

    this._onPointerUp = () => {
      this.inputState.dragActive = false;
      this.inputState.dragTargetX = null;
    };

    this._onTouchBtnDown = (e) => {
      const tBtn = e.target.closest("[data-touch]");
      if (!tBtn || this.state !== GAME_STATES.PLAYING) return;
      e.preventDefault();
      if (tBtn.getAttribute("data-touch") === "left") this.inputState.left = true;
      else this.inputState.right = true;
    };

    this._onTouchBtnUp = () => {
      this.inputState.left = false;
      this.inputState.right = false;
    };

    this._onVisibility = () => {
      if (document.hidden && this.state === GAME_STATES.PLAYING) this.pause();
    };

    this.root.addEventListener("click", this._onClick);
    this.els["sfx-slider"].value = String(Math.round(this.audio.volume * 100));
    this.els["sfx-slider"].addEventListener("input", this._onVolInput);
    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    window.addEventListener("keyup", this._onKeyUp);
    this.els.stage.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointermove", this._onPointerMove);
    window.addEventListener("pointerup", this._onPointerUp);
    this.els["touch-bar"].addEventListener("pointerdown", this._onTouchBtnDown);
    window.addEventListener("pointerup", this._onTouchBtnUp);
    window.addEventListener("pointercancel", this._onTouchBtnUp);
    document.addEventListener("visibilitychange", this._onVisibility);

    this._resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(180, Math.floor(entry.contentRect.height));
        this.els.canvas.width = Math.floor(w * dpr);
        this.els.canvas.height = Math.floor(h * dpr);
        this._scaleX = w / LOGICAL_W;
        this._scaleY = h / LOGICAL_H;
        this._dpr = dpr;
      }
    });
    this._resizeObserver.observe(this.els.stage);
  }

  _updateDragX(clientX) {
    const rect = this.els.stage.getBoundingClientRect();
    const norm = (clientX - rect.left) / Math.max(1, rect.width);
    this.inputState.dragTargetX = Math.max(26, Math.min(LOGICAL_W - 26, norm * LOGICAL_W));
  }

  _syncModeUI() {
    this.els.modeBtns.forEach((btn) => {
      const m = btn.getAttribute("data-mode");
      btn.classList.toggle("is-active", m === this.mode);
      const b = btn.querySelector(`[data-best="${m}"]`);
      if (b) b.textContent = `Best: ${this.storage.data.bestByMode[m] ?? 0}`;
    });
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
    this.els["overlay-gameover"].hidden = nextState !== GAME_STATES.GAME_OVER;

    const active = nextState === GAME_STATES.PLAYING || nextState === GAME_STATES.PAUSED;
    this.els.pauseBtn.disabled = !active;
    this.els.restartBtn.disabled = !active;
    this.els["pause-label"].textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";

    if (nextState === GAME_STATES.GAME_OVER) {
      this.els["go-score"].textContent = String(this.score);
      this.els["go-best"].textContent = String(this.storage.data.bestByMode[this.mode] ?? 0);
      this.els["go-time"].textContent = `${this.elapsed.toFixed(1)}s`;
      this.els["go-coins"].textContent = String(this.coinsCollected);
      this.els["go-level"].textContent = String(this.level);
    }
    this._syncHUD();
  }

  _resetRound() {
    this.score = 0;
    this.survivalAccum = 0;
    this.elapsed = 0;
    this.level = 1;
    this.coinsCollected = 0;
    this.comboCount = 0;
    this.multiplier = 1;
    this.lives = MODES[this.mode].lives;
    this.accumulator = 0;

    this.player.x = LOGICAL_W / 2;
    this.player.trail.length = 0;
    this.player.hurtTimer = 0;
    this.player.iFrames = 0;
    this.inputState.left = false;
    this.inputState.right = false;
    this.inputState.dragActive = false;
    this.inputState.dragTargetX = null;

    this.powerUps.active = { SHIELD: false, SPEED: 0, SLOW: 0, MAGNET: 0, DOUBLE: 0, INVINCIBLE: 0 };
    this.powerUps.items.length = 0;
    this.coins.length = 0;
    this.lasers.length = 0;
    this.blocks.length = 0;
    this.barriers.length = 0;
    this.mines.length = 0;
    this.rotators.length = 0;
    this.particles.reset();
    this.timers = { block: 0.7, laser: 2.5, coin: 0.8, power: 7.5, wave: 9.0, rotator: 12.0 };
    this._syncHUD();
  }

  start() {
    this.audio.unlock();
    this.audio.start();
    this._resetRound();
    this._setState(GAME_STATES.READY);
    this._setState(GAME_STATES.PLAYING);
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

  goToMenu() {
    this.audio.click();
    this._resetRound();
    this._setState(GAME_STATES.MAIN_MENU);
  }

  _startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const fixedStep = 1 / 60;

    const frame = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.1, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.state === GAME_STATES.PLAYING) {
        this.accumulator += dt;
        while (this.accumulator >= fixedStep && this.state === GAME_STATES.PLAYING) {
          this._update(fixedStep);
          this.accumulator -= fixedStep;
        }
      }
      this._render(dt);
      this.rafId = window.requestAnimationFrame(frame);
    };
    this.rafId = window.requestAnimationFrame(frame);
  }

  _addPoints(raw, x, y, color = "#fbbf24", labelPrefix = "+") {
    const doubleFactor = this.powerUps.active.DOUBLE > 0 ? 2 : 1;
    const modeFactor = MODES[this.mode].scoreMult;
    const pts = Math.max(1, Math.round(raw * this.multiplier * doubleFactor * modeFactor));
    this.score += pts;
    this.options.onScoreChange?.(this.score);
    if (x !== null) this.particles.popup(x, y, `${labelPrefix}${pts}`, color);
  }

  _update(dt) {
    this.elapsed += dt;
    this.gridOffset = (this.gridOffset + dt * (90 + this.level * 12)) % 40;
    this.particles.update(dt);

    // Survival +1/s
    this.survivalAccum += dt;
    if (this.survivalAccum >= 1) {
      this.survivalAccum -= 1;
      this.score += 1;
      this.options.onScoreChange?.(this.score);
    }

    // Level progression every 20s
    const targetLevel = 1 + Math.floor(this.elapsed / 20);
    if (targetLevel > this.level) {
      this.level = targetLevel;
      this.audio.levelup();
      const b = this.els["level-banner"];
      b.textContent = `LEVEL ${this.level} — LASER SURGE`;
      b.classList.remove("neon-rush-hidden");
      clearTimeout(this._lvlTimer);
      this._lvlTimer = setTimeout(() => b.classList.add("neon-rush-hidden"), 1800);
    }

    // Tick power-ups
    for (const k of ["SPEED", "SLOW", "MAGNET", "DOUBLE", "INVINCIBLE"]) {
      if (this.powerUps.active[k] > 0) this.powerUps.active[k] = Math.max(0, this.powerUps.active[k] - dt);
    }
    if (this.player.hurtTimer > 0) this.player.hurtTimer = Math.max(0, this.player.hurtTimer - dt);
    if (this.player.iFrames > 0) this.player.iFrames = Math.max(0, this.player.iFrames - dt);

    // Player movement
    const speed = this.player.baseSpeed * (this.powerUps.active.SPEED > 0 ? 1.42 : 1);
    if (this.inputState.dragActive && this.inputState.dragTargetX !== null) {
      const diff = this.inputState.dragTargetX - this.player.x;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * 1.45 * dt);
      this.player.x += step;
    } else {
      const dir = (this.inputState.right ? 1 : 0) - (this.inputState.left ? 1 : 0);
      this.player.x += dir * speed * dt;
    }
    this.player.x = Math.max(26, Math.min(LOGICAL_W - 26, this.player.x));
    this.player.trail.unshift({ x: this.player.x, y: this.player.y });
    if (this.player.trail.length > 10) this.player.trail.pop();

    const hazardSlow = this.powerUps.active.SLOW > 0 ? 0.52 : 1;
    const modeCfg = MODES[this.mode];
    const diffScale = Math.min(2.2, (1 + (this.level - 1) * 0.14) * modeCfg.speedMult) * hazardSlow;

    // Spawners
    this.timers.coin -= dt;
    if (this.timers.coin <= 0) {
      this._spawnCoin();
      this.timers.coin = Math.max(0.65, 1.4 - this.level * 0.05);
    }

    this.timers.block -= dt;
    if (this.timers.block <= 0) {
      this._spawnBlock(diffScale);
      this.timers.block = Math.max(0.32, (1.15 - this.level * 0.07) * modeCfg.spawnMult);
    }

    this.timers.laser -= dt;
    if (this.timers.laser <= 0) {
      this._spawnLaser();
      this.timers.laser = Math.max(1.5, (3.4 - this.level * 0.16) * modeCfg.spawnMult);
    }

    this.timers.power -= dt;
    if (this.timers.power <= 0) {
      this._spawnPowerUp();
      this.timers.power = 8 + Math.random() * 5;
    }

    this.timers.wave -= dt;
    if (this.timers.wave <= 0) {
      this._addPoints(20, this.player.x, this.player.y - 30, "#00f3ff", "WAVE +");
      if (this.level >= 2 && this.barriers.length < 2) this._spawnBarrier(diffScale);
      if (this.level >= 2 && this.mines.length < 3) this._spawnMine(diffScale);
      this.timers.wave = 9.0;
    }

    this.timers.rotator -= dt;
    if (this.timers.rotator <= 0 && this.level >= 3 && this.rotators.length < 1) {
      this.rotators.push({ x: LOGICAL_W / 2, y: 240, len: 115, angle: 0, speed: 1.45 * diffScale, ttl: 8.5 });
      this.timers.rotator = 14.0;
    }

    this._updateEntities(dt, diffScale);
    this._syncHUD();
  }

  _spawnCoin() {
    const r = Math.random();
    const kind = r < 0.1 ? "core" : r < 0.3 ? "bonus" : "normal";
    this.coins.push({
      x: 45 + Math.random() * (LOGICAL_W - 90),
      y: -20,
      vy: 150 + Math.random() * 45,
      r: kind === "core" ? 13 : 10,
      kind
    });
  }

  _spawnBlock(diffScale) {
    // Keep safe gap: never spawn directly above player if too close to existing block
    const w = 36 + Math.random() * 44;
    const h = 24 + Math.random() * 20;
    const x = 20 + Math.random() * (LOGICAL_W - w - 40);
    this.blocks.push({ x, y: -h - 10, w, h, vy: (185 + Math.random() * 65) * diffScale, nearMissed: false });
  }

  _spawnLaser() {
    // Avoid spawning laser directly on player's current X without escape room
    let x = 55 + Math.random() * (LOGICAL_W - 110);
    if (Math.abs(x - this.player.x) < 42) {
      x = this.player.x < LOGICAL_W / 2 ? this.player.x + 110 : this.player.x - 110;
    }
    this.audio.warning();
    this.lasers.push({ x, width: 26, state: "warning", timer: 1.15 });
  }

  _spawnBarrier(diffScale) {
    const w = 96;
    this.barriers.push({
      x: 60 + Math.random() * (LOGICAL_W - 180),
      y: 260 + Math.random() * 140,
      w,
      h: 14,
      vx: (Math.random() < 0.5 ? 1 : -1) * 140 * diffScale,
      ttl: 9.0
    });
  }

  _spawnMine(diffScale) {
    this.mines.push({
      x: 50 + Math.random() * (LOGICAL_W - 100),
      y: -20,
      vx: (Math.random() - 0.5) * 130 * diffScale,
      vy: 140 * diffScale,
      r: 13
    });
  }

  _spawnPowerUp() {
    const def = POWERUP_DEFS[Math.floor(Math.random() * POWERUP_DEFS.length)];
    this.powerUps.items.push({
      x: 50 + Math.random() * (LOGICAL_W - 100),
      y: -20,
      vy: 135,
      r: 14,
      def
    });
  }

  _updateEntities(dt, diffScale) {
    const px = this.player.x;
    const py = this.player.y;
    const pr = this.player.radius;

    // Coins
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (this.powerUps.active.MAGNET > 0) {
        const dx = px - c.x;
        const dy = py - c.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 240 && dist > 1) {
          c.x += (dx / dist) * 340 * dt;
          c.y += (dy / dist) * 340 * dt;
        }
      }
      c.y += c.vy * dt;
      if (Math.hypot(c.x - px, c.y - py) < c.r + pr) {
        this.coinsCollected += 1;
        this.comboCount += 1;
        this.multiplier = Math.min(5, 1 + Math.floor(this.comboCount / 10));
        const base = c.kind === "core" ? 50 : c.kind === "bonus" ? 25 : 10;
        const col = c.kind === "core" ? "#ff2a85" : "#fbbf24";
        if (c.kind === "normal") this.audio.coin();
        else this.audio.bonus();
        this.particles.burst(c.x, c.y, col, 14, 140);
        this._addPoints(base, c.x, c.y - 10, col);
        this.coins.splice(i, 1);
        continue;
      }
      if (c.y > LOGICAL_H + 30) this.coins.splice(i, 1);
    }

    // Power-ups
    for (let i = this.powerUps.items.length - 1; i >= 0; i--) {
      const item = this.powerUps.items[i];
      item.y += item.vy * dt;
      if (Math.hypot(item.x - px, item.y - py) < item.r + pr) {
        this.audio.powerup();
        this.particles.burst(item.x, item.y, item.def.color, 18, 160);
        this.particles.popup(item.x, item.y - 12, item.def.label, item.def.color);
        if (item.def.id === "SHIELD") this.powerUps.active.SHIELD = true;
        else this.powerUps.active[item.def.id] = item.def.duration;
        this.powerUps.items.splice(i, 1);
        continue;
      }
      if (item.y > LOGICAL_H + 30) this.powerUps.items.splice(i, 1);
    }

    // Falling blocks
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const b = this.blocks[i];
      b.y += b.vy * dt;
      const cx = Math.max(b.x, Math.min(px, b.x + b.w));
      const cy = Math.max(b.y, Math.min(py, b.y + b.h));
      const dist = Math.hypot(px - cx, py - cy);
      if (dist < pr - 2) {
        this.particles.burst(px, py, "#ff3355", 16, 170);
        this.blocks.splice(i, 1);
        this._takeDamage();
        continue;
      }
      if (!b.nearMissed && b.y + b.h > py - 10 && b.y < py + 24 && dist < pr + 26) {
        b.nearMissed = true;
        this._addPoints(5, px, py - 24, "#00f3ff", "NEAR +");
      }
      if (b.y > LOGICAL_H + 40) this.blocks.splice(i, 1);
    }

    // Lasers
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.timer -= dt;
      if (l.state === "warning" && l.timer <= 0) {
        l.state = "active";
        l.timer = 1.05;
      } else if (l.state === "active") {
        if (Math.abs(px - l.x) < l.width / 2 + pr - 4) {
          this._takeDamage();
        }
        if (l.timer <= 0) this.lasers.splice(i, 1);
      }
    }

    // Moving barriers
    for (let i = this.barriers.length - 1; i >= 0; i--) {
      const bar = this.barriers[i];
      bar.ttl -= dt;
      bar.x += bar.vx * dt;
      if (bar.x < 16 || bar.x + bar.w > LOGICAL_W - 16) bar.vx *= -1;
      const cx = Math.max(bar.x, Math.min(px, bar.x + bar.w));
      const cy = Math.max(bar.y, Math.min(py, bar.y + bar.h));
      if (Math.hypot(px - cx, py - cy) < pr - 2) {
        this._takeDamage();
      }
      if (bar.ttl <= 0) this.barriers.splice(i, 1);
    }

    // Energy mines
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < 20 || m.x > LOGICAL_W - 20) m.vx *= -1;
      if (Math.hypot(m.x - px, m.y - py) < m.r + pr - 2) {
        this.particles.burst(m.x, m.y, "#ff2a85", 22, 180);
        this.mines.splice(i, 1);
        this._takeDamage();
        continue;
      }
      if (m.y > LOGICAL_H + 30) this.mines.splice(i, 1);
    }

    // Rotating lasers
    for (let i = this.rotators.length - 1; i >= 0; i--) {
      const rot = this.rotators[i];
      rot.ttl -= dt;
      rot.angle += rot.speed * dt;
      // Line-circle collision for both arms
      const x1 = rot.x - Math.cos(rot.angle) * rot.len;
      const y1 = rot.y - Math.sin(rot.angle) * rot.len;
      const x2 = rot.x + Math.cos(rot.angle) * rot.len;
      const y2 = rot.y + Math.sin(rot.angle) * rot.len;
      if (this._pointToSegmentDist(px, py, x1, y1, x2, y2) < pr + 4) {
        this._takeDamage();
      }
      if (rot.ttl <= 0) this.rotators.splice(i, 1);
    }
  }

  _pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  _takeDamage() {
    if (this.player.iFrames > 0 || this.powerUps.active.INVINCIBLE > 0) return;

    if (this.powerUps.active.SHIELD) {
      this.powerUps.active.SHIELD = false;
      this.player.iFrames = 1.0;
      this.audio.powerup();
      this.particles.burst(this.player.x, this.player.y, "#00f3ff", 20, 170);
      this.particles.popup(this.player.x, this.player.y - 20, "SHIELD SAVED!", "#00f3ff");
      this._triggerShake();
      return;
    }

    this.lives -= 1;
    this.comboCount = 0;
    this.multiplier = 1;
    this.player.hurtTimer = 0.35;
    this.player.iFrames = 1.2;
    this._triggerShake();

    if (this.lives <= 0) {
      this.audio.gameover();
      this.particles.burst(this.player.x, this.player.y, "#ff3355", 32, 210);
      this.storage.recordResult({
        mode: this.mode,
        score: this.score,
        coins: this.coinsCollected,
        level: this.level
      });
      this._syncModeUI();
      this._setState(GAME_STATES.GAME_OVER);
      this.options.onGameOver?.({
        mode: this.mode,
        score: this.score,
        best: this.storage.data.bestByMode[this.mode] ?? 0,
        elapsed: this.elapsed,
        coins: this.coinsCollected,
        level: this.level
      });
    } else {
      this.audio.damage();
      this.particles.popup(this.player.x, this.player.y - 20, "DAMAGE!", "#ff3355");
    }
  }

  _triggerShake() {
    this.els.stage.classList.remove("is-shaking");
    void this.els.stage.offsetWidth;
    this.els.stage.classList.add("is-shaking");
  }

  _syncHUD() {
    const best = Math.max(this.score, this.storage.data.bestByMode[this.mode] ?? 0);
    this.els["hud-score"].textContent = String(this.score);
    this.els["hud-best"].textContent = String(best);
    this.els["hud-time"].textContent = `${this.elapsed.toFixed(1)}s`;
    this.els["hud-level"].textContent = String(this.level);
    this.els["hud-coins"].textContent = String(this.coinsCollected);
    this.els["hud-multi"].textContent = `${this.multiplier}x`;
    this.els["hud-lives"].textContent = String(Math.max(0, this.lives));

    const bar = this.els["power-bar"];
    bar.innerHTML = "";
    if (this.powerUps.active.SHIELD) {
      const s = document.createElement("span");
      s.className = "neon-rush-power-pill";
      s.style.color = "#00f3ff";
      s.textContent = "SHIELD: ACTIVE";
      bar.appendChild(s);
    }
    for (const def of POWERUP_DEFS) {
      if (def.id === "SHIELD") continue;
      const rem = this.powerUps.active[def.id];
      if (rem > 0) {
        const s = document.createElement("span");
        s.className = "neon-rush-power-pill";
        s.style.color = def.color;
        s.textContent = `${def.label}: ${rem.toFixed(1)}s`;
        bar.appendChild(s);
      }
    }
  }

  _render(_dt) {
    const ctx = this.ctx;
    const sx = (this._scaleX || 1) * (this._dpr || 1);
    const sy = (this._scaleY || 1) * (this._dpr || 1);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    // Background & animated grid
    ctx.fillStyle = "#040919";
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.strokeStyle = "rgba(0, 243, 255, 0.07)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= LOGICAL_W; x += 40) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_H);
    }
    for (let y = this.gridOffset; y <= LOGICAL_H; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_W, y);
    }
    ctx.stroke();

    // Lasers
    for (const l of this.lasers) {
      ctx.save();
      if (l.state === "warning") {
        ctx.strokeStyle = "rgba(255, 51, 85, 0.7)";
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(l.x, 0);
        ctx.lineTo(l.x, LOGICAL_H);
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(255, 42, 133, 0.35)";
        ctx.fillRect(l.x - l.width / 2, 0, l.width, LOGICAL_H);
        ctx.fillStyle = "#ff3355";
        ctx.fillRect(l.x - 5, 0, 10, LOGICAL_H);
      }
      ctx.restore();
    }

    // Moving barriers
    for (const bar of this.barriers) {
      ctx.fillStyle = "#b026ff";
      ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
      ctx.strokeStyle = "#f0abfc";
      ctx.strokeRect(bar.x, bar.y, bar.w, bar.h);
    }

    // Falling blocks
    for (const b of this.blocks) {
      ctx.fillStyle = "rgba(255, 42, 133, 0.25)";
      ctx.strokeStyle = "#ff2a85";
      ctx.lineWidth = 2;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    // Mines
    for (const m of this.mines) {
      ctx.fillStyle = "#ff3355";
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x - m.r - 3, m.y);
      ctx.lineTo(m.x + m.r + 3, m.y);
      ctx.moveTo(m.x, m.y - m.r - 3);
      ctx.lineTo(m.x, m.y + m.r + 3);
      ctx.stroke();
    }

    // Rotators
    for (const rot of this.rotators) {
      ctx.save();
      ctx.strokeStyle = "#ff3355";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(rot.x - Math.cos(rot.angle) * rot.len, rot.y - Math.sin(rot.angle) * rot.len);
      ctx.lineTo(rot.x + Math.cos(rot.angle) * rot.len, rot.y + Math.sin(rot.angle) * rot.len);
      ctx.stroke();
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(rot.x, rot.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Coins
    const pulse = 1 + Math.sin(this.elapsed * 6) * 0.12;
    for (const c of this.coins) {
      ctx.save();
      ctx.fillStyle = c.kind === "core" ? "#ff2a85" : c.kind === "bonus" ? "#fbbf24" : "#fde047";
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Power-up items
    for (const item of this.powerUps.items) {
      ctx.save();
      ctx.fillStyle = "rgba(8, 15, 36, 0.9)";
      ctx.strokeStyle = item.def.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.def.color;
      ctx.font = "800 10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.def.short, item.x, item.y + 0.5);
      ctx.restore();
    }

    // Player trail & character
    for (let i = this.player.trail.length - 1; i >= 0; i--) {
      const t = this.player.trail[i];
      ctx.fillStyle = `rgba(0, 243, 255, ${(1 - i / this.player.trail.length) * 0.28})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.player.radius * (1 - i * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    if (this.player.iFrames > 0 && Math.floor(this.elapsed * 16) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = this.player.hurtTimer > 0 ? "#ff3355" : this.powerUps.active.INVINCIBLE > 0 ? "#ff2a85" : "#00f3ff";
    ctx.beginPath();
    ctx.moveTo(this.player.x, this.player.y - this.player.radius - 3);
    ctx.lineTo(this.player.x + this.player.radius, this.player.y + this.player.radius);
    ctx.lineTo(this.player.x, this.player.y + this.player.radius * 0.55);
    ctx.lineTo(this.player.x - this.player.radius, this.player.y + this.player.radius);
    ctx.closePath();
    ctx.fill();

    if (this.powerUps.active.SHIELD) {
      ctx.strokeStyle = "#00f3ff";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, this.player.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Particles & popups
    for (const p of this.particles.pool) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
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
    clearTimeout(this._lvlTimer);
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this._resizeObserver.disconnect();
    this.root.removeEventListener("click", this._onClick);
    this.els["sfx-slider"].removeEventListener("input", this._onVolInput);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    this.els.stage.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("pointerup", this._onPointerUp);
    this.els["touch-bar"].removeEventListener("pointerdown", this._onTouchBtnDown);
    window.removeEventListener("pointerup", this._onTouchBtnUp);
    window.removeEventListener("pointercancel", this._onTouchBtnUp);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

/* --------------------------------------------------------------------------
   Public Arcade Integration API & Standalone Auto-Init
   -------------------------------------------------------------------------- */
export function createNeonRushGame(container, options = {}) {
  if (!container) throw new Error("createNeonRushGame requires a valid DOM container.");
  const game = new NeonRushGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createNeonRushGame = createNeonRushGame;

const standaloneRoot = document.getElementById("neon-rush-root");
if (standaloneRoot) {
  createNeonRushGame(standaloneRoot);
}
