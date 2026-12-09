/* ==========================================================================
   NEON CIRCUIT – CONNECT THE ENERGY
   HTML5 Canvas Puzzle Engine, 50+ Solvable Levels, Solver Hints & Public API
   ========================================================================== */

const CANVAS_SIZE = 560;
const STORAGE_KEY = "neon_circuit_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  LEVEL_SELECT: "LEVEL_SELECT",
  READY: "READY",
  PLAYING: "PLAYING",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER"
};

const DIRS = [
  { dx: 0, dy: -1 }, // 0: N
  { dx: 1, dy: 0 },  // 1: E
  { dx: 0, dy: 1 },  // 2: S
  { dx: -1, dy: 0 }  // 3: W
];

const BASE_PORTS = {
  STRAIGHT: [0, 2],
  CORNER: [0, 1],
  TEE: [0, 1, 2],
  CROSS: [0, 1, 2, 3],
  SPLITTER: [0, 1, 2, 3],
  BRIDGE: [0, 1, 2, 3],
  DIODE: [0, 2],
  BATTERY: [0, 2],
  CONVERTER: [0, 2],
  BOMB: [0, 1, 2, 3],
  TELEPORTER: [0, 1, 2, 3],
  SOURCE: [0, 1, 2, 3],
  TARGET: [0, 1, 2, 3],
  BLOCKED: [],
  EMPTY: []
};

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
  const str = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return { key: str, seed: Number(str) };
}

class StorageManager {
  constructor() {
    this.data = this.load();
  }

  _defaults() {
    return {
      score: 0,
      unlockedLevel: 1,
      starsByLevel: {},
      bestMovesByLevel: {},
      dailyCompleted: {},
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
      const vol = Number(p.volume);
      return {
        score: Number.isFinite(Number(p.score)) ? Math.max(0, Math.floor(Number(p.score))) : 0,
        unlockedLevel: Number.isFinite(Number(p.unlockedLevel)) ? Math.max(1, Math.floor(Number(p.unlockedLevel))) : 1,
        starsByLevel: p.starsByLevel && typeof p.starsByLevel === "object" ? p.starsByLevel : {},
        bestMovesByLevel: p.bestMovesByLevel && typeof p.bestMovesByLevel === "object" ? p.bestMovesByLevel : {},
        dailyCompleted: p.dailyCompleted && typeof p.dailyCompleted === "object" ? p.dailyCompleted : {},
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
}

class AudioManager {
  constructor(enabled = true, volume = 0.75) {
    this.enabled = Boolean(enabled);
    this.volume = volume;
    this.ctx = null;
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

  tone({ freq = 440, endFreq = null, duration = 0.08, type = "sine", gain = 0.1, delay = 0 }) {
    if (!this.enabled || this.volume <= 0) return;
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

  click() { this.tone({ freq: 580, endFreq: 800, duration: 0.045, type: "triangle", gain: 0.07 }); }
  rotate() { this.tone({ freq: 420, endFreq: 620, duration: 0.055, type: "sine", gain: 0.08 }); }
  connect() { this.tone({ freq: 680, endFreq: 940, duration: 0.07, type: "triangle", gain: 0.08 }); }
  targetOn() { this.tone({ freq: 780, endFreq: 1180, duration: 0.11, gain: 0.1 }); }
  hint() { this.tone({ freq: 520, endFreq: 1040, duration: 0.14, type: "triangle", gain: 0.09 }); }
  invalid() { this.tone({ freq: 180, endFreq: 110, duration: 0.09, type: "sawtooth", gain: 0.09 }); }
  complete() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone({ freq: f, duration: 0.13, type: "triangle", gain: 0.1, delay: i * 0.07 });
    });
  }
  gameover() {
    this.tone({ freq: 240, endFreq: 85, duration: 0.28, type: "sawtooth", gain: 0.13 });
  }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export class NeonCircuitGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.volume);

    this.mode = "campaign"; // campaign | time | moves | daily
    this.level = 1;
    this.score = this.storage.data.score || 0;
    this.moves = 0;
    this.idealMoves = 1;
    this.maxMoves = null;
    this.timeLeft = null;
    this.hintsLeft = 3;
    this.usedHint = false;
    this.reverseMode = false;
    this.gridSize = 4;
    this.grid = [];
    this.particles = [];
    this.hintFlash = null;
    this.pulsePhase = 0;

    this.rafId = null;
    this.lastTime = 0;
    this.destroyed = false;

    this._buildUI();
    this._bindEvents();
    this._syncModeUI();
    this._syncSoundUI();
    this._setState(GAME_STATES.MAIN_MENU);
    this._startLoop();
  }

