/* ==========================================================================
   METEOR BLASTER – SPACE SURVIVAL
   Complete HTML5 Canvas Space Shooter Engine, Audio, Storage & Public API
   ========================================================================== */

const LOGICAL_W = 800;
const LOGICAL_H = 600;
const STORAGE_KEY = "meteor_blaster_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  READY: "READY",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  BOSS_WARNING: "BOSS_WARNING",
  BOSS_FIGHT: "BOSS_FIGHT",
  GAME_OVER: "GAME_OVER"
};

const WEAPON_NAMES = [
  "Single Laser",
  "Double Laser",
  "Triple Laser",
  "Spread Shot",
  "Plasma Cannon"
];

const BOSS_TYPES = [
  { name: "GIANT METEOR CORE", color: "#ff5722", coreColor: "#fbbf24", baseHp: 320 },
  { name: "ALIEN DESTROYER", color: "#b026ff", coreColor: "#00f3ff", baseHp: 440 },
  { name: "MECHANICAL ASTEROID", color: "#3b82f6", coreColor: "#f97316", baseHp: 560 },
  { name: "COSMIC ENERGY BEAST", color: "#ff2a85", coreColor: "#10b981", baseHp: 700 }
];

const POWERUP_DEFS = [
  { id: "SHIELD", label: "SHIELD", short: "SHD", color: "#00f3ff", duration: 0 },
  { id: "HEALTH", label: "REPAIR +1", short: "HP+", color: "#10b981", duration: 0 },
  { id: "UPGRADE", label: "WEAPON UP", short: "UPG", color: "#fbbf24", duration: 0 },
  { id: "RAPID", label: "RAPID FIRE", short: "RPD", color: "#f97316", duration: 8.0 },
  { id: "MAGNET", label: "MAGNET", short: "MAG", color: "#a855f7", duration: 9.0 },
  { id: "BOMB", label: "MEGA BOMB +1", short: "BMB", color: "#ff2a85", duration: 0 },
  { id: "INVINCIBLE", label: "INVINCIBLE", short: "INV", color: "#e2e8f0", duration: 6.0 }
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
      bestScore: 0,
      highestWave: 1,
      totalDestroyed: 0,
      totalGames: 0,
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
        highestWave: num(p.highestWave, 1, 1),
        totalDestroyed: num(p.totalDestroyed, 0),
        totalGames: num(p.totalGames, 0),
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
      // Ignore unavailable storage
    }
  }

  recordResult({ score, wave, destroyed }) {
    this.data.totalGames += 1;
    this.data.totalDestroyed += destroyed;
    if (score > this.data.bestScore) this.data.bestScore = score;
    if (wave > this.data.highestWave) this.data.highestWave = wave;
    this.save();
  }
}

/* --------------------------------------------------------------------------
   Web Audio Synthesizer (with overlap throttling)
   -------------------------------------------------------------------------- */
class AudioManager {
  constructor(enabled = true, volume = 0.75) {
    this.enabled = Boolean(enabled);
    this.volume = volume;
    this.ctx = null;
    this.lastPlayed = {};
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

  _canPlay(key, minGapMs = 45) {
    const now = performance.now();
    if (this.lastPlayed[key] && now - this.lastPlayed[key] < minGapMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  tone({ key = "sfx", minGap = 40, freq = 440, endFreq = null, duration = 0.1, type = "sine", gain = 0.12, delay = 0 }) {
    if (!this.enabled || this.volume <= 0 || !this._canPlay(key, minGap)) return;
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

  click() { this.tone({ key: "click", freq: 620, endFreq: 840, duration: 0.05, type: "triangle", gain: 0.08 }); }
  laser() { this.tone({ key: "laser", minGap: 75, freq: 760, endFreq: 280, duration: 0.07, type: "triangle", gain: 0.06 }); }
  explosion() { this.tone({ key: "exp", minGap: 60, freq: 160, endFreq: 42, duration: 0.18, type: "sawtooth", gain: 0.11 }); }
  powerup() {
    this.tone({ key: "pwr", minGap: 80, freq: 520, endFreq: 1040, duration: 0.13, gain: 0.1 });
  }
  upgrade() {
    this.tone({ key: "upg", minGap: 100, freq: 440, endFreq: 880, duration: 0.12, type: "triangle", gain: 0.11 });
    this.tone({ key: "upg2", minGap: 100, freq: 660, endFreq: 1320, duration: 0.16, gain: 0.1, delay: 0.08 });
  }
  shield() { this.tone({ key: "shd", freq: 380, endFreq: 760, duration: 0.15, gain: 0.1 }); }
  damage() { this.tone({ key: "dmg", minGap: 120, freq: 220, endFreq: 70, duration: 0.22, type: "sawtooth", gain: 0.15 }); }
  bossWarning() {
    this.tone({ key: "bw1", freq: 240, endFreq: 360, duration: 0.22, type: "sawtooth", gain: 0.12 });
    this.tone({ key: "bw2", freq: 240, endFreq: 360, duration: 0.22, type: "sawtooth", gain: 0.12, delay: 0.26 });
  }
  bossDefeat() {
    [320, 480, 640, 960].forEach((f, i) => {
      this.tone({ key: `bd${i}`, minGap: 20, freq: f, endFreq: f * 1.4, duration: 0.2, type: "triangle", gain: 0.12, delay: i * 0.09 });
    });
  }
  gameover() {
    this.tone({ key: "go1", freq: 260, endFreq: 90, duration: 0.28, type: "sawtooth", gain: 0.15 });
    this.tone({ key: "go2", freq: 180, endFreq: 55, duration: 0.36, type: "square", gain: 0.11, delay: 0.18 });
  }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

/* --------------------------------------------------------------------------
   Object-Pooled Particle & Popup System
   -------------------------------------------------------------------------- */
class ParticleSystem {
  constructor(size = 240) {
    this.pool = Array.from({ length: size }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 2, color: "#00f3ff"
    }));
    this.popups = [];
  }

  reset() {
    for (const p of this.pool) p.active = false;
    this.popups.length = 0;
  }

  burst(x, y, color = "#ff7849", count = 14, speed = 150) {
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
      p.maxLife = 0.3 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.size = 2 + Math.random() * 2.8;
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
      pop.y -= 30 * dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }
}

/* --------------------------------------------------------------------------
   Main Meteor Blaster Game Engine
   -------------------------------------------------------------------------- */
export class MeteorBlasterGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.volume);
    this.particles = new ParticleSystem(240);

    this.stars = Array.from({ length: 75 }, () => ({
      x: Math.random() * LOGICAL_W,
      y: Math.random() * LOGICAL_H,
      size: 0.8 + Math.random() * 2,
      speed: 22 + Math.random() * 68,
      alpha: 0.35 + Math.random() * 0.65
    }));

    this.score = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.waveDuration = 18;
    this.enemiesDestroyed = 0;
    this.combo = 0;
    this.multiplier = 1;
    this.elapsed = 0;

    this.player = {
      x: LOGICAL_W / 2,
      y: LOGICAL_H - 72,
      radius: 18,
      speed: 350,
      hp: 5,
      maxHp: 5,
      weaponLevel: 1,
      bombs: 2,
      fireCooldown: 0,
      iFrames: 0,
      hurtFlash: 0
    };

    this.powerUps = { SHIELD: 0, RAPID: 0, MAGNET: 0, INVINCIBLE: 0 };
    this.keys = { left: false, right: false, up: false, down: false };
    this.drag = { active: false, x: 0, y: 0 };

    this.bullets = [];
    this.enemyBullets = [];
    this.meteors = [];
    this.orbs = [];
    this.powerItems = [];
    this.boss = null;
    this.bossWarnTimer = 0;
    this.spawnTimer = 0.8;

    this.rafId = null;
    this.lastTime = 0;
    this.destroyed = false;

    this._buildUI();
    this._bindEvents();
    this._syncSoundUI();
    this._resetRound();
    this._setState(GAME_STATES.MAIN_MENU);
    this._startLoop();
  }

