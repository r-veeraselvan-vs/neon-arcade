/* ==========================================================================
   NEON DRIFT – HIGHWAY RUSH
   Highway Racing Engine, 8 Cars, 5 Upgrades, Police Pursuit & Public API
   ========================================================================== */

const W = 800;
const H = 600;
const ROAD_LEFT = 170;
const ROAD_RIGHT = 630;
const ROAD_W = ROAD_RIGHT - ROAD_LEFT;
const LANES = 4;
const LANE_W = ROAD_W / LANES;
const STORAGE_KEY = "neon_drift_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  GARAGE: "GARAGE",
  SETTINGS: "SETTINGS",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER"
};

const VEHICLES = [
  { id: "spectre", name: "Spectre GT", color: "#00f3ff", cost: 0, topSpeed: 420, accel: 260, handling: 320, nitro: 100 },
  { id: "viper", name: "Cyber Viper", color: "#00ff88", cost: 120, topSpeed: 450, accel: 280, handling: 340, nitro: 110 },
  { id: "pulse", name: "Pulse Coupé", color: "#ff2a85", cost: 250, topSpeed: 470, accel: 300, handling: 350, nitro: 115 },
  { id: "nova", name: "Nova Interceptor", color: "#fbbf24", cost: 400, topSpeed: 495, accel: 320, handling: 365, nitro: 125 },
  { id: "apex", name: "Apex Phantom", color: "#b026ff", cost: 600, topSpeed: 520, accel: 340, handling: 380, nitro: 130 },
  { id: "volt", name: "Volt Striker", color: "#38bdf8", cost: 850, topSpeed: 545, accel: 360, handling: 395, nitro: 140 },
  { id: "hyperion", name: "Hyperion X", color: "#f97316", cost: 1150, topSpeed: 575, accel: 385, handling: 410, nitro: 150 },
  { id: "omega", name: "Omega Hypercar", color: "#ffffff", cost: 1600, topSpeed: 610, accel: 420, handling: 430, nitro: 165 }
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getTodaySeed() {
  const d = new Date();
  const key = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return { key, seed: Number(key) };
}

class StorageManager {
  constructor() {
    this.data = this.load();
  }

  _defaults() {
    return {
      bestScore: 0,
      bestDistance: 0,
      coins: 150,
      unlockedCars: ["spectre"],
      selectedCar: "spectre",
      upgrades: { engine: 0, handling: 0, brakes: 0, nitro: 0, durability: 0 },
      dailyCompleted: {},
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
        bestDistance: num(p.bestDistance, 0),
        coins: num(p.coins, 150),
        unlockedCars: Array.isArray(p.unlockedCars) && p.unlockedCars.length ? p.unlockedCars : ["spectre"],
        selectedCar: typeof p.selectedCar === "string" ? p.selectedCar : "spectre",
        upgrades: {
          engine: num(p.upgrades?.engine, 0),
          handling: num(p.upgrades?.handling, 0),
          brakes: num(p.upgrades?.brakes, 0),
          nitro: num(p.upgrades?.nitro, 0),
          durability: num(p.upgrades?.durability, 0)
        },
        dailyCompleted: p.dailyCompleted && typeof p.dailyCompleted === "object" ? p.dailyCompleted : {},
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

  setSound(v) { this.soundEnabled = Boolean(v); }
  setMusic(v) {
    this.musicEnabled = Boolean(v);
    if (!this.musicEnabled) this.stopMusic();
  }
  setVolume(v) { this.volume = Math.min(1, Math.max(0, Number(v) || 0)); }

  unlock() {
    if (!this.soundEnabled && !this.musicEnabled) return;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }

  tone({ freq = 440, endFreq = null, duration = 0.09, type = "sine", gain = 0.11, delay = 0 }) {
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
  coin() { this.tone({ freq: 760, endFreq: 1180, duration: 0.08, gain: 0.1 }); }
  nearMiss() { this.tone({ freq: 520, endFreq: 980, duration: 0.12, type: "triangle", gain: 0.11 }); }
  nitro() { this.tone({ freq: 240, endFreq: 480, duration: 0.12, type: "sawtooth", gain: 0.08 }); }
  siren() { this.tone({ freq: 620, endFreq: 880, duration: 0.2, type: "sine", gain: 0.08 }); }
  crash() { this.tone({ freq: 180, endFreq: 45, duration: 0.3, type: "sawtooth", gain: 0.16 }); }

  startMusic() {
    if (!this.musicEnabled || this.bgmTimer) return;
    const notes = [98, 98, 123.47, 146.83, 98, 98, 164.81, 146.83];
    this.bgmTimer = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running" || this.volume <= 0) return;
      const f = notes[this.bgmStep % notes.length];
      this.bgmStep += 1;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const vol = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, now);
      vol.gain.setValueAtTime(0.001, now);
      vol.gain.linearRampToValueAtTime(0.025 * this.volume, now + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
      osc.connect(vol);
      vol.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }, 210);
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

export class NeonDriftGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.musicEnabled, this.storage.data.volume);

    this.mode = "endless"; // endless | timetrial | traffic | police | daily
    this.score = 0;
    this.distance = 0;
    this.runCoins = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.dodgedCount = 0;
    this.timeLeft = null;
    this.pursuitActive = false;
    this.pursuitTimer = 0;
    this.roadOffset = 0;
    this.rng = Math.random;

    this.car = { x: W / 2, y: H - 105, w: 38, h: 68, speed: 240, nitro: 100, maxNitro: 100, hp: 1, driftAngle: 0, iFrames: 0 };
    this.inputs = { left: false, right: false, gas: false, brake: false, nitro: false, drift: false };

    this.traffic = [];
    this.coins = [];
    this.particles = [];
    this.popups = [];
    this.spawnTimer = 0.8;
    this.coinTimer = 1.2;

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
      <div class="neon-drift-app">
        <header class="neon-drift-header">
          <div class="neon-drift-brand-group">
            <button type="button" class="neon-drift-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="neon-drift-logo-wrap">
              <h1 class="neon-drift-logo">NEON <span class="neon-drift-logo-accent">DRIFT</span></h1>
              <p class="neon-drift-subtitle">HIGHWAY RUSH</p>
            </div>
          </div>
          <div class="neon-drift-header-actions">
            <button type="button" class="neon-drift-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Sound">
              <span aria-hidden="true">&#128266;</span>
              <span class="neon-drift-btn-label" data-el="sound-label">SFX: ON</span>
            </button>
            <button type="button" class="neon-drift-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (Esc)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="neon-drift-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="neon-drift-icon-btn" data-action="restart" aria-label="Restart Run" title="Restart" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="neon-drift-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="neon-drift-hud" aria-label="Game HUD">
          <div class="neon-drift-stat"><span class="neon-drift-stat-label">Speed</span><span class="neon-drift-stat-val" data-el="hud-speed">0 km/h</span></div>
          <div class="neon-drift-stat"><span class="neon-drift-stat-label">Distance</span><span class="neon-drift-stat-val neon-drift-stat-val--purple" data-el="hud-dist">0 m</span></div>
          <div class="neon-drift-stat"><span class="neon-drift-stat-label">Score</span><span class="neon-drift-stat-val" data-el="hud-score">0</span></div>
          <div class="neon-drift-stat"><span class="neon-drift-stat-label">Coins</span><span class="neon-drift-stat-val neon-drift-stat-val--amber" data-el="hud-coins">0</span></div>
          <div class="neon-drift-stat"><span class="neon-drift-stat-label">Nitro</span><span class="neon-drift-stat-val neon-drift-stat-val--green" data-el="hud-nitro">100%</span></div>
          <div class="neon-drift-stat"><span class="neon-drift-stat-label">Combo</span><span class="neon-drift-stat-val neon-drift-stat-val--pink" data-el="hud-combo">1x</span></div>
          <div class="neon-drift-stat"><span class="neon-drift-stat-label">Pursuit</span><span class="neon-drift-stat-val neon-drift-stat-val--pink" data-el="hud-pursuit">CLEAR</span></div>
        </section>

        <main class="neon-drift-stage-wrap">
          <div class="neon-drift-stage" data-el="stage">
            <canvas class="neon-drift-canvas" data-el="canvas" aria-label="Neon Drift Highway"></canvas>

            <!-- MAIN MENU -->
            <section class="neon-drift-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="neon-drift-modal">
                <p class="neon-drift-tag">STEER. DRIFT. OUTRUN.</p>
                <h2 class="neon-drift-title">NEON DRIFT</h2>
                <p class="neon-drift-desc">Tear down futuristic neon highways, thread near-miss combos through traffic, and escape police interceptors.</p>
                <div class="neon-drift-modes">
                  <button type="button" class="neon-drift-mode-btn is-active" data-mode="endless"><span class="neon-drift-mode-name">ENDLESS HIGHWAY</span><span class="neon-drift-mode-sub">High Score Run</span></button>
                  <button type="button" class="neon-drift-mode-btn" data-mode="timetrial"><span class="neon-drift-mode-name">TIME TRIAL</span><span class="neon-drift-mode-sub">2,500m in 60s</span></button>
                  <button type="button" class="neon-drift-mode-btn" data-mode="traffic"><span class="neon-drift-mode-name">TRAFFIC CHALLENGE</span><span class="neon-drift-mode-sub">Dodge 40 Cars</span></button>
                  <button type="button" class="neon-drift-mode-btn" data-mode="police"><span class="neon-drift-mode-name">POLICE ESCAPE</span><span class="neon-drift-mode-sub">High Heat Pursuit</span></button>
                  <button type="button" class="neon-drift-mode-btn" data-mode="daily" style="grid-column: span 2"><span class="neon-drift-mode-name">DAILY CHALLENGE</span><span class="neon-drift-mode-sub" data-el="daily-status">Today's Seed</span></button>
                </div>
                <div class="neon-drift-btn-stack">
                  <button type="button" class="neon-drift-btn neon-drift-btn--primary" data-action="start">RACE NOW</button>
                  <div class="neon-drift-btn-row">
                    <button type="button" class="neon-drift-btn neon-drift-btn--secondary" data-action="garage">GARAGE</button>
                    <button type="button" class="neon-drift-btn neon-drift-btn--secondary" data-action="settings">SETTINGS</button>
                  </div>
                </div>
              </div>
            </section>

            <!-- GARAGE & UPGRADES -->
            <section class="neon-drift-overlay" data-el="overlay-garage" hidden aria-label="Vehicle Garage">
              <div class="neon-drift-modal">
                <p class="neon-drift-tag">CYBER GARAGE</p>
                <h2 class="neon-drift-title">CARS &amp; UPGRADES</h2>
                <p class="neon-drift-desc">Coin Balance: <strong data-el="gar-coins">0</strong></p>
                <div class="neon-drift-garage-grid" data-el="car-grid"></div>
                <div class="neon-drift-upg-list" data-el="upg-list"></div>
                <button type="button" class="neon-drift-btn neon-drift-btn--primary" data-action="menu">DONE</button>
              </div>
            </section>

            <!-- SETTINGS -->
            <section class="neon-drift-overlay" data-el="overlay-settings" hidden aria-label="Settings">
              <div class="neon-drift-modal">
                <p class="neon-drift-tag">AUDIO CONFIG</p>
                <h2 class="neon-drift-title">SETTINGS</h2>
                <div class="neon-drift-btn-stack" style="margin-bottom:12px">
                  <button type="button" class="neon-drift-btn neon-drift-btn--secondary" data-action="sound"><span data-el="set-sfx">SFX: ON</span></button>
                  <button type="button" class="neon-drift-btn neon-drift-btn--secondary" data-action="music"><span data-el="set-bgm">MUSIC: ON</span></button>
                </div>
                <div class="neon-drift-volume-row">
                  <label for="nd-vol">Volume</label>
                  <input id="nd-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
                <button type="button" class="neon-drift-btn neon-drift-btn--primary" data-action="menu">SAVE &amp; BACK</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="neon-drift-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="neon-drift-modal">
                <p class="neon-drift-tag">PIT STOP</p>
                <h2 class="neon-drift-title">PAUSED</h2>
                <div class="neon-drift-btn-stack">
                  <button type="button" class="neon-drift-btn neon-drift-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="neon-drift-btn neon-drift-btn--secondary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-drift-btn neon-drift-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- RESULTS / GAME OVER -->
            <section class="neon-drift-overlay" data-el="overlay-gameover" hidden aria-label="Results">
              <div class="neon-drift-modal">
                <p class="neon-drift-tag neon-drift-tag--danger" data-el="go-tag">WRECKED</p>
                <h2 class="neon-drift-title" data-el="go-title">RUN COMPLETE</h2>
                <div class="neon-drift-go-grid">
                  <div class="neon-drift-go-box"><span class="neon-drift-go-label">Final Score</span><span class="neon-drift-go-val" data-el="go-score">0</span></div>
                  <div class="neon-drift-go-box"><span class="neon-drift-go-label">Best Score</span><span class="neon-drift-go-val" data-el="go-best">0</span></div>
                  <div class="neon-drift-go-box"><span class="neon-drift-go-label">Distance</span><span class="neon-drift-go-val" data-el="go-dist">0 m</span></div>
                  <div class="neon-drift-go-box"><span class="neon-drift-go-label">Coins Earned</span><span class="neon-drift-go-val" data-el="go-coins">0</span></div>
                </div>
                <div class="neon-drift-btn-stack">
                  <button type="button" class="neon-drift-btn neon-drift-btn--primary" data-action="restart">RACE AGAIN</button>
                  <button type="button" class="neon-drift-btn neon-drift-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="neon-drift-controls-bar" data-el="touch-bar">
            <div class="neon-drift-pad">
              <button type="button" class="neon-drift-touch-btn" data-touch="left" aria-label="Steer Left">&larr;</button>
              <button type="button" class="neon-drift-touch-btn" data-touch="right" aria-label="Steer Right">&rarr;</button>
            </div>
            <div class="neon-drift-pad">
              <button type="button" class="neon-drift-touch-btn" data-touch="brake">BRAKE</button>
              <button type="button" class="neon-drift-touch-btn" data-touch="drift">DRIFT</button>
              <button type="button" class="neon-drift-touch-btn" data-touch="nitro">NITRO</button>
              <button type="button" class="neon-drift-touch-btn" data-touch="gas">GAS</button>
            </div>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".neon-drift-app");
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

      const carBtn = e.target.closest("[data-car]");
      if (carBtn) {
        this._handleCarClick(carBtn.getAttribute("data-car"));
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
      else if (act === "menu") this.goToMenu();
      else if (act === "garage") {
        this.audio.click();
        this._renderGarage();
        this._setState(GAME_STATES.GARAGE);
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

      if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); this.inputs.left = true; }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); this.inputs.right = true; }
      else if (e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); this.inputs.gas = true; }
      else if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); this.inputs.brake = true; }
      else if (e.code === "ShiftLeft" || e.code === "ShiftRight") { e.preventDefault(); this.inputs.nitro = true; }
      else if (e.code === "Space") { e.preventDefault(); this.inputs.drift = true; }
    };

    this._onKeyUp = (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") this.inputs.left = false;
      else if (e.code === "ArrowRight" || e.code === "KeyD") this.inputs.right = false;
      else if (e.code === "ArrowUp" || e.code === "KeyW") this.inputs.gas = false;
      else if (e.code === "ArrowDown" || e.code === "KeyS") this.inputs.brake = false;
      else if (e.code === "ShiftLeft" || e.code === "ShiftRight") this.inputs.nitro = false;
      else if (e.code === "Space") this.inputs.drift = false;
    };

    this._onTouchDown = (e) => {
      const t = e.target.closest("[data-touch]");
      if (!t || this.state !== GAME_STATES.PLAYING) return;
      e.preventDefault();
      this.inputs[t.getAttribute("data-touch")] = true;
    };

    this._onTouchUp = () => {
      this.inputs.left = false;
      this.inputs.right = false;
      this.inputs.gas = false;
      this.inputs.brake = false;
      this.inputs.nitro = false;
      this.inputs.drift = false;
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

  _syncSettingsUI() {
    this.els["sound-label"].textContent = this.audio.soundEnabled ? "SFX: ON" : "SFX: OFF";
    this.els["set-sfx"].textContent = this.audio.soundEnabled ? "SFX: ON" : "SFX: OFF";
    this.els["set-bgm"].textContent = this.audio.musicEnabled ? "MUSIC: ON" : "MUSIC: OFF";
    const daily = getTodaySeed();
    this.els["daily-status"].textContent = this.storage.data.dailyCompleted[daily.key] ? "Completed ✓" : "Today's Seed";
  }

  _renderGarage() {
    this.els["gar-coins"].textContent = String(this.storage.data.coins);
    const carGrid = this.els["car-grid"];
    carGrid.innerHTML = "";
    VEHICLES.forEach((v) => {
      const unlocked = this.storage.data.unlockedCars.includes(v.id);
      const selected = this.storage.data.selectedCar === v.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `neon-drift-car-btn ${selected ? "is-active" : ""}`;
      btn.setAttribute("data-car", v.id);
      btn.innerHTML = `
        <strong style="color:${v.color}">${v.name}</strong>
        <span>${selected ? "EQUIPPED" : unlocked ? "SELECT" : `UNLOCK (${v.cost} 🪙)`}</span>
      `;
      carGrid.appendChild(btn);
    });

    const upgList = this.els["upg-list"];
    const defs = [
      { id: "engine", name: "Engine (+Speed)", cost: 60 },
      { id: "handling", name: "Handling (+Steer)", cost: 50 },
      { id: "brakes", name: "Brakes (+Stop)", cost: 40 },
      { id: "nitro", name: "Nitro Tank (+Cap)", cost: 55 },
      { id: "durability", name: "Durability (+Armor)", cost: 80 }
    ];
    upgList.innerHTML = "";
    defs.forEach((d) => {
      const lv = this.storage.data.upgrades[d.id] || 0;
      const cost = d.cost * (lv + 1);
      const row = document.createElement("div");
      row.className = "neon-drift-upg-row";
      row.innerHTML = `
        <span><strong>${d.name}</strong> Lv.${lv}/3</span>
        <button type="button" class="neon-drift-btn neon-drift-btn--secondary" data-upg="${d.id}" ${lv >= 3 || this.storage.data.coins < cost ? "disabled" : ""}>
          ${lv >= 3 ? "MAX" : `${cost} 🪙`}
        </button>
      `;
      upgList.appendChild(row);
    });
  }

  _handleCarClick(id) {
    const carDef = VEHICLES.find((v) => v.id === id);
    if (!carDef) return;
    if (this.storage.data.unlockedCars.includes(id)) {
      this.storage.data.selectedCar = id;
      this.storage.save();
      this.audio.click();
      this._renderGarage();
    } else if (this.storage.data.coins >= carDef.cost) {
      this.storage.data.coins -= carDef.cost;
      this.storage.data.unlockedCars.push(id);
      this.storage.data.selectedCar = id;
      this.storage.save();
      this.audio.coin();
      this._renderGarage();
    }
  }

  _buyUpgrade(id) {
    const base = { engine: 60, handling: 50, brakes: 40, nitro: 55, durability: 80 };
    const lv = this.storage.data.upgrades[id] || 0;
    const cost = (base[id] || 50) * (lv + 1);
    if (lv >= 3 || this.storage.data.coins < cost) return;
    this.storage.data.coins -= cost;
    this.storage.data.upgrades[id] = lv + 1;
    this.storage.save();
    this.audio.coin();
    this._renderGarage();
  }

  _setState(nextState) {
    this.state = nextState;
    this.els["overlay-menu"].hidden = nextState !== GAME_STATES.MAIN_MENU;
    this.els["overlay-garage"].hidden = nextState !== GAME_STATES.GARAGE;
    this.els["overlay-settings"].hidden = nextState !== GAME_STATES.SETTINGS;
    this.els["overlay-pause"].hidden = nextState !== GAME_STATES.PAUSED;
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
    this._resetRun();
    this.audio.startMusic();
    this._setState(GAME_STATES.PLAYING);
  }

  _resetRun() {
    const carDef = VEHICLES.find((v) => v.id === this.storage.data.selectedCar) || VEHICLES[0];
    const upg = this.storage.data.upgrades;

    this.carDef = carDef;
    this.car = {
      x: W / 2,
      y: H - 105,
      w: 36,
      h: 66,
      speed: 220,
      topSpeed: carDef.topSpeed + (upg.engine || 0) * 35,
      accel: carDef.accel + (upg.engine || 0) * 25,
      handling: carDef.handling + (upg.handling || 0) * 25,
      brakes: 340 + (upg.brakes || 0) * 40,
      nitro: carDef.nitro + (upg.nitro || 0) * 20,
      maxNitro: carDef.nitro + (upg.nitro || 0) * 20,
      hp: 1 + (upg.durability || 0),
      driftAngle: 0,
      iFrames: 0
    };

    this.score = 0;
    this.distance = 0;
    this.runCoins = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.dodgedCount = 0;
    this.timeLeft = this.mode === "timetrial" ? 60 : null;
    this.pursuitActive = this.mode === "police";
    this.pursuitTimer = 0;
    this.traffic = [];
    this.coins = [];
    this.particles = [];
    this.popups = [];
    this.spawnTimer = 0.7;
    this.coinTimer = 1.0;
    this.rng = this.mode === "daily" ? mulberry32(getTodaySeed().seed) : Math.random;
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
    const c = this.car;
    if (c.iFrames > 0) c.iFrames = Math.max(0, c.iFrames - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // Acceleration, braking & nitro
    const usingNitro = this.inputs.nitro && c.nitro > 0;
    if (usingNitro) {
      c.nitro = Math.max(0, c.nitro - 28 * dt);
      c.speed = Math.min(c.topSpeed * 1.32, c.speed + c.accel * 1.6 * dt);
      if (Math.random() < 0.35) this.particles.push({ x: c.x, y: c.y + c.h / 2, vx: (Math.random() - 0.5) * 40, vy: 180, life: 0.25, color: "#00f3ff" });
    } else {
      c.nitro = Math.min(c.maxNitro, c.nitro + 8 * dt);
      if (this.inputs.gas) c.speed = Math.min(c.topSpeed, c.speed + c.accel * dt);
      else if (this.inputs.brake) c.speed = Math.max(120, c.speed - c.brakes * dt);
      else c.speed = Math.max(200, c.speed - 45 * dt);
    }

    // Steering & drift
    const steerDir = (this.inputs.right ? 1 : 0) - (this.inputs.left ? 1 : 0);
    const driftBoost = this.inputs.drift ? 1.32 : 1;
    c.x += steerDir * c.handling * driftBoost * dt;
    c.x = Math.max(ROAD_LEFT + c.w / 2 + 6, Math.min(ROAD_RIGHT - c.w / 2 - 6, c.x));
    c.driftAngle = steerDir * (this.inputs.drift ? 0.22 : 0.08);

    // Distance & score
    const distDelta = (c.speed * dt) / 10;
    this.distance += distDelta;
    this.score += Math.round(distDelta * this.combo);
    this.roadOffset = (this.roadOffset + c.speed * dt) % 60;
    this.options.onScoreChange?.(this.score);
    this.options.onDistanceChange?.(Math.floor(this.distance));

    // Mode objectives
    if (this.mode === "timetrial") {
      this.timeLeft -= dt;
      if (this.distance >= 2500) {
        this._finishRun("TARGET REACHED!", "TIME TRIAL VICTORY");
        return;
      }
      if (this.timeLeft <= 0) {
        this._finishRun("TIME EXPIRED", "TIME TRIAL OVER");
        return;
      }
    } else if (this.mode === "traffic" && this.dodgedCount >= 40) {
      this._finishRun("40 CARS DODGED!", "CHALLENGE COMPLETE");
      return;
    }

    // Police pursuit trigger
    if (!this.pursuitActive && this.distance > 600) {
      this.pursuitActive = true;
      this.audio.siren();
    }

    // Spawn traffic
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnTraffic();
      this.spawnTimer = Math.max(0.32, 0.95 - Math.min(0.55, this.distance / 3500));
    }

    // Spawn coins
    this.coinTimer -= dt;
    if (this.coinTimer <= 0) {
      const lane = Math.floor(this.rng() * LANES);
      this.coins.push({ x: ROAD_LEFT + lane * LANE_W + LANE_W / 2, y: -20, r: 10 });
      this.coinTimer = 0.85;
    }

    // Update traffic
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];
      t.y += (c.speed - t.speed) * dt;

      // Near miss check
      if (!t.nearMissed && Math.abs(t.y - c.y) < 30 && Math.abs(t.x - c.x) < (t.w + c.w) / 2 + 24 && Math.abs(t.x - c.x) > (t.w + c.w) / 2 - 2) {
        t.nearMissed = true;
        this.combo = Math.min(5, this.combo + 1);
        this.comboTimer = 4.0;
        const pts = 50 * this.combo;
        this.score += pts;
        this.audio.nearMiss();
        this.popups.push({ x: c.x, y: c.y - 45, text: `NEAR MISS +${pts}`, color: "#fbbf24", life: 0.8 });
      }

      // Collision check
      if (c.iFrames <= 0 && Math.abs(t.x - c.x) < (t.w + c.w) * 0.44 && Math.abs(t.y - c.y) < (t.h + c.h) * 0.44) {
        c.hp -= 1;
        c.iFrames = 1.2;
        this.combo = 1;
        this.audio.crash();
        this.els.stage.classList.remove("is-shaking");
        void this.els.stage.offsetWidth;
        this.els.stage.classList.add("is-shaking");
        this.traffic.splice(i, 1);
        if (c.hp <= 0) {
          this._finishRun("CRASHED", "HIGHWAY WRECK");
          return;
        }
        continue;
      }

      if (t.y > H + 80) {
        this.dodgedCount += 1;
        this.traffic.splice(i, 1);
      }
    }

    // Update coins
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const cn = this.coins[i];
      cn.y += c.speed * dt;
      if (Math.hypot(cn.x - c.x, cn.y - c.y) < 34) {
        this.runCoins += 5;
        this.storage.data.coins += 5;
        this.score += 25 * this.combo;
        this.audio.coin();
        this.coins.splice(i, 1);
        continue;
      }
      if (cn.y > H + 30) this.coins.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].life -= dt;
      this.particles[i].y += this.particles[i].vy * dt;
      if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].life -= dt;
      this.popups[i].y -= 30 * dt;
      if (this.popups[i].life <= 0) this.popups.splice(i, 1);
    }

    this._syncHUD();
  }

  _spawnTraffic() {
    const lane = Math.floor(this.rng() * LANES);
    const x = ROAD_LEFT + lane * LANE_W + LANE_W / 2;
    const isPolice = this.pursuitActive && this.rng() < 0.22;
    const isTruck = !isPolice && this.rng() < 0.25;
    this.traffic.push({
      x,
      y: -80,
      w: isTruck ? 44 : 36,
      h: isTruck ? 94 : 64,
      speed: isPolice ? 170 : isTruck ? 95 : 130 + this.rng() * 60,
      color: isPolice ? "#ffffff" : isTruck ? "#f97316" : this.rng() < 0.5 ? "#b026ff" : "#ff2a85",
      isPolice,
      nearMissed: false
    });
  }

  _finishRun(tag, title) {
    this.audio.stopMusic();
    const distInt = Math.floor(this.distance);
    if (this.score > this.storage.data.bestScore) this.storage.data.bestScore = this.score;
    if (distInt > this.storage.data.bestDistance) this.storage.data.bestDistance = distInt;
    if (this.mode === "daily") {
      this.storage.data.dailyCompleted[getTodaySeed().key] = true;
      this._syncSettingsUI();
    }
    this.storage.save();

    this.els["go-tag"].textContent = tag;
    this.els["go-title"].textContent = title;
    this.els["go-score"].textContent = String(this.score);
    this.els["go-best"].textContent = String(this.storage.data.bestScore);
    this.els["go-dist"].textContent = `${distInt} m`;
    this.els["go-coins"].textContent = String(this.runCoins);

    this._setState(GAME_STATES.GAME_OVER);
    this.options.onGameOver?.({ score: this.score, distance: distInt, coins: this.runCoins });
  }

  _syncHUD() {
    this.els["hud-speed"].textContent = `${Math.round(this.car.speed * 0.55)} km/h`;
    this.els["hud-dist"].textContent = `${Math.floor(this.distance)} m`;
    this.els["hud-score"].textContent = String(this.score);
    this.els["hud-coins"].textContent = String(this.storage.data.coins);
    this.els["hud-nitro"].textContent = `${Math.round((this.car.nitro / this.car.maxNitro) * 100)}%`;
    this.els["hud-combo"].textContent = `${this.combo}x`;
    this.els["hud-pursuit"].textContent = this.pursuitActive ? "ACTIVE!" : "CLEAR";
  }

  _render() {
    const ctx = this.ctx;
    const sx = (this._scaleX || 1) * (this._dpr || 1);
    const sy = (this._scaleY || 1) * (this._dpr || 1);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    // City shoulders
    ctx.fillStyle = "#050919";
    ctx.fillRect(0, 0, W, H);

    // Highway asphalt
    ctx.fillStyle = "#0b1128";
    ctx.fillRect(ROAD_LEFT, 0, ROAD_W, H);

    // Neon road borders
    ctx.strokeStyle = "#00f3ff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ROAD_LEFT, 0);
    ctx.lineTo(ROAD_LEFT, H);
    ctx.moveTo(ROAD_RIGHT, 0);
    ctx.lineTo(ROAD_RIGHT, H);
    ctx.stroke();

    // Dashed lane dividers
    ctx.strokeStyle = "rgba(0, 243, 255, 0.35)";
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 32]);
    ctx.lineDashOffset = -this.roadOffset;
    for (let l = 1; l < LANES; l++) {
      const lx = ROAD_LEFT + l * LANE_W;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Coins
    for (const cn of this.coins) {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(cn.x, cn.y, cn.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Traffic
    for (const t of this.traffic) {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.roundRect(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, 7);
      ctx.fill();
      if (t.isPolice) {
        const flash = Math.floor(performance.now() / 120) % 2 === 0;
        ctx.fillStyle = flash ? "#ef4444" : "#3b82f6";
        ctx.fillRect(t.x - 10, t.y - 6, 20, 6);
      }
    }

    // Player Car
    const c = this.car;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.driftAngle);
    if (c.iFrames > 0 && Math.floor(performance.now() / 80) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = this.carDef?.color || "#00f3ff";
    ctx.beginPath();
    ctx.roundRect(-c.w / 2, -c.h / 2, c.w, c.h, 8);
    ctx.fill();
    ctx.fillStyle = "#040817";
    ctx.fillRect(-c.w * 0.32, -c.h * 0.25, c.w * 0.64, c.h * 0.24);
    ctx.fillStyle = "#ff2a85";
    ctx.fillRect(-c.w * 0.35, c.h * 0.4, 8, 5);
    ctx.fillRect(c.w * 0.35 - 8, c.h * 0.4, 8, 5);
    ctx.restore();

    // Particles & popups
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.font = "900 15px monospace";
    ctx.textAlign = "center";
    for (const pop of this.popups) {
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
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

export function createNeonDriftGame(container, options = {}) {
  if (!container) throw new Error("createNeonDriftGame requires a valid DOM container.");
  const game = new NeonDriftGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createNeonDriftGame = createNeonDriftGame;

const standaloneRoot = document.getElementById("neon-drift-root");
if (standaloneRoot) {
  createNeonDriftGame(standaloneRoot);
}