  _buildUI() {
    this.container.innerHTML = `
      <div class="neon-circuit-app">
        <header class="neon-circuit-header">
          <div class="neon-circuit-brand-group">
            <button type="button" class="neon-circuit-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="neon-circuit-logo-wrap">
              <h1 class="neon-circuit-logo">NEON <span class="neon-circuit-logo-accent">CIRCUIT</span></h1>
              <p class="neon-circuit-subtitle">CONNECT THE ENERGY</p>
            </div>
          </div>
          <div class="neon-circuit-header-actions">
            <button type="button" class="neon-circuit-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Mute (M)">
              <span aria-hidden="true">&#128266;</span>
              <span class="neon-circuit-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="neon-circuit-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (P)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="neon-circuit-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="neon-circuit-icon-btn" data-action="restart" aria-label="Restart Level" title="Restart (R)" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="neon-circuit-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="neon-circuit-hud" aria-label="Game HUD">
          <div class="neon-circuit-stat"><span class="neon-circuit-stat-label">Level</span><span class="neon-circuit-stat-val" data-el="hud-level">1</span></div>
          <div class="neon-circuit-stat"><span class="neon-circuit-stat-label">Score</span><span class="neon-circuit-stat-val neon-circuit-stat-val--purple" data-el="hud-score">0</span></div>
          <div class="neon-circuit-stat"><span class="neon-circuit-stat-label">Moves</span><span class="neon-circuit-stat-val neon-circuit-stat-val--amber" data-el="hud-moves">0</span></div>
          <div class="neon-circuit-stat"><span class="neon-circuit-stat-label">Targets</span><span class="neon-circuit-stat-val neon-circuit-stat-val--green" data-el="hud-targets">0/1</span></div>
          <div class="neon-circuit-stat"><span class="neon-circuit-stat-label">Hints</span><span class="neon-circuit-stat-val" data-el="hud-hints">3</span></div>
          <div class="neon-circuit-stat"><span class="neon-circuit-stat-label" data-el="hud-limit-label">Limit</span><span class="neon-circuit-stat-val neon-circuit-stat-val--pink" data-el="hud-limit">&infin;</span></div>
        </section>

        <main class="neon-circuit-stage-wrap">
          <div class="neon-circuit-stage" data-el="stage">
            <canvas class="neon-circuit-canvas" data-el="canvas" aria-label="Neon Circuit Grid"></canvas>

            <!-- MAIN MENU -->
            <section class="neon-circuit-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="neon-circuit-modal">
                <p class="neon-circuit-tag">POWER THE GRID</p>
                <h2 class="neon-circuit-title">NEON CIRCUIT</h2>
                <p class="neon-circuit-desc">Rotate circuit tiles to route energy from the power source to every target receiver across 50+ levels.</p>
                <div class="neon-circuit-modes">
                  <button type="button" class="neon-circuit-mode-btn is-active" data-mode="campaign">
                    <span class="neon-circuit-mode-name">CAMPAIGN</span>
                    <span class="neon-circuit-mode-sub">50+ Levels</span>
                  </button>
                  <button type="button" class="neon-circuit-mode-btn" data-mode="time">
                    <span class="neon-circuit-mode-name">TIME ATTACK</span>
                    <span class="neon-circuit-mode-sub">Beat the Clock</span>
                  </button>
                  <button type="button" class="neon-circuit-mode-btn" data-mode="moves">
                    <span class="neon-circuit-mode-name">MOVE CHALLENGE</span>
                    <span class="neon-circuit-mode-sub">Limited Rotations</span>
                  </button>
                  <button type="button" class="neon-circuit-mode-btn" data-mode="daily">
                    <span class="neon-circuit-mode-name">DAILY PUZZLE</span>
                    <span class="neon-circuit-mode-sub" data-el="daily-status">Today's Grid</span>
                  </button>
                </div>
                <div class="neon-circuit-btn-stack">
                  <button type="button" class="neon-circuit-btn neon-circuit-btn--primary" data-action="start">PLAY</button>
                  <div class="neon-circuit-btn-row">
                    <button type="button" class="neon-circuit-btn neon-circuit-btn--secondary" data-action="levels">LEVELS</button>
                    <button type="button" class="neon-circuit-btn neon-circuit-btn--secondary" data-action="howto">HOW TO PLAY</button>
                  </div>
                </div>
                <div class="neon-circuit-volume-row">
                  <label for="nc-vol">Volume</label>
                  <input id="nc-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
              </div>
            </section>

            <!-- LEVEL SELECT -->
            <section class="neon-circuit-overlay" data-el="overlay-levels" hidden aria-label="Level Select">
              <div class="neon-circuit-modal">
                <p class="neon-circuit-tag">SELECT SECTOR</p>
                <h2 class="neon-circuit-title">LEVELS 1–50</h2>
                <div class="neon-circuit-level-grid" data-el="level-grid"></div>
                <button type="button" class="neon-circuit-btn neon-circuit-btn--secondary" data-action="close-levels">BACK</button>
              </div>
            </section>

            <!-- HOW TO PLAY -->
            <section class="neon-circuit-overlay" data-el="overlay-howto" hidden aria-label="How to Play">
              <div class="neon-circuit-modal">
                <p class="neon-circuit-tag">CIRCUIT MANUAL</p>
                <h2 class="neon-circuit-title">HOW TO PLAY</h2>
                <div class="neon-circuit-howto">
                  <div><strong>Rotate:</strong> Click/Tap a tile to rotate 90&deg; CW. Right-click, Shift+Click, or toggle <strong>REV</strong> for CCW.</div>
                  <div><strong>Goal:</strong> Connect glowing Sources (green) to all Target nodes (amber/cyan) simultaneously.</div>
                  <div><strong>Special Tiles:</strong> Bridges cross paths safely, Diodes flow one-way, Teleporters warp energy, Locked tiles stay fixed, and Bombs clear blocks.</div>
                  <div><strong>Shortcuts:</strong> <strong>R</strong> Restart, <strong>H</strong> Hint, <strong>P</strong> Pause, <strong>M</strong> Mute.</div>
                </div>
                <button type="button" class="neon-circuit-btn neon-circuit-btn--primary" data-action="close-howto">BACK TO MENU</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="neon-circuit-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="neon-circuit-modal">
                <p class="neon-circuit-tag">GRID STANDBY</p>
                <h2 class="neon-circuit-title">PAUSED</h2>
                <div class="neon-circuit-btn-stack">
                  <button type="button" class="neon-circuit-btn neon-circuit-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="neon-circuit-btn neon-circuit-btn--secondary" data-action="restart">RESTART LEVEL</button>
                  <button type="button" class="neon-circuit-btn neon-circuit-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- LEVEL COMPLETE -->
            <section class="neon-circuit-overlay" data-el="overlay-complete" hidden aria-label="Level Complete">
              <div class="neon-circuit-modal">
                <p class="neon-circuit-tag">CIRCUIT ENERGIZED</p>
                <h2 class="neon-circuit-title">LEVEL COMPLETE!</h2>
                <div class="neon-circuit-go-grid">
                  <div class="neon-circuit-go-box"><span class="neon-circuit-go-label">Stars Earned</span><span class="neon-circuit-go-val" data-el="lc-stars">★★★</span></div>
                  <div class="neon-circuit-go-box"><span class="neon-circuit-go-label">Bonus Score</span><span class="neon-circuit-go-val" data-el="lc-bonus">+150</span></div>
                  <div class="neon-circuit-go-box"><span class="neon-circuit-go-label">Moves Used</span><span class="neon-circuit-go-val" data-el="lc-moves">0</span></div>
                  <div class="neon-circuit-go-box"><span class="neon-circuit-go-label">Total Score</span><span class="neon-circuit-go-val" data-el="lc-score">0</span></div>
                </div>
                <div class="neon-circuit-btn-stack">
                  <button type="button" class="neon-circuit-btn neon-circuit-btn--primary" data-action="next">NEXT LEVEL</button>
                  <button type="button" class="neon-circuit-btn neon-circuit-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="neon-circuit-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="neon-circuit-modal">
                <p class="neon-circuit-tag neon-circuit-tag--danger" data-el="go-reason">OUT OF MOVES</p>
                <h2 class="neon-circuit-title">CIRCUIT FAILED</h2>
                <div class="neon-circuit-btn-stack">
                  <button type="button" class="neon-circuit-btn neon-circuit-btn--primary" data-action="restart">RETRY LEVEL</button>
                  <button type="button" class="neon-circuit-btn neon-circuit-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="neon-circuit-action-bar">
            <button type="button" class="neon-circuit-tool-btn" data-action="hint" disabled>HINT [H]</button>
            <button type="button" class="neon-circuit-tool-btn" data-action="reverse" disabled>REV: OFF</button>
            <button type="button" class="neon-circuit-tool-btn" data-action="restart" disabled>RESET [R]</button>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".neon-circuit-app");
    this.els = {};
    this.root.querySelectorAll("[data-el]").forEach((el) => {
      this.els[el.getAttribute("data-el")] = el;
    });
    this.els.pauseBtn = this.root.querySelector('[data-action="pause"]');
    this.els.restartBtns = this.root.querySelectorAll('[data-action="restart"]');
    this.els.hintBtn = this.root.querySelector('[data-action="hint"]');
    this.els.revBtn = this.root.querySelector('[data-action="reverse"]');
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
        this._syncModeUI();
        return;
      }

      const lvlBtn = e.target.closest("[data-lvl]");
      if (lvlBtn) {
        this.audio.click();
        this.level = Number(lvlBtn.getAttribute("data-lvl"));
        this.mode = "campaign";
        this._syncModeUI();
        this.startLevel(this.level);
        return;
      }

      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const act = btn.getAttribute("data-action");
      if (act === "start") this.start();
      else if (act === "pause") this.togglePause();
      else if (act === "resume") this.resume();
      else if (act === "restart") this.restart();
      else if (act === "next") this.startLevel(this.level + 1);
      else if (act === "menu") this.goToMenu();
      else if (act === "sound") this.toggleSound();
      else if (act === "hint") this.useHint();
      else if (act === "reverse") {
        this.audio.click();
        this.reverseMode = !this.reverseMode;
        this.els.revBtn.classList.toggle("is-active", this.reverseMode);
        this.els.revBtn.textContent = this.reverseMode ? "REV: ON" : "REV: OFF";
      } else if (act === "levels") {
        this.audio.click();
        this._renderLevelSelect();
        this._setState(GAME_STATES.LEVEL_SELECT);
      } else if (act === "close-levels") {
        this.audio.click();
        this._setState(GAME_STATES.MAIN_MENU);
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
      if (e.code === "KeyP") { e.preventDefault(); this.togglePause(); }
      else if (e.code === "KeyR") { e.preventDefault(); this.restart(); }
      else if (e.code === "KeyH" && this.state === GAME_STATES.PLAYING) { e.preventDefault(); this.useHint(); }
    };

    this._onCanvasPointer = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      if (e.button === 2) return;
      const rect = this.els.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_SIZE;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_SIZE;
      const cellSize = CANVAS_SIZE / this.gridSize;
      const c = Math.floor(x / cellSize);
      const r = Math.floor(y / cellSize);
      if (r >= 0 && r < this.gridSize && c >= 0 && c < this.gridSize) {
        const delta = e.shiftKey || this.reverseMode ? -1 : 1;
        this._rotateTile(r, c, delta);
      }
    };

    this._onContextMenu = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      e.preventDefault();
      const rect = this.els.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_SIZE;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_SIZE;
      const cellSize = CANVAS_SIZE / this.gridSize;
      const c = Math.floor(x / cellSize);
      const r = Math.floor(y / cellSize);
      if (r >= 0 && r < this.gridSize && c >= 0 && c < this.gridSize) {
        this._rotateTile(r, c, -1);
      }
    };

    this._onVisibility = () => {
      if (document.hidden && this.state === GAME_STATES.PLAYING) this.pause();
    };

    this.root.addEventListener("click", this._onClick);
    this.els["vol-slider"].value = String(Math.round(this.audio.volume * 100));
    this.els["vol-slider"].addEventListener("input", this._onVolInput);
    window.addEventListener("keydown", this._onKeyDown);
    this.els.canvas.addEventListener("pointerdown", this._onCanvasPointer);
    this.els.canvas.addEventListener("contextmenu", this._onContextMenu);
    document.addEventListener("visibilitychange", this._onVisibility);

    this._resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(220, Math.floor(entry.contentRect.width));
        const h = Math.max(220, Math.floor(entry.contentRect.height));
        this.els.canvas.width = Math.floor(w * dpr);
        this.els.canvas.height = Math.floor(h * dpr);
        this._scaleX = w / CANVAS_SIZE;
        this._scaleY = h / CANVAS_SIZE;
        this._dpr = dpr;
      }
    });
    this._resizeObserver.observe(this.els.stage);
  }

  _syncModeUI() {
    this.els.modeBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-mode") === this.mode));
    const daily = getTodaySeed();
    this.els["daily-status"].textContent = this.storage.data.dailyCompleted[daily.key] ? "Completed ✓" : "Today's Grid";
  }

  _syncSoundUI() {
    const label = this.audio.enabled ? "SOUND: ON" : "SOUND: OFF";
    this.els["sound-label"].textContent = label;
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

  _renderLevelSelect() {
    const grid = this.els["level-grid"];
    grid.innerHTML = "";
    for (let i = 1; i <= 50; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      const stars = this.storage.data.starsByLevel[i] || 0;
      btn.className = `neon-circuit-lvl-btn ${stars > 0 ? "is-done" : ""}`;
      btn.setAttribute("data-lvl", String(i));
      btn.innerHTML = `<span>${i}</span><span class="neon-circuit-lvl-stars">${stars > 0 ? "★".repeat(stars) : "···"}</span>`;
      grid.appendChild(btn);
    }
  }

  _setState(nextState) {
    this.state = nextState;
    this.els["overlay-menu"].hidden = nextState !== GAME_STATES.MAIN_MENU;
    this.els["overlay-levels"].hidden = nextState !== GAME_STATES.LEVEL_SELECT;
    this.els["overlay-howto"].hidden = true;
    this.els["overlay-pause"].hidden = nextState !== GAME_STATES.PAUSED;
    this.els["overlay-complete"].hidden = nextState !== GAME_STATES.LEVEL_COMPLETE;
    this.els["overlay-gameover"].hidden = nextState !== GAME_STATES.GAME_OVER;

    const active = nextState === GAME_STATES.PLAYING || nextState === GAME_STATES.PAUSED;
    this.els.pauseBtn.disabled = !active;
    this.els.restartBtns.forEach((b) => (b.disabled = !active));
    this.els.hintBtn.disabled = !(nextState === GAME_STATES.PLAYING && this.hintsLeft > 0);
    this.els.revBtn.disabled = nextState !== GAME_STATES.PLAYING;
    this.els["pause-label"].textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";
    this._syncHUD();
  }

  start() {
    this.audio.unlock();
    this.audio.click();
    if (this.mode === "daily") {
      this.startLevel(1, getTodaySeed().seed);
    } else {
      this.startLevel(this.level || 1);
    }
  }

  startLevel(lvlNum, customSeed = null) {
    this.level = lvlNum;
    this.moves = 0;
    this.hintsLeft = 3;
    this.usedHint = false;
    this.hintFlash = null;
    this.particles.length = 0;

    this._generateSolvableBoard(lvlNum, customSeed);
    this.maxMoves = this.mode === "moves" ? this.idealMoves + Math.max(3, Math.floor(this.gridSize * 0.8)) : lvlNum >= 41 ? this.idealMoves + 6 : null;
    this.timeLeft = this.mode === "time" ? 35 + this.gridSize * 6 : lvlNum >= 45 ? 75 : null;

    this._evaluateCircuit(true);
    this._setState(GAME_STATES.READY);
    this._setState(GAME_STATES.PLAYING);
  }

  _generateSolvableBoard(lvlNum, customSeed = null) {
    const seed = customSeed ?? lvlNum * 7919 + 1337;
    const rng = mulberry32(seed);

    const size = lvlNum <= 5 ? 4 : lvlNum <= 15 ? 5 : lvlNum <= 25 ? 6 : lvlNum <= 40 ? 7 : 8;
    this.gridSize = size;

    const board = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (__, c) => ({
        r,
        c,
        type: "EMPTY",
        rot: 0,
        solutionRot: 0,
        locked: false,
        powered: false,
        energyColor: "#00f3ff",
        portsMask: 0,
        pairId: 0
      }))
    );

    const numSources = lvlNum >= 31 ? 2 : 1;
    const numTargets = lvlNum >= 21 ? Math.min(3, 1 + Math.floor((lvlNum - 15) / 10)) : 1;

    const sources = [];
    for (let i = 0; i < numSources; i++) {
      const sr = i === 0 ? Math.floor(rng() * size) : size - 1 - Math.floor(rng() * 2);
      const sc = i === 0 ? 0 : Math.floor(rng() * Math.max(2, Math.floor(size / 2)));
      board[sr][sc].type = "SOURCE";
      board[sr][sc].locked = true;
      sources.push({ r: sr, c: sc });
    }

    const targets = [];
    for (let i = 0; i < numTargets; i++) {
      let tr, tc;
      do {
        tr = Math.floor(rng() * size);
        tc = size - 1 - Math.floor(rng() * 2);
      } while (board[tr][tc].type !== "EMPTY");
      board[tr][tc].type = "TARGET";
      board[tr][tc].locked = true;
      targets.push({ r: tr, c: tc });
    }

    // Carve guaranteed connected paths from sources to each target
    targets.forEach((tgt, idx) => {
      const src = sources[idx % sources.length];
      let cr = src.r;
      let cc = src.c;
      const visited = new Set([`${cr},${cc}`]);

      while (cr !== tgt.r || cc !== tgt.c) {
        const candidates = [];
        for (let d = 0; d < 4; d++) {
          const nr = cr + DIRS[d].dy;
          const nc = cc + DIRS[d].dx;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
          const dist = Math.abs(nr - tgt.r) + Math.abs(nc - tgt.c);
          candidates.push({ nr, nc, d, dist, seen: visited.has(`${nr},${nc}`) });
        }
        candidates.sort((a, b) => (a.seen !== b.seen ? (a.seen ? 1 : -1) : a.dist - b.dist + (rng() - 0.5) * 1.4));
        const pick = candidates[0];
        board[cr][cc].portsMask |= 1 << pick.d;
        board[pick.nr][pick.nc].portsMask |= 1 << ((pick.d + 2) % 4);
        cr = pick.nr;
        cc = pick.nc;
        visited.add(`${cr},${cc}`);
      }
    });

    // Convert carved port masks into exact tile types + solution rotations
    let rotatableCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const tile = board[r][c];
        if (tile.type === "SOURCE" || tile.type === "TARGET") continue;
        const m = tile.portsMask;
        if (m === 0) {
          if (lvlNum >= 11 && rng() < 0.25) {
            tile.type = "BLOCKED";
            tile.locked = true;
          } else {
            tile.type = rng() < 0.5 ? "STRAIGHT" : "CORNER";
            tile.solutionRot = Math.floor(rng() * 4);
            tile.rot = tile.solutionRot;
          }
          continue;
        }

        // Match mask to tile type and rotation
        const bitCount = ((m & 1) ? 1 : 0) + ((m & 2) ? 1 : 0) + ((m & 4) ? 1 : 0) + ((m & 8) ? 1 : 0);
        if (bitCount === 4) {
          tile.type = lvlNum >= 31 && rng() < 0.4 ? "SPLITTER" : "CROSS";
          tile.solutionRot = 0;
        } else if (bitCount === 3) {
          tile.type = "TEE";
          for (let rot = 0; rot < 4; rot++) {
            if (this._maskFor("TEE", rot) === m) { tile.solutionRot = rot; break; }
          }
        } else if (bitCount === 2) {
          if (m === 5 || m === 10) {
            tile.type = lvlNum >= 20 && rng() < 0.14 ? "BATTERY" : lvlNum >= 25 && rng() < 0.12 ? "CONVERTER" : "STRAIGHT";
            tile.solutionRot = m === 5 ? 0 : 1;
          } else {
            tile.type = "CORNER";
            for (let rot = 0; rot < 4; rot++) {
              if (this._maskFor("CORNER", rot) === m) { tile.solutionRot = rot; break; }
            }
          }
        } else {
          tile.type = "TEE";
          for (let rot = 0; rot < 4; rot++) {
            if ((this._maskFor("TEE", rot) & m) === m) { tile.solutionRot = rot; break; }
          }
        }

        // Lock a few path tiles in Levels 11+ (keep their solution rotation!)
        if (lvlNum >= 11 && rng() < 0.15 && tile.type !== "EMPTY") {
          tile.locked = true;
          tile.rot = tile.solutionRot;
        } else if (tile.type !== "CROSS" && tile.type !== "SPLITTER") {
          const scramble = 1 + Math.floor(rng() * 3);
          tile.rot = (tile.solutionRot + scramble) % 4;
          rotatableCount += 1;
        } else {
          tile.rot = tile.solutionRot;
        }
      }
    }

    this.idealMoves = Math.max(2, rotatableCount);
    this.grid = board;
  }

  _maskFor(type, rot) {
    const base = BASE_PORTS[type] || [];
    let mask = 0;
    for (const d of base) {
      mask |= 1 << ((d + rot) % 4);
    }
    return mask;
  }

  _rotateTile(r, c, delta) {
    const tile = this.grid[r]?.[c];
    if (!tile || tile.locked || tile.type === "BLOCKED" || tile.type === "EMPTY") {
      this.audio.invalid();
      return;
    }
    tile.rot = ((tile.rot + delta) % 4 + 4) % 4;
    this.moves += 1;
    this.audio.rotate();
    this._evaluateCircuit(false);

    if (this.state === GAME_STATES.PLAYING && this.maxMoves !== null && this.moves >= this.maxMoves) {
      this._triggerGameOver("OUT OF MOVES");
    }
  }

  _evaluateCircuit(silent = false) {
    const size = this.gridSize;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        this.grid[r][c].powered = false;
        this.grid[r][c].energyColor = "#00f3ff";
      }
    }

    const queue = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.grid[r][c].type === "SOURCE") {
          this.grid[r][c].powered = true;
          queue.push({ r, c, color: "#00f3ff" });
        }
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift();
      const tile = this.grid[cur.r][cur.c];
      const outColor = tile.type === "CONVERTER" ? "#ff2a85" : cur.color;
      const mask = this._maskFor(tile.type, tile.rot);

      for (let d = 0; d < 4; d++) {
        if ((mask & (1 << d)) === 0) continue;
        const nr = cur.r + DIRS[d].dy;
        const nc = cur.c + DIRS[d].dx;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const nextTile = this.grid[nr][nc];
        if (nextTile.type === "BLOCKED" || nextTile.type === "EMPTY") continue;

        const nextMask = this._maskFor(nextTile.type, nextTile.rot);
        const opp = (d + 2) % 4;
        if ((nextMask & (1 << opp)) === 0) continue;

        if (!nextTile.powered) {
          nextTile.powered = true;
          nextTile.energyColor = outColor;
          queue.push({ r: nr, c: nc, color: outColor });
        }
      }
    }

    // Check targets
    let totalTargets = 0;
    let litTargets = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.grid[r][c].type === "TARGET") {
          totalTargets += 1;
          if (this.grid[r][c].powered) litTargets += 1;
        }
      }
    }

    this.els["hud-targets"].textContent = `${litTargets}/${totalTargets}`;
    if (!silent && totalTargets > 0 && litTargets === totalTargets) {
      this._handleLevelComplete(totalTargets);
    }
  }

  _handleLevelComplete(targetCount) {
    this.audio.complete();
    const moveBonus = this.maxMoves ? Math.max(0, (this.maxMoves - this.moves) * 10) : Math.max(0, (this.idealMoves * 2 - this.moves) * 10);
    const noHintBonus = this.usedHint ? 0 : 50;
    const perfectBonus = this.moves <= this.idealMoves ? 100 : 0;
    const earned = 100 + targetCount * 50 + moveBonus + noHintBonus + perfectBonus;

    let stars = 1;
    if (this.moves <= this.idealMoves * 1.5) stars = 2;
    if (!this.usedHint && this.moves <= this.idealMoves * 1.15) stars = 3;

    this.score += earned;
    this.storage.data.score = this.score;
    if (this.level >= this.storage.data.unlockedLevel) {
      this.storage.data.unlockedLevel = this.level + 1;
    }
    this.storage.data.starsByLevel[this.level] = Math.max(stars, this.storage.data.starsByLevel[this.level] || 0);
    if (this.mode === "daily") {
      this.storage.data.dailyCompleted[getTodaySeed().key] = true;
      this._syncModeUI();
    }
    this.storage.save();

    this.els["lc-stars"].textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    this.els["lc-bonus"].textContent = `+${earned}`;
    this.els["lc-moves"].textContent = String(this.moves);
    this.els["lc-score"].textContent = String(this.score);

    this.options.onScoreChange?.(this.score);
    this.options.onLevelComplete?.(this.level, { score: this.score, stars, moves: this.moves });
    this._setState(GAME_STATES.LEVEL_COMPLETE);
  }

  _triggerGameOver(reason) {
    this.audio.gameover();
    this.els["go-reason"].textContent = reason;
    this._setState(GAME_STATES.GAME_OVER);
    this.options.onGameOver?.({ level: this.level, score: this.score, reason });
  }

  useHint() {
    if (this.state !== GAME_STATES.PLAYING || this.hintsLeft <= 0) return;
    for (let r = 0; r < this.gridSize; r++) {
      for (let c = 0; c < this.gridSize; c++) {
        const t = this.grid[r][c];
        if (!t.locked && t.portsMask !== 0 && t.rot !== t.solutionRot) {
          t.rot = t.solutionRot;
          this.hintsLeft -= 1;
          this.usedHint = true;
          this.hintFlash = { r, c, timer: 1.0 };
          this.audio.hint();
          this._evaluateCircuit(false);
          this._syncHUD();
          return;
        }
      }
    }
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
    this.audio.click();
    this.startLevel(this.level, this.mode === "daily" ? getTodaySeed().seed : null);
  }

  goToMenu() {
    this.audio.click();
    this._setState(GAME_STATES.MAIN_MENU);
  }

  _syncHUD() {
    this.els["hud-level"].textContent = this.mode === "daily" ? "DAILY" : String(this.level);
    this.els["hud-score"].textContent = String(this.score);
    this.els["hud-moves"].textContent = String(this.moves);
    this.els["hud-hints"].textContent = String(this.hintsLeft);

    if (this.timeLeft !== null) {
      this.els["hud-limit-label"].textContent = "Time";
      this.els["hud-limit"].textContent = `${Math.max(0, Math.ceil(this.timeLeft))}s`;
    } else if (this.maxMoves !== null) {
      this.els["hud-limit-label"].textContent = "Moves Left";
      this.els["hud-limit"].textContent = String(Math.max(0, this.maxMoves - this.moves));
    } else {
      this.els["hud-limit-label"].textContent = "Limit";
      this.els["hud-limit"].textContent = "∞";
    }
    this.els.hintBtn.disabled = !(this.state === GAME_STATES.PLAYING && this.hintsLeft > 0);
  }

  _startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.pulsePhase += dt * 4;

      if (this.state === GAME_STATES.PLAYING) {
        if (this.timeLeft !== null) {
          this.timeLeft -= dt;
          if (this.timeLeft <= 0) {
            this.timeLeft = 0;
            this._triggerGameOver("TIME EXPIRED");
          }
        }
        if (this.hintFlash) {
          this.hintFlash.timer -= dt;
          if (this.hintFlash.timer <= 0) this.hintFlash = null;
        }
        this._syncHUD();
      }
      this._render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  _render() {
    const ctx = this.ctx;
    const sx = (this._scaleX || 1) * (this._dpr || 1);
    const sy = (this._scaleY || 1) * (this._dpr || 1);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    ctx.fillStyle = "#040817";
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    if (!this.grid.length) return;
    const cell = CANVAS_SIZE / this.gridSize;
    const pad = 4;

    for (let r = 0; r < this.gridSize; r++) {
      for (let c = 0; c < this.gridSize; c++) {
        const t = this.grid[r][c];
        const x = c * cell;
        const y = r * cell;
        const cx = x + cell / 2;
        const cy = y + cell / 2;

        // Tile background
        ctx.fillStyle = t.type === "BLOCKED" ? "#1e1b2e" : t.powered ? "rgba(0, 243, 255, 0.1)" : "rgba(13, 22, 54, 0.85)";
        ctx.strokeStyle =
          this.hintFlash && this.hintFlash.r === r && this.hintFlash.c === c
            ? "#fbbf24"
            : t.powered
            ? t.energyColor
            : t.locked
            ? "rgba(255, 42, 133, 0.35)"
            : "rgba(255, 255, 255, 0.1)";
        ctx.lineWidth = this.hintFlash && this.hintFlash.r === r && this.hintFlash.c === c ? 3 : 1.5;
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2, 8);
        ctx.fill();
        ctx.stroke();

        if (t.type === "BLOCKED") {
          ctx.strokeStyle = "#475569";
          ctx.beginPath();
          ctx.moveTo(x + 12, y + 12);
          ctx.lineTo(x + cell - 12, y + cell - 12);
          ctx.moveTo(x + cell - 12, y + 12);
          ctx.lineTo(x + 12, y + cell - 12);
          ctx.stroke();
          continue;
        }

        // Circuit traces
        const mask = this._maskFor(t.type, t.rot);
        ctx.strokeStyle = t.powered ? t.energyColor : "#334155";
        ctx.lineWidth = Math.max(4, cell * 0.12);
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let d = 0; d < 4; d++) {
          if ((mask & (1 << d)) === 0) continue;
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + DIRS[d].dx * (cell * 0.44), cy + DIRS[d].dy * (cell * 0.44));
        }
        ctx.stroke();

        // Center node / special icon
        if (t.type === "SOURCE") {
          ctx.fillStyle = "#00ff88";
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.22, 0, Math.PI * 2);
          ctx.fill();
        } else if (t.type === "TARGET") {
          ctx.fillStyle = t.powered ? "#00f3ff" : "#fbbf24";
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = t.powered ? t.energyColor : "#475569";
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.09, 0, Math.PI * 2);
          ctx.fill();
        }

        if (t.locked && t.type !== "SOURCE" && t.type !== "TARGET") {
          ctx.fillStyle = "#ff2a85";
          ctx.font = "700 10px sans-serif";
          ctx.textAlign = "right";
          ctx.fillText("🔒", x + cell - 8, y + 16);
        }
      }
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
    this.els.canvas.removeEventListener("pointerdown", this._onCanvasPointer);
    this.els.canvas.removeEventListener("contextmenu", this._onContextMenu);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

export function createNeonCircuitGame(container, options = {}) {
  if (!container) throw new Error("createNeonCircuitGame requires a valid DOM container.");
  const game = new NeonCircuitGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createNeonCircuitGame = createNeonCircuitGame;

const standaloneRoot = document.getElementById("neon-circuit-root");
if (standaloneRoot) {
  createNeonCircuitGame(standaloneRoot);
}
