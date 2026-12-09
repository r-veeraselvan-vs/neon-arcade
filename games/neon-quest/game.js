/* ==========================================================================
   NEON QUEST – CYBER RUNNER
   2D Platformer Engine, Bosses, Upgrades, Web Audio & Public Integration API
   ========================================================================== */

import { WORLDS, LEVELS } from "./levels.js";

const W = 800;
const H = 500;
const STORAGE_KEY = "neon_quest_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  WORLD_SELECT: "WORLD_SELECT",
  LEVEL_SELECT: "LEVEL_SELECT",
  UPGRADES: "UPGRADES",
  SETTINGS: "SETTINGS",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  GAME_OVER: "GAME_OVER"
};

class StorageManager {
  constructor() {
    this.data = this.load();
  }

  _defaults() {
    return {
      bestScore: 0,
      crystals: 0,
      unlockedLevel: 0, // 0-indexed (0..19)
      bossRushUnlocked: false,
      starsByLevel: {},
      bestByLevel: {},
      upgrades: { hp: 0, atk: 0, dash: 0, speed: 0 },
      soundEnabled: true,
      musicEnabled: true,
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
      const num = (v, fb) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : fb);
      const vol = Number(p.volume);
      return {
        bestScore: num(p.bestScore, 0),
        crystals: num(p.crystals, 0),
        unlockedLevel: num(p.unlockedLevel, 0),
        bossRushUnlocked: Boolean(p.bossRushUnlocked),
        starsByLevel: p.starsByLevel && typeof p.starsByLevel === "object" ? p.starsByLevel : {},
        bestByLevel: p.bestByLevel && typeof p.bestByLevel === "object" ? p.bestByLevel : {},
        upgrades: {
          hp: num(p.upgrades?.hp, 0),
          atk: num(p.upgrades?.atk, 0),
          dash: num(p.upgrades?.dash, 0),
          speed: num(p.upgrades?.speed, 0)
        },
        soundEnabled: typeof p.soundEnabled === "boolean" ? p.soundEnabled : true,
        musicEnabled: typeof p.musicEnabled === "boolean" ? p.musicEnabled : true,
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
}

class AudioManager {
  constructor(soundEnabled = true, musicEnabled = true, volume = 0.75) {
    this.soundEnabled = Boolean(soundEnabled);
    this.musicEnabled = Boolean(musicEnabled);
    this.volume = volume;
    this.ctx = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  setSound(enabled) {
    this.soundEnabled = Boolean(enabled);
  }

  setMusic(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (!this.musicEnabled) this.stopMusic();
  }

  setVolume(vol) {
    this.volume = Math.min(1, Math.max(0, Number(vol) || 0));
  }

  unlock() {
    if (!this.soundEnabled && !this.musicEnabled) return;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }

  tone({ freq = 440, endFreq = null, duration = 0.1, type = "sine", gain = 0.12, delay = 0 }) {
    if (!this.soundEnabled || this.volume <= 0) return;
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

  click() { this.tone({ freq: 580, endFreq: 800, duration: 0.05, type: "triangle", gain: 0.08 }); }
  jump() { this.tone({ freq: 260, endFreq: 540, duration: 0.1, type: "sine", gain: 0.11 }); }
  doubleJump() { this.tone({ freq: 380, endFreq: 760, duration: 0.11, type: "triangle", gain: 0.11 }); }
  dash() { this.tone({ freq: 500, endFreq: 180, duration: 0.12, type: "sawtooth", gain: 0.08 }); }
  attack() { this.tone({ freq: 720, endFreq: 280, duration: 0.07, type: "triangle", gain: 0.08 }); }
  crystal() { this.tone({ freq: 680, endFreq: 1080, duration: 0.09, gain: 0.11 }); }
  hit() { this.tone({ freq: 200, endFreq: 80, duration: 0.14, type: "sawtooth", gain: 0.12 }); }
  bossWarn() { this.tone({ freq: 180, endFreq: 320, duration: 0.25, type: "sawtooth", gain: 0.13 }); }
  levelClear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ freq: f, duration: 0.13, type: "triangle", gain: 0.1, delay: i * 0.07 }));
  }