  _buildUI() {
    this.container.innerHTML = `
      <div class="meteor-blaster-app">
        <header class="meteor-blaster-header">
          <div class="meteor-blaster-brand-group">
            <button type="button" class="meteor-blaster-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="meteor-blaster-logo-wrap">
              <h1 class="meteor-blaster-logo">METEOR <span class="meteor-blaster-logo-accent">BLASTER</span></h1>
              <p class="meteor-blaster-subtitle">SPACE SURVIVAL</p>
            </div>
          </div>
          <div class="meteor-blaster-header-actions">
            <button type="button" class="meteor-blaster-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Toggle Sound (M)">
              <span aria-hidden="true">&#128266;</span>
              <span class="meteor-blaster-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="meteor-blaster-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (P)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="meteor-blaster-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="meteor-blaster-icon-btn" data-action="fullscreen" aria-label="Toggle Fullscreen" title="Fullscreen">
              <span aria-hidden="true">&#x26F6;</span>
            </button>
            <button type="button" class="meteor-blaster-icon-btn" data-action="restart" aria-label="Restart Game" title="Restart" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="meteor-blaster-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="meteor-blaster-hud" aria-label="Game HUD">
          <div class="meteor-blaster-stat"><span class="meteor-blaster-stat-label">Score</span><span class="meteor-blaster-stat-val" data-el="hud-score">0</span></div>
          <div class="meteor-blaster-stat"><span class="meteor-blaster-stat-label">Best</span><span class="meteor-blaster-stat-val meteor-blaster-stat-val--purple" data-el="hud-best">0</span></div>
          <div class="meteor-blaster-stat"><span class="meteor-blaster-stat-label">Wave</span><span class="meteor-blaster-stat-val meteor-blaster-stat-val--amber" data-el="hud-wave">1</span></div>
          <div class="meteor-blaster-stat"><span class="meteor-blaster-stat-label">Weapon</span><span class="meteor-blaster-stat-val" data-el="hud-weapon">Lv.1</span></div>
          <div class="meteor-blaster-stat"><span class="meteor-blaster-stat-label">Combo</span><span class="meteor-blaster-stat-val meteor-blaster-stat-val--pink" data-el="hud-combo">1x</span></div>
          <div class="meteor-blaster-stat"><span class="meteor-blaster-stat-label">Kills</span><span class="meteor-blaster-stat-val meteor-blaster-stat-val--green" data-el="hud-kills">0</span></div>
          <div class="meteor-blaster-stat"><span class="meteor-blaster-stat-label">Hull HP</span><span class="meteor-blaster-stat-val meteor-blaster-stat-val--green" data-el="hud-hp">5/5</span></div>
        </section>

        <div class="meteor-blaster-powerups" data-el="power-bar" aria-live="polite"></div>

        <main class="meteor-blaster-stage-wrap">
          <div class="meteor-blaster-stage" data-el="stage">
            <canvas class="meteor-blaster-canvas" data-el="canvas" aria-label="Meteor Blaster Space Arena"></canvas>

            <div class="meteor-blaster-boss-hud meteor-blaster-hidden" data-el="boss-hud">
              <div class="meteor-blaster-boss-name">
                <span data-el="boss-name">BOSS</span>
                <span data-el="boss-hp-text">100%</span>
              </div>
              <div class="meteor-blaster-boss-track">
                <div class="meteor-blaster-boss-fill" data-el="boss-fill"></div>
              </div>
            </div>

            <div class="meteor-blaster-banner meteor-blaster-hidden" data-el="banner">WAVE 1</div>

            <!-- MAIN MENU -->
            <section class="meteor-blaster-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="meteor-blaster-modal">
                <p class="meteor-blaster-tag">DEEP SPACE SURVIVAL SHOOTER</p>
                <h2 class="meteor-blaster-title">METEOR BLASTER</h2>
                <p class="meteor-blaster-desc">Blast incoming meteors, upgrade your starfighter weapons, and defeat cosmic bosses every 3 waves.</p>
                <div class="meteor-blaster-best-pill">BEST SCORE: <span data-el="menu-best">0</span></div>
                <div class="meteor-blaster-btn-stack">
                  <button type="button" class="meteor-blaster-btn meteor-blaster-btn--primary" data-action="start">PLAY</button>
                  <div class="meteor-blaster-btn-row">
                    <button type="button" class="meteor-blaster-btn meteor-blaster-btn--secondary" data-action="howto">INSTRUCTIONS</button>
                    <button type="button" class="meteor-blaster-btn meteor-blaster-btn--secondary" data-action="sound">
                      <span data-el="menu-sound-label">SOUND: ON</span>
                    </button>
                  </div>
                </div>
                <div class="meteor-blaster-volume-row">
                  <label for="mb-vol">Volume</label>
                  <input id="mb-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
              </div>
            </section>

            <!-- INSTRUCTIONS -->
            <section class="meteor-blaster-overlay" data-el="overlay-howto" hidden aria-label="Instructions">
              <div class="meteor-blaster-modal">
                <p class="meteor-blaster-tag">FLIGHT BRIEFING</p>
                <h2 class="meteor-blaster-title">INSTRUCTIONS</h2>
                <div class="meteor-blaster-howto">
                  <div><strong>Desktop:</strong> WASD or Arrow Keys to pilot (auto-fires). <strong>Space</strong> fires Mega Bomb. <strong>P</strong> Pause, <strong>M</strong> Mute.</div>
                  <div><strong>Mobile:</strong> Drag anywhere in space to move your ship. Tap the <strong>MEGA BOMB</strong> button for special attack.</div>
                  <div><strong>Weapons:</strong> Collect Upgrade orbs to evolve from Single Laser &rarr; Double &rarr; Triple &rarr; Spread Shot &rarr; Plasma Cannon.</div>
                  <div><strong>Bosses:</strong> Every 3 waves triggers a Boss Fight (+500 pts). Build consecutive kills up to 5x Combo!</div>
                </div>
                <button type="button" class="meteor-blaster-btn meteor-blaster-btn--primary" data-action="close-howto">BACK TO MENU</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="meteor-blaster-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="meteor-blaster-modal">
                <p class="meteor-blaster-tag">THRUSTERS STANDBY</p>
                <h2 class="meteor-blaster-title">PAUSED</h2>
                <div class="meteor-blaster-btn-stack">
                  <button type="button" class="meteor-blaster-btn meteor-blaster-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="meteor-blaster-btn meteor-blaster-btn--secondary" data-action="restart">RESTART</button>
                  <button type="button" class="meteor-blaster-btn meteor-blaster-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="meteor-blaster-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="meteor-blaster-modal">
                <p class="meteor-blaster-tag meteor-blaster-tag--danger">HULL INTEGRITY LOST</p>
                <h2 class="meteor-blaster-title">GAME OVER</h2>
                <div class="meteor-blaster-go-grid">
                  <div class="meteor-blaster-go-box"><span class="meteor-blaster-go-label">Final Score</span><span class="meteor-blaster-go-val" data-el="go-score">0</span></div>
                  <div class="meteor-blaster-go-box"><span class="meteor-blaster-go-label">Best Score</span><span class="meteor-blaster-go-val" data-el="go-best">0</span></div>
                  <div class="meteor-blaster-go-box"><span class="meteor-blaster-go-label">Waves Survived</span><span class="meteor-blaster-go-val" data-el="go-waves">1</span></div>
                  <div class="meteor-blaster-go-box"><span class="meteor-blaster-go-label">Enemies Destroyed</span><span class="meteor-blaster-go-val" data-el="go-kills">0</span></div>
                </div>
                <div class="meteor-blaster-btn-stack">
                  <button type="button" class="meteor-blaster-btn meteor-blaster-btn--primary" data-action="restart">RESTART</button>
                  <button type="button" class="meteor-blaster-btn meteor-blaster-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="meteor-blaster-action-bar">
            <button type="button" class="meteor-blaster-bomb-btn" data-action="bomb" disabled>
              &#128163; MEGA BOMB (<span data-el="bomb-count">2</span>) [SPACE]
            </button>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".meteor-blaster-app");
    this.els = {};
    this.root.querySelectorAll("[data-el]").forEach((el) => {
      this.els[el.getAttribute("data-el")] = el;
    });
    this.els.pauseBtn = this.root.querySelector('[data-action="pause"]');
    this.els.restartBtn = this.root.querySelector('[data-action="restart"]');
    this.els.bombBtn = this.root.querySelector('[data-action="bomb"]');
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
      else if (act === "menu") this.goToMenu();
      else if (act === "sound") this.toggleSound();
      else if (act === "bomb") this.triggerMegaBomb();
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
      const isPlaying = this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.BOSS_FIGHT || this.state === GAME_STATES.BOSS_WARNING;
      if (e.code === "KeyM" && this.state !== GAME_STATES.LOADING) {
        this.toggleSound();
        return;
      }
      if (!isPlaying && this.state !== GAME_STATES.PAUSED) return;

      if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); this.keys.left = true; }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); this.keys.right = true; }
      else if (e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); this.keys.up = true; }
      else if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); this.keys.down = true; }
      else if (e.code === "Space") { e.preventDefault(); if (isPlaying) this.triggerMegaBomb(); }
      else if (e.code === "KeyP") { e.preventDefault(); this.togglePause(); }
    };

    this._onKeyUp = (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") this.keys.left = false;
      else if (e.code === "ArrowRight" || e.code === "KeyD") this.keys.right = false;
      else if (e.code === "ArrowUp" || e.code === "KeyW") this.keys.up = false;
      else if (e.code === "ArrowDown" || e.code === "KeyS") this.keys.down = false;
    };

    this._onPointerDown = (e) => {
      if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.BOSS_FIGHT && this.state !== GAME_STATES.BOSS_WARNING) return;
      this.drag.active = true;
      this._updateDrag(e.clientX, e.clientY);
    };

    this._onPointerMove = (e) => {
      if (!this.drag.active) return;
      this._updateDrag(e.clientX, e.clientY);
    };

    this._onPointerUp = () => {
      this.drag.active = false;
    };

    this._onVisibility = () => {
      if (document.hidden && (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.BOSS_FIGHT)) {
        this.pause();
      }
    };

    this.root.addEventListener("click", this._onClick);
    this.els["vol-slider"].value = String(Math.round(this.audio.volume * 100));
    this.els["vol-slider"].addEventListener("input", this._onVolInput);
    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    window.addEventListener("keyup", this._onKeyUp);
    this.els.stage.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointermove", this._onPointerMove);
    window.addEventListener("pointerup", this._onPointerUp);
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

  _updateDrag(clientX, clientY) {
    const rect = this.els.stage.getBoundingClientRect();
    this.drag.x = Math.max(24, Math.min(LOGICAL_W - 24, ((clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W));
    this.drag.y = Math.max(40, Math.min(LOGICAL_H - 26, ((clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_H));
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
    this.els["menu-best"].textContent = String(this.storage.data.bestScore);

    const active = nextState === GAME_STATES.PLAYING || nextState === GAME_STATES.BOSS_FIGHT || nextState === GAME_STATES.BOSS_WARNING || nextState === GAME_STATES.PAUSED;
    this.els.pauseBtn.disabled = !active;
    this.els.restartBtn.disabled = !active;
    this.els.bombBtn.disabled = !(active && nextState !== GAME_STATES.PAUSED && this.player.bombs > 0);
    this.els["pause-label"].textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";

    if (nextState === GAME_STATES.GAME_OVER) {
      this.els["go-score"].textContent = String(this.score);
      this.els["go-best"].textContent = String(this.storage.data.bestScore);
      this.els["go-waves"].textContent = String(this.wave);
      this.els["go-kills"].textContent = String(this.enemiesDestroyed);
    }
    this._syncHUD();
  }

  _resetRound() {
    this.score = 0;
    this.wave = 1;
    this.waveTimer = 0;
    this.enemiesDestroyed = 0;
    this.combo = 0;
    this.multiplier = 1;
    this.elapsed = 0;

    this.player.x = LOGICAL_W / 2;
    this.player.y = LOGICAL_H - 72;
    this.player.hp = 5;
    this.player.weaponLevel = 1;
    this.player.bombs = 2;
    this.player.fireCooldown = 0;
    this.player.iFrames = 0;
    this.player.hurtFlash = 0;

    this.powerUps = { SHIELD: 0, RAPID: 0, MAGNET: 0, INVINCIBLE: 0 };
    this.keys = { left: false, right: false, up: false, down: false };
    this.drag.active = false;

    this.bullets.length = 0;
    this.enemyBullets.length = 0;
    this.meteors.length = 0;
    this.orbs.length = 0;
    this.powerItems.length = 0;
    this.boss = null;
    this.bossWarnTimer = 0;
    this.spawnTimer = 0.6;
    this.particles.reset();
    this.els["boss-hud"].classList.add("meteor-blaster-hidden");
    this._syncHUD();
  }

  start() {
    this.audio.unlock();
    this.audio.click();
    this._resetRound();
    this._setState(GAME_STATES.READY);
    this._setState(GAME_STATES.PLAYING);
    this._showBanner(`WAVE ${this.wave}`);
  }

  pause() {
    if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.BOSS_FIGHT && this.state !== GAME_STATES.BOSS_WARNING) return;
    this._prePauseState = this.state;
    this.audio.click();
    this._setState(GAME_STATES.PAUSED);
  }

  resume() {
    if (this.state !== GAME_STATES.PAUSED) return;
    this.audio.click();
    this.lastTime = performance.now();
    this._setState(this._prePauseState || GAME_STATES.PLAYING);
  }

  togglePause() {
    if (this.state === GAME_STATES.PAUSED) this.resume();
    else this.pause();
  }

  restart() {
    this.start();
  }

  goToMenu() {
    this.audio.click();
    this._resetRound();
    this._setState(GAME_STATES.MAIN_MENU);
  }

  _showBanner(text) {
    const b = this.els.banner;
    b.textContent = text;
    b.classList.remove("meteor-blaster-hidden");
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => b.classList.add("meteor-blaster-hidden"), 1800);
  }

  triggerMegaBomb() {
    if (this.player.bombs <= 0) return;
    if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.BOSS_FIGHT) return;
    this.player.bombs -= 1;
    this.audio.explosion();
    this._triggerShake();
    this.particles.burst(LOGICAL_W / 2, LOGICAL_H / 2, "#fbbf24", 45, 280);
    this.particles.popup(this.player.x, this.player.y - 26, "MEGA BOMB!", "#fbbf24");

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      this._destroyMeteor(i, m);
    }
    this.enemyBullets.length = 0;
    if (this.boss) {
      this.boss.hp -= 120;
      if (this.boss.hp <= 0) this._defeatBoss();
    }
    this._syncHUD();
  }

  _startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this._updateStars(dt);
      if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.BOSS_WARNING || this.state === GAME_STATES.BOSS_FIGHT) {
        this._update(dt);
      }
      this._render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  _updateStars(dt) {
    for (const s of this.stars) {
      s.y += s.speed * dt;
      if (s.y > LOGICAL_H) {
        s.y = -4;
        s.x = Math.random() * LOGICAL_W;
      }
    }
  }

  _update(dt) {
    this.elapsed += dt;
    this.particles.update(dt);

    for (const k of ["SHIELD", "RAPID", "MAGNET", "INVINCIBLE"]) {
      if (this.powerUps[k] > 0) this.powerUps[k] = Math.max(0, this.powerUps[k] - dt);
    }
    if (this.player.iFrames > 0) this.player.iFrames = Math.max(0, this.player.iFrames - dt);
    if (this.player.hurtFlash > 0) this.player.hurtFlash = Math.max(0, this.player.hurtFlash - dt);

    // Player movement
    if (this.drag.active) {
      const dx = this.drag.x - this.player.x;
      const dy = this.drag.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1) {
        const move = Math.min(dist, this.player.speed * 1.65 * dt);
        this.player.x += (dx / dist) * move;
        this.player.y += (dy / dist) * move;
      }
    } else {
      const mx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const my = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
      this.player.x += mx * this.player.speed * dt;
      this.player.y += my * this.player.speed * dt;
    }
    this.player.x = Math.max(24, Math.min(LOGICAL_W - 24, this.player.x));
    this.player.y = Math.max(40, Math.min(LOGICAL_H - 26, this.player.y));

    // Auto-fire
    this.player.fireCooldown -= dt;
    const baseRate = this.player.weaponLevel >= 5 ? 0.22 : 0.17;
    const fireInterval = this.powerUps.RAPID > 0 ? baseRate * 0.52 : baseRate;
    if (this.player.fireCooldown <= 0) {
      this._fireWeapons();
      this.player.fireCooldown = fireInterval;
    }

    // Wave & Boss state progression
    if (this.state === GAME_STATES.PLAYING) {
      this.waveTimer += dt;
      if (this.waveTimer >= this.waveDuration) {
        this.waveTimer = 0;
        this._addScore(100, this.player.x, this.player.y - 28, "#00f3ff", "WAVE +");
        this.wave += 1;
        if (this.wave % 3 === 0) {
          this.state = GAME_STATES.BOSS_WARNING;
          this.bossWarnTimer = 2.4;
          this.audio.bossWarning();
          this._showBanner("WARNING: BOSS APPROACHING");
        } else {
          this._showBanner(`WAVE ${this.wave}`);
        }
      }

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnEnemyOrMeteor();
        this.spawnTimer = Math.max(0.28, 1.05 - this.wave * 0.06);
      }
    } else if (this.state === GAME_STATES.BOSS_WARNING) {
      this.bossWarnTimer -= dt;
      if (this.bossWarnTimer <= 0) {
        this._spawnBoss();
        this.state = GAME_STATES.BOSS_FIGHT;
      }
    } else if (this.state === GAME_STATES.BOSS_FIGHT && this.boss) {
      this._updateBoss(dt);
    }

    this._updateBullets(dt);
    this._updateMeteors(dt);
    this._updateCollectibles(dt);
    this._syncHUD();
  }

  _fireWeapons() {
    this.audio.laser();
    const x = this.player.x;
    const y = this.player.y - 20;
    const lv = this.player.weaponLevel;

    if (lv === 1) {
      this.bullets.push({ x, y, vx: 0, vy: -560, dmg: 18, r: 4, color: "#00f3ff" });
    } else if (lv === 2) {
      this.bullets.push({ x: x - 10, y, vx: 0, vy: -580, dmg: 16, r: 4, color: "#00f3ff" });
      this.bullets.push({ x: x + 10, y, vx: 0, vy: -580, dmg: 16, r: 4, color: "#00f3ff" });
    } else if (lv === 3) {
      this.bullets.push({ x, y: y - 4, vx: 0, vy: -600, dmg: 16, r: 4, color: "#00ff88" });
      this.bullets.push({ x: x - 13, y, vx: -35, vy: -580, dmg: 14, r: 4, color: "#00f3ff" });
      this.bullets.push({ x: x + 13, y, vx: 35, vy: -580, dmg: 14, r: 4, color: "#00f3ff" });
    } else if (lv === 4) {
      [-140, -70, 0, 70, 140].forEach((vx) => {
        this.bullets.push({ x, y, vx, vy: -560, dmg: 14, r: 4, color: "#fbbf24" });
      });
    } else {
      // Lv 5 Plasma Cannon + twin side lasers
      this.bullets.push({ x, y: y - 6, vx: 0, vy: -460, dmg: 44, r: 8, color: "#ff2a85" });
      this.bullets.push({ x: x - 16, y, vx: -40, vy: -580, dmg: 15, r: 4, color: "#00f3ff" });
      this.bullets.push({ x: x + 16, y, vx: 40, vy: -580, dmg: 15, r: 4, color: "#00f3ff" });
    }
  }

  _spawnEnemyOrMeteor() {
    const r = Math.random();
    const speedScale = 1 + (this.wave - 1) * 0.1;
    let kind = "small";
    if (r > 0.88 && this.wave >= 2) kind = "ship";
    else if (r > 0.74) kind = "explosive";
    else if (r > 0.56) kind = "fast";
    else if (r > 0.34) kind = "large";
    else if (r > 0.16) kind = "medium";

    const sideSpawn = Math.random() < 0.18;
    const x = sideSpawn ? (Math.random() < 0.5 ? -20 : LOGICAL_W + 20) : 35 + Math.random() * (LOGICAL_W - 70);
    const y = sideSpawn ? 50 + Math.random() * 200 : -30;
    const vx = sideSpawn ? (x < 0 ? 1 : -1) * (90 + Math.random() * 60) : (Math.random() - 0.5) * 65;

    const cfg = {
      small: { r: 14, hp: 18, vy: 170 * speedScale, pts: 10, color: "#f97316" },
      medium: { r: 22, hp: 40, vy: 130 * speedScale, pts: 25, color: "#fb923c" },
      large: { r: 34, hp: 85, vy: 95 * speedScale, pts: 50, color: "#94a3b8" },
      fast: { r: 15, hp: 20, vy: 265 * speedScale, pts: 25, color: "#ff2a85" },
      explosive: { r: 21, hp: 32, vy: 135 * speedScale, pts: 35, color: "#ef4444" },
      ship: { r: 20, hp: 60, vy: 100 * speedScale, pts: 75, color: "#b026ff" }
    }[kind];

    this.meteors.push({
      kind,
      x,
      y,
      vx,
      vy: cfg.vy,
      r: cfg.r,
      hp: cfg.hp,
      maxHp: cfg.hp,
      pts: cfg.pts,
      color: cfg.color,
      rot: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * 3,
      shootTimer: 1.4
    });
  }

  _spawnBoss() {
    const idx = (Math.floor(this.wave / 3) - 1) % BOSS_TYPES.length;
    const def = BOSS_TYPES[idx];
    const scale = 1 + Math.floor(this.wave / 3) * 0.25;
    const hp = Math.round(def.baseHp * scale);

    this.boss = {
      name: def.name,
      color: def.color,
      coreColor: def.coreColor,
      x: LOGICAL_W / 2,
      y: 95,
      vx: 115,
      r: 48,
      hp,
      maxHp: hp,
      fireTimer: 1.0,
      phase: 0
    };
    this.els["boss-hud"].classList.remove("meteor-blaster-hidden");
    this.els["boss-name"].textContent = def.name;
  }

  _updateBoss(dt) {
    const b = this.boss;
    b.phase += dt;
    b.x += b.vx * dt;
    if (b.x < 70 || b.x > LOGICAL_W - 70) b.vx *= -1;
    b.y = 95 + Math.sin(b.phase * 2) * 18;

    b.fireTimer -= dt;
    if (b.fireTimer <= 0) {
      b.fireTimer = Math.max(0.55, 1.15 - this.wave * 0.04);
      [-110, 0, 110].forEach((vx) => {
        this.enemyBullets.push({ x: b.x, y: b.y + 36, vx, vy: 250, r: 6, color: b.coreColor });
      });
    }
  }

  _defeatBoss() {
    const b = this.boss;
    this.audio.bossDefeat();
    this._triggerShake();
    this.particles.burst(b.x, b.y, b.color, 50, 260);
    this._addScore(500, b.x, b.y, "#fbbf24", "BOSS +");
    this.enemiesDestroyed += 1;
    this.boss = null;
    this.els["boss-hud"].classList.add("meteor-blaster-hidden");
    this._spawnPowerItem(b.x, b.y);
    this.state = GAME_STATES.PLAYING;
    this._showBanner("BOSS DEFEATED!");
  }

  _updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > LOGICAL_W + 20) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Hit boss
      if (this.boss && Math.hypot(b.x - this.boss.x, b.y - this.boss.y) < b.r + this.boss.r) {
        this.boss.hp -= b.dmg;
        this.particles.burst(b.x, b.y, this.boss.coreColor, 5, 80);
        this.bullets.splice(i, 1);
        if (this.boss.hp <= 0) this._defeatBoss();
        continue;
      }

      // Hit meteors/ships
      for (let j = this.meteors.length - 1; j >= 0; j--) {
        const m = this.meteors[j];
        if (Math.hypot(b.x - m.x, b.y - m.y) < b.r + m.r) {
          m.hp -= b.dmg;
          this.particles.burst(b.x, b.y, m.color, 4, 70);
          this.bullets.splice(i, 1);
          if (m.hp <= 0) this._destroyMeteor(j, m);
          break;
        }
      }
    }

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const eb = this.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (Math.hypot(eb.x - this.player.x, eb.y - this.player.y) < eb.r + this.player.radius - 3) {
        this.enemyBullets.splice(i, 1);
        this._damagePlayer();
        continue;
      }
      if (eb.y > LOGICAL_H + 20 || eb.x < -20 || eb.x > LOGICAL_W + 20) {
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  _destroyMeteor(index, m) {
    this.meteors.splice(index, 1);
    this.audio.explosion();
    this.particles.burst(m.x, m.y, m.color, 16, 160);
    this.enemiesDestroyed += 1;
    this.combo += 1;
    this.multiplier = this.combo >= 15 ? 5 : this.combo >= 10 ? 4 : this.combo >= 6 ? 3 : this.combo >= 3 ? 2 : 1;
    this._addScore(m.pts, m.x, m.y, "#fbbf24");

    // Large splits into 2 small meteors
    if (m.kind === "large") {
      [-55, 55].forEach((vx) => {
        this.meteors.push({
          kind: "small",
          x: m.x,
          y: m.y,
          vx,
          vy: 155,
          r: 13,
          hp: 15,
          maxHp: 15,
          pts: 10,
          color: "#f97316",
          rot: 0,
          rotSpd: 3,
          shootTimer: 99
        });
      });
    }

    // Explosive damages nearby meteors
    if (m.kind === "explosive") {
      this._triggerShake();
      for (let k = this.meteors.length - 1; k >= 0; k--) {
        if (Math.hypot(this.meteors[k].x - m.x, this.meteors[k].y - m.y) < 110) {
          this.meteors[k].hp -= 45;
          if (this.meteors[k].hp <= 0) this._destroyMeteor(k, this.meteors[k]);
        }
      }
    }

    if (Math.random() < 0.35) {
      this.orbs.push({ x: m.x, y: m.y, vy: 95, r: 9 });
    }
    if (Math.random() < 0.14) {
      this._spawnPowerItem(m.x, m.y);
    }
  }

  _spawnPowerItem(x, y) {
    const def = POWERUP_DEFS[Math.floor(Math.random() * POWERUP_DEFS.length)];
    this.powerItems.push({ x, y, vy: 100, r: 14, def });
  }

  _updateMeteors(dt) {
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.rot += m.rotSpd * dt;

      if (m.kind === "ship") {
        m.shootTimer -= dt;
        if (m.shootTimer <= 0) {
          m.shootTimer = 1.6;
          this.enemyBullets.push({ x: m.x, y: m.y + m.r, vx: 0, vy: 240, r: 5, color: "#ff2a85" });
        }
      }

      if (Math.hypot(m.x - this.player.x, m.y - this.player.y) < m.r + this.player.radius - 3) {
        this.particles.burst(m.x, m.y, m.color, 16, 150);
        this.meteors.splice(i, 1);
        this._damagePlayer();
        continue;
      }

      if (m.y > LOGICAL_H + 50 || m.x < -60 || m.x > LOGICAL_W + 60) {
        this.meteors.splice(i, 1);
      }
    }
  }

  _updateCollectibles(dt) {
    const px = this.player.x;
    const py = this.player.y;

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (this.powerUps.MAGNET > 0) {
        const dx = px - o.x;
        const dy = py - o.y;
        const d = Math.hypot(dx, dy);
        if (d < 250 && d > 1) {
          o.x += (dx / d) * 340 * dt;
          o.y += (dy / d) * 340 * dt;
        }
      }
      o.y += o.vy * dt;
      if (Math.hypot(o.x - px, o.y - py) < o.r + this.player.radius) {
        this.audio.powerup();
        this._addScore(20, o.x, o.y, "#00f3ff");
        this.orbs.splice(i, 1);
        continue;
      }
      if (o.y > LOGICAL_H + 25) this.orbs.splice(i, 1);
    }

    for (let i = this.powerItems.length - 1; i >= 0; i--) {
      const p = this.powerItems[i];
      p.y += p.vy * dt;
      if (Math.hypot(p.x - px, p.y - py) < p.r + this.player.radius) {
        this._applyPowerUp(p.def, p.x, p.y);
        this.powerItems.splice(i, 1);
        continue;
      }
      if (p.y > LOGICAL_H + 30) this.powerItems.splice(i, 1);
    }
  }

  _applyPowerUp(def, x, y) {
    this.particles.burst(x, y, def.color, 18, 150);
    this.particles.popup(x, y - 10, def.label, def.color);
    if (def.id === "SHIELD") {
      this.powerUps.SHIELD = 12;
      this.audio.shield();
    } else if (def.id === "HEALTH") {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
      this.audio.powerup();
    } else if (def.id === "UPGRADE") {
      if (this.player.weaponLevel < 5) this.player.weaponLevel += 1;
      else this._addScore(100, x, y - 22, "#fbbf24");
      this.audio.upgrade();
    } else if (def.id === "BOMB") {
      this.player.bombs = Math.min(5, this.player.bombs + 1);
      this.audio.powerup();
    } else {
      this.powerUps[def.id] = def.duration;
      this.audio.powerup();
    }
  }

  _addScore(raw, x, y, color = "#fbbf24", prefix = "+") {
    const pts = Math.round(raw * this.multiplier);
    this.score += pts;
    this.options.onScoreChange?.(this.score);
    if (x !== null) this.particles.popup(x, y, `${prefix}${pts}`, color);
  }

  _damagePlayer() {
    if (this.player.iFrames > 0 || this.powerUps.INVINCIBLE > 0) return;
    if (this.powerUps.SHIELD > 0) {
      this.powerUps.SHIELD = 0;
      this.player.iFrames = 1.0;
      this.audio.shield();
      this._triggerShake();
      this.particles.popup(this.player.x, this.player.y - 22, "SHIELD SAVED!", "#00f3ff");
      return;
    }

    this.player.hp -= 1;
    this.combo = 0;
    this.multiplier = 1;
    this.player.iFrames = 1.1;
    this.player.hurtFlash = 0.35;
    this._triggerShake();

    if (this.player.hp <= 0) {
      this.audio.gameover();
      this.particles.burst(this.player.x, this.player.y, "#ff2a85", 36, 220);
      this.storage.recordResult({ score: this.score, wave: this.wave, destroyed: this.enemiesDestroyed });
      this._setState(GAME_STATES.GAME_OVER);
      this.options.onGameOver?.({
        score: this.score,
        best: this.storage.data.bestScore,
        wave: this.wave,
        destroyed: this.enemiesDestroyed
      });
    } else {
      this.audio.damage();
    }
  }

  _triggerShake() {
    this.els.stage.classList.remove("is-shaking");
    void this.els.stage.offsetWidth;
    this.els.stage.classList.add("is-shaking");
  }

  _syncHUD() {
    const best = Math.max(this.score, this.storage.data.bestScore);
    this.els["hud-score"].textContent = String(this.score);
    this.els["hud-best"].textContent = String(best);
    this.els["hud-wave"].textContent = String(this.wave);
    this.els["hud-weapon"].textContent = `Lv.${this.player.weaponLevel}`;
    this.els["hud-combo"].textContent = `${this.multiplier}x`;
    this.els["hud-kills"].textContent = String(this.enemiesDestroyed);
    this.els["hud-hp"].textContent = `${Math.max(0, this.player.hp)}/${this.player.maxHp}`;
    this.els["bomb-count"].textContent = String(this.player.bombs);

    const active = this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.BOSS_FIGHT;
    this.els.bombBtn.disabled = !(active && this.player.bombs > 0);

    if (this.boss) {
      const pct = Math.max(0, Math.round((this.boss.hp / this.boss.maxHp) * 100));
      this.els["boss-hp-text"].textContent = `${pct}%`;
      this.els["boss-fill"].style.width = `${pct}%`;
    }

    const bar = this.els["power-bar"];
    bar.innerHTML = "";
    const wTag = document.createElement("span");
    wTag.className = "meteor-blaster-power-pill";
    wTag.style.color = "#00f3ff";
    wTag.textContent = WEAPON_NAMES[this.player.weaponLevel - 1];
    bar.appendChild(wTag);

    for (const def of POWERUP_DEFS) {
      const rem = this.powerUps[def.id];
      if (rem > 0) {
        const s = document.createElement("span");
        s.className = "meteor-blaster-power-pill";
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

    // Space & Nebula background
    ctx.fillStyle = "#02040e";
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    for (const s of this.stars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha})`;
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }

    // Orbs & Power-ups
    for (const o of this.orbs) {
      ctx.fillStyle = "#00f3ff";
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of this.powerItems) {
      ctx.fillStyle = "rgba(8, 15, 36, 0.9)";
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

    // Bullets
    for (const b of this.bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const eb of this.enemyBullets) {
      ctx.fillStyle = eb.color;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Meteors & Enemy ships
    for (const m of this.meteors) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.rot);
      ctx.fillStyle = m.kind === "ship" ? "#3b0764" : "#1e1b2e";
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (m.kind === "ship") {
        ctx.moveTo(0, m.r);
        ctx.lineTo(m.r, -m.r);
        ctx.lineTo(-m.r, -m.r);
        ctx.closePath();
      } else {
        for (let a = 0; a < 7; a++) {
          const ang = (a / 7) * Math.PI * 2;
          const rad = m.r * (a % 2 === 0 ? 1 : 0.78);
          if (a === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Boss
    if (this.boss) {
      const b = this.boss;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = "rgba(20, 14, 42, 0.95)";
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = b.coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player Spaceship
    ctx.save();
    if (this.player.iFrames > 0 && Math.floor(this.elapsed * 16) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = this.player.hurtFlash > 0 ? "#ff2a85" : this.powerUps.INVINCIBLE > 0 ? "#e2e8f0" : "#00f3ff";
    ctx.beginPath();
    ctx.moveTo(this.player.x, this.player.y - 22);
    ctx.lineTo(this.player.x + 18, this.player.y + 16);
    ctx.lineTo(this.player.x, this.player.y + 8);
    ctx.lineTo(this.player.x - 18, this.player.y + 16);
    ctx.closePath();
    ctx.fill();

    // Thruster flame
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y + 16, 4 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();

    if (this.powerUps.SHIELD > 0) {
      ctx.strokeStyle = "#00f3ff";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Particles & Popups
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
    clearTimeout(this._bannerTimer);
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this._resizeObserver.disconnect();
    this.root.removeEventListener("click", this._onClick);
    this.els["vol-slider"].removeEventListener("input", this._onVolInput);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    this.els.stage.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("pointerup", this._onPointerUp);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

export function createMeteorBlasterGame(container, options = {}) {
  if (!container) throw new Error("createMeteorBlasterGame requires a valid DOM container.");
  const game = new MeteorBlasterGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createMeteorBlasterGame = createMeteorBlasterGame;

const standaloneRoot = document.getElementById("meteor-blaster-root");
if (standaloneRoot) {
  createMeteorBlasterGame(standaloneRoot);
}