  startMusic() {
    if (!this.musicEnabled || this.bgmTimer) return;
    const bassline = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    this.bgmTimer = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running" || this.volume <= 0) return;
      const f = bassline[this.bgmStep % bassline.length];
      this.bgmStep += 1;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const vol = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now);
      vol.gain.setValueAtTime(0.001, now);
      vol.gain.linearRampToValueAtTime(0.035 * this.volume, now + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);
      osc.connect(vol);
      vol.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }, 240);
  }

  stopMusic() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  destroy() {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export class NeonQuestGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.musicEnabled, this.storage.data.volume);

    this.mode = "story"; // story | time | survival | bossrush
    this.selectedWorld = 0;
    this.currentLevelIdx = 0;
    this.score = 0;
    this.runCrystals = 0;
    this.tookDamage = false;
    this.timeLeft = null;
    this.elapsed = 0;

    this.player = {
      x: 80, y: 360, vx: 0, vy: 0, w: 26, h: 38,
      facing: 1, grounded: false, jumpsLeft: 2, coyote: 0,
      hp: 4, maxHp: 4, shield: 0,
      dashTimer: 0, dashCd: 0, atkCd: 0, iFrames: 0,
      hasKey: false, animPhase: 0
    };

    this.keys = { left: false, right: false };
    this.cameraX = 0;
    this.levelData = null;
    this.platforms = [];
    this.hazards = [];
    this.collectibles = [];
    this.enemies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.boss = null;

    this.rafId = null;
    this.lastTime = 0;
    this.destroyed = false;

    this._buildUI();
    this._bindEvents();
    this._syncSettingsUI();
    this._setState(GAME_STATES.MAIN_MENU);
    this._startLoop();
  }

  _buildUI() {
    this.container.innerHTML = `
      <div class="neon-quest-app">
        <header class="neon-quest-header">
          <div class="neon-quest-brand-group">
            <button type="button" class="neon-quest-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="neon-quest-logo-wrap">
              <h1 class="neon-quest-logo">NEON <span class="neon-quest-logo-accent">QUEST</span></h1>
              <p class="neon-quest-subtitle">CYBER RUNNER</p>
            </div>
          </div>
          <div class="neon-quest-header-actions">
            <button type="button" class="neon-quest-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Sound">
              <span aria-hidden="true">&#128266;</span>
              <span class="neon-quest-btn-label" data-el="sound-label">SFX: ON</span>
            </button>
            <button type="button" class="neon-quest-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (Esc)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="neon-quest-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="neon-quest-icon-btn" data-action="restart" aria-label="Restart Level" title="Restart" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="neon-quest-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="neon-quest-hud" aria-label="Game HUD">
          <div class="neon-quest-stat"><span class="neon-quest-stat-label">Health</span><span class="neon-quest-stat-val neon-quest-stat-val--pink" data-el="hud-hp">4/4</span></div>
          <div class="neon-quest-stat"><span class="neon-quest-stat-label">Score</span><span class="neon-quest-stat-val" data-el="hud-score">0</span></div>
          <div class="neon-quest-stat"><span class="neon-quest-stat-label">Crystals</span><span class="neon-quest-stat-val neon-quest-stat-val--amber" data-el="hud-crystals">0</span></div>
          <div class="neon-quest-stat"><span class="neon-quest-stat-label">Stage</span><span class="neon-quest-stat-val neon-quest-stat-val--purple" data-el="hud-stage">1-1</span></div>
          <div class="neon-quest-stat"><span class="neon-quest-stat-label">Key</span><span class="neon-quest-stat-val neon-quest-stat-val--green" data-el="hud-key">N/A</span></div>
          <div class="neon-quest-stat"><span class="neon-quest-stat-label" data-el="hud-timer-label">Time</span><span class="neon-quest-stat-val" data-el="hud-timer">0s</span></div>
        </section>

        <main class="neon-quest-stage-wrap">
          <div class="neon-quest-stage" data-el="stage">
            <canvas class="neon-quest-canvas" data-el="canvas" aria-label="Neon Quest Platformer Arena"></canvas>

            <div class="neon-quest-boss-hud neon-quest-hidden" data-el="boss-hud">
              <div class="neon-quest-boss-name">
                <span data-el="boss-name">BOSS</span>
                <span data-el="boss-hp-text">100%</span>
              </div>
              <div class="neon-quest-boss-track"><div class="neon-quest-boss-fill" data-el="boss-fill"></div></div>
            </div>

            <!-- MAIN MENU -->
            <section class="neon-quest-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="neon-quest-modal">
                <p class="neon-quest-tag">RUN. SLASH. CONQUER.</p>
                <h2 class="neon-quest-title">NEON QUEST</h2>
                <p class="neon-quest-desc">Explore 4 cyberpunk worlds, battle enemy drones &amp; world bosses, collect crystals, and upgrade your cyber runner.</p>
                <div class="neon-quest-modes">
                  <button type="button" class="neon-quest-mode-btn is-active" data-mode="story"><span class="neon-quest-mode-name">STORY MODE</span><span class="neon-quest-mode-sub">4 Worlds &bull; 20 Levels</span></button>
                  <button type="button" class="neon-quest-mode-btn" data-mode="time"><span class="neon-quest-mode-name">TIME CHALLENGE</span><span class="neon-quest-mode-sub">60s Speedrun</span></button>
                  <button type="button" class="neon-quest-mode-btn" data-mode="survival"><span class="neon-quest-mode-name">SURVIVAL</span><span class="neon-quest-mode-sub">1-Life Hardcore</span></button>
                  <button type="button" class="neon-quest-mode-btn" data-mode="bossrush"><span class="neon-quest-mode-name">BOSS RUSH</span><span class="neon-quest-mode-sub">4 World Bosses</span></button>
                </div>
                <div class="neon-quest-btn-stack">
                  <button type="button" class="neon-quest-btn neon-quest-btn--primary" data-action="start">PLAY</button>
                  <div class="neon-quest-btn-row">
                    <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-action="worlds">WORLDS</button>
                    <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-action="upgrades">UPGRADES</button>
                    <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-action="settings">SETTINGS</button>
                  </div>
                </div>
              </div>
            </section>

            <!-- WORLD SELECT -->
            <section class="neon-quest-overlay" data-el="overlay-worlds" hidden aria-label="World Select">
              <div class="neon-quest-modal">
                <p class="neon-quest-tag">SELECT SECTOR</p>
                <h2 class="neon-quest-title">4 WORLDS</h2>
                <div class="neon-quest-worlds" data-el="world-grid"></div>
                <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-action="menu">BACK</button>
              </div>
            </section>

            <!-- LEVEL SELECT -->
            <section class="neon-quest-overlay" data-el="overlay-levels" hidden aria-label="Level Select">
              <div class="neon-quest-modal">
                <p class="neon-quest-tag" data-el="ls-world-name">CYBER CITY</p>
                <h2 class="neon-quest-title">SELECT LEVEL</h2>
                <div class="neon-quest-level-grid" data-el="level-grid"></div>
                <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-action="worlds">BACK TO WORLDS</button>
              </div>
            </section>

            <!-- UPGRADES -->
            <section class="neon-quest-overlay" data-el="overlay-upgrades" hidden aria-label="Upgrades">
              <div class="neon-quest-modal">
                <p class="neon-quest-tag">CYBERNETIC LAB</p>
                <h2 class="neon-quest-title">UPGRADES</h2>
                <p class="neon-quest-desc">Available Crystals: <strong data-el="upg-crystals">0</strong></p>
                <div class="neon-quest-upgrade-list" data-el="upg-list"></div>
                <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-action="menu">BACK</button>
              </div>
            </section>

            <!-- SETTINGS -->
            <section class="neon-quest-overlay" data-el="overlay-settings" hidden aria-label="Settings">
              <div class="neon-quest-modal">
                <p class="neon-quest-tag">SYSTEM CONFIG</p>
                <h2 class="neon-quest-title">SETTINGS</h2>
                <div class="neon-quest-btn-stack" style="margin-bottom:12px">
                  <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-action="sound"><span data-el="set-sfx">SFX: ON</span></button>
                  <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-action="music"><span data-el="set-bgm">MUSIC: ON</span></button>
                </div>
                <div class="neon-quest-volume-row">
                  <label for="nq-vol">Volume</label>
                  <input id="nq-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
                <button type="button" class="neon-quest-btn neon-quest-btn--primary" data-action="menu">SAVE &amp; BACK</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="neon-quest-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="neon-quest-modal">
                <p class="neon-quest-tag">RUNNER STANDBY</p>
                <h2 class="neon-quest-title">PAUSED</h2>
                <div class="neon-quest-btn-stack">
                  <button type="button" class="neon-quest-btn neon-quest-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-action="restart">RESTART LEVEL</button>
                  <button type="button" class="neon-quest-btn neon-quest-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- LEVEL COMPLETE -->
            <section class="neon-quest-overlay" data-el="overlay-complete" hidden aria-label="Level Complete">
              <div class="neon-quest-modal">
                <p class="neon-quest-tag">PORTAL REACHED</p>
                <h2 class="neon-quest-title">LEVEL COMPLETE!</h2>
                <div class="neon-quest-go-grid">
                  <div class="neon-quest-go-box"><span class="neon-quest-go-label">Stars</span><span class="neon-quest-go-val" data-el="lc-stars">★★★</span></div>
                  <div class="neon-quest-go-box"><span class="neon-quest-go-label">Score</span><span class="neon-quest-go-val" data-el="lc-score">0</span></div>
                </div>
                <div class="neon-quest-btn-stack">
                  <button type="button" class="neon-quest-btn neon-quest-btn--primary" data-action="next">NEXT LEVEL</button>
                  <button type="button" class="neon-quest-btn neon-quest-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="neon-quest-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="neon-quest-modal">
                <p class="neon-quest-tag neon-quest-tag--danger">SIGNAL TERMINATED</p>
                <h2 class="neon-quest-title">GAME OVER</h2>
                <div class="neon-quest-go-grid">
                  <div class="neon-quest-go-box"><span class="neon-quest-go-label">Score</span><span class="neon-quest-go-val" data-el="go-score">0</span></div>
                  <div class="neon-quest-go-box"><span class="neon-quest-go-label">Best Score</span><span class="neon-quest-go-val" data-el="go-best">0</span></div>
                </div>
                <div class="neon-quest-btn-stack">
                  <button type="button" class="neon-quest-btn neon-quest-btn--primary" data-action="restart">RETRY LEVEL</button>
                  <button type="button" class="neon-quest-btn neon-quest-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="neon-quest-controls-bar" data-el="touch-bar">
            <div class="neon-quest-move-pad">
              <button type="button" class="neon-quest-touch-btn" data-touch="left" aria-label="Move Left">&larr;</button>
              <button type="button" class="neon-quest-touch-btn" data-touch="right" aria-label="Move Right">&rarr;</button>
            </div>
            <div class="neon-quest-act-pad">
              <button type="button" class="neon-quest-touch-btn" data-touch="dash">DASH</button>
              <button type="button" class="neon-quest-touch-btn" data-touch="attack">FIRE</button>
              <button type="button" class="neon-quest-touch-btn" data-touch="jump">JUMP</button>
            </div>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".neon-quest-app");
    this.els = {};
    this.root.querySelectorAll("[data-el]").forEach((el) => {
      this.els[el.getAttribute("data-el")] = el;
    });
    this.els.pauseBtn = this.root.querySelector('[data-action="pause"]');
    this.els.restartBtn = this.root.querySelector('[data-action="restart"]');
    this.els.modeBtns = this.root.querySelectorAll("[data-mode]");
    this.ctx = this.els.canvas.getContext("2d");
  }

  _bindEvents() {
    this._onClick = (e) => {
      const modeBtn = e.target.closest("[data-mode]");
      if (modeBtn) {
        this.audio.click();
        this.mode = modeBtn.getAttribute("data-mode");
        this.els.modeBtns.forEach((b) => b.classList.toggle("is-active", b === modeBtn));
        return;
      }

      const worldBtn = e.target.closest("[data-world]");
      if (worldBtn) {
        this.audio.click();
        this.selectedWorld = Number(worldBtn.getAttribute("data-world"));
        this._renderLevelSelect();
        this._setState(GAME_STATES.LEVEL_SELECT);
        return;
      }

      const lvlBtn = e.target.closest("[data-lvl]");
      if (lvlBtn) {
        this.audio.click();
        this.currentLevelIdx = Number(lvlBtn.getAttribute("data-lvl"));
        this.mode = "story";
        this.startLevel(this.currentLevelIdx);
        return;
      }

      const upgBtn = e.target.closest("[data-upg]");
      if (upgBtn) {
        this._buyUpgrade(upgBtn.getAttribute("data-upg"));
        return;
      }

      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const act = btn.getAttribute("data-action");
      if (act === "start") this.start();
      else if (act === "pause") this.togglePause();
      else if (act === "resume") this.resume();
      else if (act === "restart") this.restart();
      else if (act === "next") {
        const nextIdx = this.mode === "bossrush" ? this.currentLevelIdx + 5 : this.currentLevelIdx + 1;
        if (nextIdx < LEVELS.length) this.startLevel(nextIdx);
        else this.goToMenu();
      } else if (act === "menu") this.goToMenu();
      else if (act === "worlds") {
        this.audio.click();
        this._renderWorldSelect();
        this._setState(GAME_STATES.WORLD_SELECT);
      } else if (act === "upgrades") {
        this.audio.click();
        this._renderUpgrades();
        this._setState(GAME_STATES.UPGRADES);
      } else if (act === "settings") {
        this.audio.click();
        this._setState(GAME_STATES.SETTINGS);
      } else if (act === "sound") {
        const next = !this.audio.soundEnabled;
        this.audio.setSound(next);
        this.storage.data.soundEnabled = next;
        this.storage.save();
        this._syncSettingsUI();
        if (next) this.audio.click();
      } else if (act === "music") {
        const next = !this.audio.musicEnabled;
        this.audio.setMusic(next);
        this.storage.data.musicEnabled = next;
        this.storage.save();
        this._syncSettingsUI();
        this.audio.click();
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
      if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.PAUSED) return;
      if (e.code === "Escape") { e.preventDefault(); this.togglePause(); return; }
      if (this.state !== GAME_STATES.PLAYING) return;

      if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); this.keys.left = true; }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); this.keys.right = true; }
      else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        if (!e.repeat) this._doJump();
      } else if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        e.preventDefault();
        this._doDash();
      } else if (e.code === "KeyJ") {
        e.preventDefault();
        this._doAttack();
      }
    };

    this._onKeyUp = (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") this.keys.left = false;
      else if (e.code === "ArrowRight" || e.code === "KeyD") this.keys.right = false;
    };

    this._onTouchDown = (e) => {
      const tBtn = e.target.closest("[data-touch]");
      if (!tBtn || this.state !== GAME_STATES.PLAYING) return;
      e.preventDefault();
      const act = tBtn.getAttribute("data-touch");
      if (act === "left") this.keys.left = true;
      else if (act === "right") this.keys.right = true;
      else if (act === "jump") this._doJump();
      else if (act === "dash") this._doDash();
      else if (act === "attack") this._doAttack();
    };

    this._onTouchUp = () => {
      this.keys.left = false;
      this.keys.right = false;
    };

    this._onVisibility = () => {
      if (document.hidden && this.state === GAME_STATES.PLAYING) this.pause();
    };

    this.root.addEventListener("click", this._onClick);
    this.els["vol-slider"].value = String(Math.round(this.audio.volume * 100));
    this.els["vol-slider"].addEventListener("input", this._onVolInput);
    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    window.addEventListener("keyup", this._onKeyUp);
    this.els["touch-bar"].addEventListener("pointerdown", this._onTouchDown);
    window.addEventListener("pointerup", this._onTouchUp);
    window.addEventListener("pointercancel", this._onTouchUp);
    document.addEventListener("visibilitychange", this._onVisibility);

    this._resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(150, Math.floor(entry.contentRect.height));
        this.els.canvas.width = Math.floor(w * dpr);
        this.els.canvas.height = Math.floor(h * dpr);
        this._scaleX = w / W;
        this._scaleY = h / H;
        this._dpr = dpr;
      }
    });
    this._resizeObserver.observe(this.els.stage);
  }

  _syncSettingsUI() {
    this.els["sound-label"].textContent = this.audio.soundEnabled ? "SFX: ON" : "SFX: OFF";
    this.els["set-sfx"].textContent = this.audio.soundEnabled ? "SFX: ON" : "SFX: OFF";
    this.els["set-bgm"].textContent = this.audio.musicEnabled ? "MUSIC: ON" : "MUSIC: OFF";
  }

  _renderWorldSelect() {
    const grid = this.els["world-grid"];
    grid.innerHTML = "";
    WORLDS.forEach((w, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "neon-quest-world-btn";
      btn.setAttribute("data-world", String(idx));
      btn.innerHTML = `<span class="neon-quest-mode-name">${w.name}</span><span class="neon-quest-mode-sub">${w.subtitle}</span>`;
      grid.appendChild(btn);
    });
  }

  _renderLevelSelect() {
    this.els["ls-world-name"].textContent = WORLDS[this.selectedWorld].name.toUpperCase();
    const grid = this.els["level-grid"];
    grid.innerHTML = "";
    for (let s = 0; s < 5; s++) {
      const idx = this.selectedWorld * 5 + s;
      const stars = this.storage.data.starsByLevel[idx] || 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "neon-quest-lvl-btn";
      btn.setAttribute("data-lvl", String(idx));
      btn.innerHTML = `<span>${this.selectedWorld + 1}-${s + 1}</span><span class="neon-quest-lvl-stars">${stars > 0 ? "★".repeat(stars) : s === 4 ? "BOSS" : "···"}</span>`;
      grid.appendChild(btn);
    }
  }

  _renderUpgrades() {
    this.els["upg-crystals"].textContent = String(this.storage.data.crystals);
    const list = this.els["upg-list"];
    const defs = [
      { id: "hp", name: "Max Health (+1)", cost: 10 },
      { id: "atk", name: "Blaster Power (+1)", cost: 12 },
      { id: "dash", name: "Dash Recharge (-20%)", cost: 10 },
      { id: "speed", name: "Runner Speed (+10%)", cost: 8 }
    ];
    list.innerHTML = "";
    defs.forEach((d) => {
      const lv = this.storage.data.upgrades[d.id] || 0;
      const cost = d.cost * (lv + 1);
      const row = document.createElement("div");
      row.className = "neon-quest-upgrade-row";
      row.innerHTML = `
        <div><strong>${d.name}</strong> (Lv.${lv}/3)</div>
        <button type="button" class="neon-quest-btn neon-quest-btn--secondary" data-upg="${d.id}" ${lv >= 3 || this.storage.data.crystals < cost ? "disabled" : ""}>
          ${lv >= 3 ? "MAX" : `${cost} 💎`}
        </button>
      `;
      list.appendChild(row);
    });
  }

  _buyUpgrade(id) {
    const lv = this.storage.data.upgrades[id] || 0;
    const baseCosts = { hp: 10, atk: 12, dash: 10, speed: 8 };
    const cost = (baseCosts[id] || 10) * (lv + 1);
    if (lv >= 3 || this.storage.data.crystals < cost) return;
    this.storage.data.crystals -= cost;
    this.storage.data.upgrades[id] = lv + 1;
    this.storage.save();
    this.audio.crystal();
    this._renderUpgrades();
  }

  _setState(nextState) {
    this.state = nextState;
    this.els["overlay-menu"].hidden = nextState !== GAME_STATES.MAIN_MENU;
    this.els["overlay-worlds"].hidden = nextState !== GAME_STATES.WORLD_SELECT;
    this.els["overlay-levels"].hidden = nextState !== GAME_STATES.LEVEL_SELECT;
    this.els["overlay-upgrades"].hidden = nextState !== GAME_STATES.UPGRADES;
    this.els["overlay-settings"].hidden = nextState !== GAME_STATES.SETTINGS;
    this.els["overlay-pause"].hidden = nextState !== GAME_STATES.PAUSED;
    this.els["overlay-complete"].hidden = nextState !== GAME_STATES.LEVEL_COMPLETE;
    this.els["overlay-gameover"].hidden = nextState !== GAME_STATES.GAME_OVER;

    const active = nextState === GAME_STATES.PLAYING || nextState === GAME_STATES.PAUSED;
    this.els.pauseBtn.disabled = !active;
    this.els.restartBtn.disabled = !active;
    this.els["pause-label"].textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";
    this._syncHUD();
  }

  start() {
    this.audio.unlock();
    this.audio.click();
    if (this.mode === "bossrush") this.startLevel(4);
    else this.startLevel(this.currentLevelIdx || 0);
  }

  startLevel(idx) {
    this.currentLevelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    const lvl = LEVELS[this.currentLevelIdx];
    this.levelData = lvl;
    this.elapsed = 0;
    this.tookDamage = false;
    this.timeLeft = this.mode === "time" ? 60 : null;

    const upg = this.storage.data.upgrades;
    const maxHp = this.mode === "survival" ? 1 : 4 + (upg.hp || 0);
    this.player = {
      x: lvl.spawn.x,
      y: lvl.spawn.y,
      vx: 0,
      vy: 0,
      w: 26,
      h: 38,
      facing: 1,
      grounded: false,
      jumpsLeft: 2,
      coyote: 0,
      hp: maxHp,
      maxHp,
      shield: 0,
      dashTimer: 0,
      dashCd: 0,
      atkCd: 0,
      iFrames: 0,
      hasKey: !lvl.requiresKey,
      animPhase: 0
    };

    this.platforms = lvl.platforms.map((p) => ({ ...p, baseX: p.x, dir: 1, fallTimer: -1, fallen: false }));
    this.hazards = lvl.hazards.map((h) => ({ ...h, timer: 0, active: true }));
    this.collectibles = lvl.collectibles.map((c) => ({ ...c, collected: false }));
    this.enemies = lvl.enemies.map((e) => ({ ...e, dead: false, shootTimer: 1.5 }));
    this.bullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.cameraX = 0;

    if (lvl.isBoss && lvl.bossDef) {
      this.boss = { ...lvl.bossDef, maxHp: lvl.bossDef.hp, vx: -lvl.bossDef.speed, fireTimer: 1.2, dead: false };
      this.els["boss-hud"].classList.remove("neon-quest-hidden");
      this.els["boss-name"].textContent = this.boss.name;
      this.audio.bossWarn();
    } else {
      this.boss = null;
      this.els["boss-hud"].classList.add("neon-quest-hidden");
    }

    this.audio.startMusic();
    this._setState(GAME_STATES.PLAYING);
  }

  _doJump() {
    if (this.player.grounded || this.player.coyote > 0) {
      this.player.vy = -520;
      this.player.grounded = false;
      this.player.coyote = 0;
      this.player.jumpsLeft = 1;
      this.audio.jump();
    } else if (this.player.jumpsLeft > 0) {
      this.player.vy = -480;
      this.player.jumpsLeft = 0;
      this.audio.doubleJump();
    }
  }

  _doDash() {
    if (this.player.dashCd > 0) return;
    const cdReduce = (this.storage.data.upgrades.dash || 0) * 0.16;
    this.player.dashTimer = 0.18;
    this.player.dashCd = Math.max(0.35, 0.9 - cdReduce);
    this.player.vx = this.player.facing * 620;
    this.player.vy = 0;
    this.audio.dash();
  }

  _doAttack() {
    if (this.player.atkCd > 0) return;
    this.player.atkCd = 0.25;
    this.audio.attack();
    this.bullets.push({
      x: this.player.x + this.player.facing * 20,
      y: this.player.y + 14,
      vx: this.player.facing * 580,
      dmg: 1 + (this.storage.data.upgrades.atk || 0),
      life: 1.1
    });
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
    this.startLevel(this.currentLevelIdx);
  }

  goToMenu() {
    this.audio.click();
    this.audio.stopMusic();
    this._setState(GAME_STATES.MAIN_MENU);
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
    this.elapsed += dt;
    if (this.timeLeft !== null) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this._triggerGameOver();
        return;
      }
    }

    const p = this.player;
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.atkCd > 0) p.atkCd = Math.max(0, p.atkCd - dt);
    if (p.iFrames > 0) p.iFrames = Math.max(0, p.iFrames - dt);
    if (p.shield > 0) p.shield = Math.max(0, p.shield - dt);

    const moveSpd = 260 * (1 + (this.storage.data.upgrades.speed || 0) * 0.1);
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
    } else {
      const dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      p.vx = dir * moveSpd;
      if (dir !== 0) {
        p.facing = dir;
        p.animPhase += dt * 14;
      }
      p.vy = Math.min(720, p.vy + 1350 * dt);
    }

    // Update platforms
    for (const plat of this.platforms) {
      if (plat.type === "moving") {
        plat.x += plat.speed * plat.dir * dt;
        if (plat.x > plat.baseX + plat.rangeX || plat.x < plat.baseX - plat.rangeX) plat.dir *= -1;
      } else if (plat.type === "falling" && plat.fallTimer > 0) {
        plat.fallTimer -= dt;
        if (plat.fallTimer <= 0) plat.fallen = true;
      }
    }

    // Horizontal move
    p.x = Math.max(0, Math.min(this.levelData.width - p.w, p.x + p.vx * dt));

    // Vertical move & platform landing
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.grounded = false;

    for (const plat of this.platforms) {
      if (plat.fallen) continue;
      if (p.vy >= 0 && p.x + p.w > plat.x && p.x < plat.x + plat.w && prevBottom <= plat.y + 8 && p.y + p.h >= plat.y) {
        p.y = plat.y - p.h;
        p.vy = 0;
        p.grounded = true;
        p.jumpsLeft = 2;
        p.coyote = 0.1;
        if (plat.type === "falling" && plat.fallTimer < 0) plat.fallTimer = 0.55;
      }
    }
    if (!p.grounded && p.coyote > 0) p.coyote = Math.max(0, p.coyote - dt);

    // Pit fall
    if (p.y > H + 60) {
      this._damagePlayer(true);
      if (this.state === GAME_STATES.PLAYING) {
        p.x = this.levelData.spawn.x;
        p.y = this.levelData.spawn.y;
        p.vx = 0;
        p.vy = 0;
      }
    }

    // Hazards
    for (const h of this.hazards) {
      if (h.type === "laser") {
        h.timer += dt;
        h.active = (h.timer % h.period) < h.period * 0.55;
      }
      if (h.active && p.x + p.w > h.x && p.x < h.x + h.w && p.y + p.h > h.y && p.y < h.y + h.h) {
        this._damagePlayer(false);
      }
    }

    // Collectibles
    for (const c of this.collectibles) {
      if (c.collected) continue;
      if (Math.hypot(p.x + p.w / 2 - c.x, p.y + p.h / 2 - c.y) < 26) {
        c.collected = true;
        this.audio.crystal();
        if (c.type === "crystal" || c.type === "coin") {
          this.score += 10;
          this.runCrystals += 1;
          this.storage.data.crystals += 1;
          this.storage.save();
        } else if (c.type === "key") {
          p.hasKey = true;
          this.score += 25;
        } else if (c.type === "health") {
          p.hp = Math.min(p.maxHp, p.hp + 1);
        } else if (c.type === "shield") {
          p.shield = 8;
        }
        this.options.onScoreChange?.(this.score);
      }
    }

    // Bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.life -= dt;
      if (b.life <= 0) {
        this.bullets.splice(i, 1);
        continue;
      }
      if (this.boss && !this.boss.dead && Math.hypot(b.x - this.boss.x, b.y - this.boss.y) < 44) {
        this.boss.hp -= b.dmg * 12;
        this.bullets.splice(i, 1);
        this.audio.hit();
        if (this.boss.hp <= 0) {
          this.boss.dead = true;
          this.score += 500;
          this.els["boss-hud"].classList.add("neon-quest-hidden");
        }
        continue;
      }
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(b.x - e.x, b.y - e.y) < 22) {
          e.hp -= b.dmg;
          this.bullets.splice(i, 1);
          this.audio.hit();
          if (e.hp <= 0) {
            e.dead = true;
            this.score += 50;
            this.options.onScoreChange?.(this.score);
          }
          break;
        }
      }
    }

    // Enemies
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.kind !== "turret") {
        e.x += e.vx * dt;
        if (e.x < e.minX || e.x > e.maxX) e.vx *= -1;
      }
      if (e.kind === "turret" || e.kind === "elite") {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = 2.0;
          this.enemyBullets.push({ x: e.x, y: e.y, vx: p.x < e.x ? -220 : 220, vy: 0, life: 2.2 });
        }
      }
      if (Math.hypot(p.x + p.w / 2 - e.x, p.y + p.h / 2 - e.y) < 26) {
        this._damagePlayer(false);
      }
    }

    // Boss AI
    if (this.boss && !this.boss.dead) {
      const b = this.boss;
      const spdMult = b.hp < b.maxHp * 0.5 ? 1.45 : 1;
      b.x += b.vx * spdMult * dt;
      if (b.x < 120 || b.x > this.levelData.width - 100) b.vx *= -1;
      b.fireTimer -= dt;
      if (b.fireTimer <= 0) {
        b.fireTimer = b.hp < b.maxHp * 0.5 ? 1.1 : 1.7;
        const dir = p.x < b.x ? -1 : 1;
        this.enemyBullets.push({ x: b.x, y: b.y + 10, vx: dir * 240, vy: 0, life: 2.5 });
      }
      const pct = Math.max(0, Math.round((b.hp / b.maxHp) * 100));
      this.els["boss-hp-text"].textContent = `${pct}%`;
      this.els["boss-fill"].style.width = `${pct}%`;
      if (Math.hypot(p.x + p.w / 2 - b.x, p.y + p.h / 2 - b.y) < 42) {
        this._damagePlayer(false);
      }
    }

    // Enemy Bullets
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const eb = this.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      eb.life -= dt;
      if (eb.life <= 0) {
        this.enemyBullets.splice(i, 1);
        continue;
      }
      if (Math.hypot(eb.x - (p.x + p.w / 2), eb.y - (p.y + p.h / 2)) < 20) {
        this.enemyBullets.splice(i, 1);
        this._damagePlayer(false);
      }
    }

    // Portal check
    const portal = this.levelData.portal;
    const bossCleared = !this.boss || this.boss.dead;
    if (p.hasKey && bossCleared && Math.hypot(p.x + p.w / 2 - portal.x, p.y + p.h / 2 - portal.y) < 34) {
      this._handleLevelComplete();
    }

    this.cameraX = Math.max(0, Math.min(this.levelData.width - W, p.x - W * 0.35));
    this._syncHUD();
  }

  _damagePlayer(ignoreShield) {
    const p = this.player;
    if (p.iFrames > 0) return;
    if (!ignoreShield && p.shield > 0) {
      p.shield = 0;
      p.iFrames = 1.0;
      this.audio.hit();
      return;
    }
    p.hp -= 1;
    p.iFrames = 1.2;
    this.tookDamage = true;
    this.audio.hit();
    this.els.stage.classList.remove("is-shaking");
    void this.els.stage.offsetWidth;
    this.els.stage.classList.add("is-shaking");

    if (p.hp <= 0) this._triggerGameOver();
  }

  _handleLevelComplete() {
    this.audio.levelClear();
    const noDmg = this.tookDamage ? 0 : 100;
    this.score += 200 + noDmg;
    const stars = this.tookDamage ? 2 : 3;

    if (this.score > this.storage.data.bestScore) this.storage.data.bestScore = this.score;
    if (this.currentLevelIdx + 1 > this.storage.data.unlockedLevel) {
      this.storage.data.unlockedLevel = Math.min(LEVELS.length - 1, this.currentLevelIdx + 1);
    }
    this.storage.data.starsByLevel[this.currentLevelIdx] = Math.max(stars, this.storage.data.starsByLevel[this.currentLevelIdx] || 0);
    this.storage.save();

    this.els["lc-stars"].textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    this.els["lc-score"].textContent = String(this.score);
    this.options.onLevelComplete?.({ level: this.currentLevelIdx + 1, score: this.score, stars });
    this._setState(GAME_STATES.LEVEL_COMPLETE);
  }

  _triggerGameOver() {
    this.audio.stopMusic();
    if (this.score > this.storage.data.bestScore) {
      this.storage.data.bestScore = this.score;
      this.storage.save();
    }
    this.els["go-score"].textContent = String(this.score);
    this.els["go-best"].textContent = String(this.storage.data.bestScore);
    this._setState(GAME_STATES.GAME_OVER);
    this.options.onGameOver?.({ score: this.score, level: this.currentLevelIdx + 1 });
  }

  _syncHUD() {
    const lvl = this.levelData || LEVELS[0];
    this.els["hud-hp"].textContent = `${Math.max(0, this.player.hp)}/${this.player.maxHp}`;
    this.els["hud-score"].textContent = String(this.score);
    this.els["hud-crystals"].textContent = String(this.storage.data.crystals);
    this.els["hud-stage"].textContent = `${lvl.worldIdx + 1}-${lvl.stageIdx + 1}`;
    this.els["hud-key"].textContent = lvl.requiresKey ? (this.player.hasKey ? "FOUND ✓" : "NEEDED") : "N/A";
    this.els["hud-timer"].textContent = this.timeLeft !== null ? `${Math.max(0, Math.ceil(this.timeLeft))}s` : `${Math.floor(this.elapsed)}s`;
  }

  _render() {
    const ctx = this.ctx;
    const sx = (this._scaleX || 1) * (this._dpr || 1);
    const sy = (this._scaleY || 1) * (this._dpr || 1);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    const wTheme = WORLDS[this.levelData?.worldIdx || 0];
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, wTheme.bgTop);
    grad.addColorStop(1, wTheme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (!this.levelData) return;

    ctx.save();
    ctx.translate(-this.cameraX, 0);

    // Platforms
    for (const plat of this.platforms) {
      if (plat.fallen) continue;
      ctx.fillStyle = plat.type === "falling" ? "#7c2d12" : plat.type === "moving" ? "#0f172a" : "#0b132b";
      ctx.strokeStyle = plat.type === "falling" ? "#f97316" : wTheme.accent;
      ctx.lineWidth = 2;
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    }

    // Hazards
    for (const h of this.hazards) {
      if (!h.active) continue;
      ctx.fillStyle = h.type === "laser" ? "#ff2a85" : "#ef4444";
      ctx.fillRect(h.x, h.y, h.w, h.h);
    }

    // Collectibles
    for (const c of this.collectibles) {
      if (c.collected) continue;
      ctx.fillStyle =
        c.type === "crystal" ? "#00f3ff" :
        c.type === "coin" ? "#fbbf24" :
        c.type === "key" ? "#fde047" :
        c.type === "health" ? "#00ff88" : "#b026ff";
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.type === "key" ? 11 : 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Portal
    const pt = this.levelData.portal;
    const unlocked = this.player.hasKey && (!this.boss || this.boss.dead);
    ctx.strokeStyle = unlocked ? "#00ff88" : "#64748b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 24, 0, Math.PI * 2);
    ctx.stroke();

    // Enemies
    for (const e of this.enemies) {
      if (e.dead) continue;
      ctx.fillStyle = e.kind === "drone" ? "#b026ff" : e.kind === "turret" ? "#f97316" : "#ff2a85";
      ctx.fillRect(e.x - 14, e.y - 14, 28, 28);
    }

    // Boss
    if (this.boss && !this.boss.dead) {
      ctx.fillStyle = this.boss.color;
      ctx.beginPath();
      ctx.arc(this.boss.x, this.boss.y, 38, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bullets
    ctx.fillStyle = "#00f3ff";
    for (const b of this.bullets) ctx.fillRect(b.x - 6, b.y - 3, 12, 6);
    ctx.fillStyle = "#ff2a85";
    for (const eb of this.enemyBullets) {
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player
    const p = this.player;
    ctx.save();
    if (p.iFrames > 0 && Math.floor(this.elapsed * 16) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = p.dashTimer > 0 ? "#fbbf24" : "#00f3ff";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = "#040817";
    ctx.fillRect(p.facing > 0 ? p.x + 14 : p.x + 4, p.y + 8, 8, 6);
    if (p.shield > 0) {
      ctx.strokeStyle = "#b026ff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this._resizeObserver.disconnect();
    this.root.removeEventListener("click", this._onClick);
    this.els["vol-slider"].removeEventListener("input", this._onVolInput);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    this.els["touch-bar"].removeEventListener("pointerdown", this._onTouchDown);
    window.removeEventListener("pointerup", this._onTouchUp);
    window.removeEventListener("pointercancel", this._onTouchUp);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

export function createNeonQuestGame(container, options = {}) {
  if (!container) throw new Error("createNeonQuestGame requires a valid DOM container.");
  const game = new NeonQuestGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createNeonQuestGame = createNeonQuestGame;

const standaloneRoot = document.getElementById("neon-quest-root");
if (standaloneRoot) {
  createNeonQuestGame(standaloneRoot);
}
