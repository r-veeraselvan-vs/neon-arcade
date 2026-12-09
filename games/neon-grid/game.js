/* ==========================================================================
   NEON GRID – LASER LOGIC
   Directional Raytracer, 50+ Solvable Levels, Web Audio & Public API
   ========================================================================== */

const CANVAS_SIZE = 560;
const STORAGE_KEY = "neon_grid_save_v1";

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

const BEAM_COLORS = {
  cyan: "#00f3ff",
  magenta: "#ff2a85",
  yellow: "#fbbf24",
  green: "#00ff88"
};

const PRISM_NEXT = {
  cyan: "magenta",
  magenta: "yellow",
  yellow: "green",
  green: "cyan"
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
  const key = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return { key, seed: Number(key) };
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
  rotate() { this.tone({ freq: 460, endFreq: 720, duration: 0.05, type: "sine", gain: 0.08 }); }
  targetHit() { this.tone({ freq: 760, endFreq: 1140, duration: 0.1, type: "triangle", gain: 0.1 }); }
  hint() { this.tone({ freq: 520, endFreq: 1040, duration: 0.13, type: "triangle", gain: 0.09 }); }
  invalid() { this.tone({ freq: 180, endFreq: 110, duration: 0.09, type: "sawtooth", gain: 0.08 }); }
  complete() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ freq: f, duration: 0.13, type: "triangle", gain: 0.1, delay: i * 0.07 }));
  }
  gameover() { this.tone({ freq: 240, endFreq: 85, duration: 0.28, type: "sawtooth", gain: 0.13 }); }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export class NeonGridGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.volume);

    this.mode = "campaign";
    this.level = 1;
    this.score = this.storage.data.score || 0;
    this.moves = 0;
    this.idealMoves = 2;
    this.maxMoves = null;
    this.timeLeft = null;
    this.hintsLeft = 3;
    this.usedHint = false;
    this.reverseMode = false;
    this.gridSize = 4;
    this.grid = [];
    this.beams = [];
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
      <div class="neon-grid-app">
        <header class="neon-grid-header">
          <div class="neon-grid-brand-group">
            <button type="button" class="neon-grid-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="neon-grid-logo-wrap">
              <h1 class="neon-grid-logo">NEON <span class="neon-grid-logo-accent">GRID</span></h1>
              <p class="neon-grid-subtitle">LASER LOGIC</p>
            </div>
          </div>
          <div class="neon-grid-header-actions">
            <button type="button" class="neon-grid-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Mute (M)">
              <span aria-hidden="true">&#128266;</span>
              <span class="neon-grid-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="neon-grid-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (P)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="neon-grid-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="neon-grid-icon-btn" data-action="restart" aria-label="Restart Level" title="Restart (R)" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="neon-grid-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="neon-grid-hud" aria-label="Game HUD">
          <div class="neon-grid-stat"><span class="neon-grid-stat-label">Level</span><span class="neon-grid-stat-val" data-el="hud-level">1</span></div>
          <div class="neon-grid-stat"><span class="neon-grid-stat-label">Score</span><span class="neon-grid-stat-val neon-grid-stat-val--purple" data-el="hud-score">0</span></div>
          <div class="neon-grid-stat"><span class="neon-grid-stat-label">Moves</span><span class="neon-grid-stat-val neon-grid-stat-val--amber" data-el="hud-moves">0</span></div>
          <div class="neon-grid-stat"><span class="neon-grid-stat-label">Targets</span><span class="neon-grid-stat-val neon-grid-stat-val--green" data-el="hud-targets">0/1</span></div>
          <div class="neon-grid-stat"><span class="neon-grid-stat-label">Hints</span><span class="neon-grid-stat-val" data-el="hud-hints">3</span></div>
          <div class="neon-grid-stat"><span class="neon-grid-stat-label" data-el="hud-limit-label">Limit</span><span class="neon-grid-stat-val neon-grid-stat-val--pink" data-el="hud-limit">&infin;</span></div>
        </section>

        <main class="neon-grid-stage-wrap">
          <div class="neon-grid-stage" data-el="stage">
            <canvas class="neon-grid-canvas" data-el="canvas" aria-label="Neon Grid Laser Board"></canvas>

            <!-- MAIN MENU -->
            <section class="neon-grid-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="neon-grid-modal">
                <p class="neon-grid-tag">REFLECT. SPLIT. ACTIVATE.</p>
                <h2 class="neon-grid-title">NEON GRID</h2>
                <p class="neon-grid-desc">Rotate optical mirrors, splitters, and prisms to guide laser beams into every target receiver.</p>
                <div class="neon-grid-modes">
                  <button type="button" class="neon-grid-mode-btn is-active" data-mode="campaign">
                    <span class="neon-grid-mode-name">CAMPAIGN</span>
                    <span class="neon-grid-mode-sub">50+ Levels</span>
                  </button>
                  <button type="button" class="neon-grid-mode-btn" data-mode="time">
                    <span class="neon-grid-mode-name">TIME ATTACK</span>
                    <span class="neon-grid-mode-sub">Beat the Clock</span>
                  </button>
                  <button type="button" class="neon-grid-mode-btn" data-mode="moves">
                    <span class="neon-grid-mode-name">MOVE CHALLENGE</span>
                    <span class="neon-grid-mode-sub">Limited Rotations</span>
                  </button>
                  <button type="button" class="neon-grid-mode-btn" data-mode="daily">
                    <span class="neon-grid-mode-name">DAILY PUZZLE</span>
                    <span class="neon-grid-mode-sub" data-el="daily-status">Today's Grid</span>
                  </button>
                </div>
                <div class="neon-grid-btn-stack">
                  <button type="button" class="neon-grid-btn neon-grid-btn--primary" data-action="start">PLAY</button>
                  <div class="neon-grid-btn-row">
                    <button type="button" class="neon-grid-btn neon-grid-btn--secondary" data-action="levels">LEVELS</button>
                    <button type="button" class="neon-grid-btn neon-grid-btn--secondary" data-action="howto">HOW TO PLAY</button>
                  </div>
                </div>
                <div class="neon-grid-volume-row">
                  <label for="ng-vol">Volume</label>
                  <input id="ng-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
              </div>
            </section>

            <!-- LEVEL SELECT -->
            <section class="neon-grid-overlay" data-el="overlay-levels" hidden aria-label="Level Select">
              <div class="neon-grid-modal">
                <p class="neon-grid-tag">OPTICAL SECTORS</p>
                <h2 class="neon-grid-title">LEVELS 1–50</h2>
                <div class="neon-grid-level-grid" data-el="level-grid"></div>
                <button type="button" class="neon-grid-btn neon-grid-btn--secondary" data-action="close-levels">BACK</button>
              </div>
            </section>

            <!-- HOW TO PLAY -->
            <section class="neon-grid-overlay" data-el="overlay-howto" hidden aria-label="How to Play">
              <div class="neon-grid-modal">
                <p class="neon-grid-tag">OPTICAL MANUAL</p>
                <h2 class="neon-grid-title">HOW TO PLAY</h2>
                <div class="neon-grid-howto">
                  <div><strong>Rotate:</strong> Click/Tap mirrors to rotate 90&deg; CW. Right-click, Shift+Click, or toggle <strong>REV</strong> for CCW.</div>
                  <div><strong>Optics:</strong> Mirrors reflect 90&deg;, Splitters divide beams, Prisms shift beam color, Teleporters warp beams, and Blockers stop beams.</div>
                  <div><strong>Shortcuts:</strong> <strong>R</strong> Restart, <strong>H</strong> Hint, <strong>P</strong> Pause, <strong>M</strong> Mute.</div>
                </div>
                <button type="button" class="neon-grid-btn neon-grid-btn--primary" data-action="close-howto">BACK TO MENU</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="neon-grid-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="neon-grid-modal">
                <p class="neon-grid-tag">OPTICS STANDBY</p>
                <h2 class="neon-grid-title">PAUSED</h2>
                <div class="neon-grid-btn-stack">
                  <button type="button" class="neon-grid-btn neon-grid-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="neon-grid-btn neon-grid-btn--secondary" data-action="restart">RESTART LEVEL</button>
                  <button type="button" class="neon-grid-btn neon-grid-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- LEVEL COMPLETE -->
            <section class="neon-grid-overlay" data-el="overlay-complete" hidden aria-label="Level Complete">
              <div class="neon-grid-modal">
                <p class="neon-grid-tag">ALL TARGETS ENERGIZED</p>
                <h2 class="neon-grid-title">LEVEL COMPLETE!</h2>
                <div class="neon-grid-go-grid">
                  <div class="neon-grid-go-box"><span class="neon-grid-go-label">Stars Earned</span><span class="neon-grid-go-val" data-el="lc-stars">★★★</span></div>
                  <div class="neon-grid-go-box"><span class="neon-grid-go-label">Bonus Score</span><span class="neon-grid-go-val" data-el="lc-bonus">+200</span></div>
                  <div class="neon-grid-go-box"><span class="neon-grid-go-label">Moves Used</span><span class="neon-grid-go-val" data-el="lc-moves">0</span></div>
                  <div class="neon-grid-go-box"><span class="neon-grid-go-label">Total Score</span><span class="neon-grid-go-val" data-el="lc-score">0</span></div>
                </div>
                <div class="neon-grid-btn-stack">
                  <button type="button" class="neon-grid-btn neon-grid-btn--primary" data-action="next">NEXT LEVEL</button>
                  <button type="button" class="neon-grid-btn neon-grid-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="neon-grid-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="neon-grid-modal">
                <p class="neon-grid-tag neon-grid-tag--danger" data-el="go-reason">OUT OF MOVES</p>
                <h2 class="neon-grid-title">OPTICAL FAILURE</h2>
                <div class="neon-grid-btn-stack">
                  <button type="button" class="neon-grid-btn neon-grid-btn--primary" data-action="restart">RETRY LEVEL</button>
                  <button type="button" class="neon-grid-btn neon-grid-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="neon-grid-action-bar">
            <button type="button" class="neon-grid-tool-btn" data-action="hint" disabled>HINT [H]</button>
            <button type="button" class="neon-grid-tool-btn" data-action="reverse" disabled>REV: OFF</button>
            <button type="button" class="neon-grid-tool-btn" data-action="restart" disabled>RESET [R]</button>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".neon-grid-app");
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
      if (this.state !== GAME_STATES.PLAYING || e.button === 2) return;
      const rect = this.els.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_SIZE;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_SIZE;
      const cell = CANVAS_SIZE / this.gridSize;
      const c = Math.floor(x / cell);
      const r = Math.floor(y / cell);
      if (r >= 0 && r < this.gridSize && c >= 0 && c < this.gridSize) {
        this._rotateTile(r, c, e.shiftKey || this.reverseMode ? -1 : 1);
      }
    };

    this._onContextMenu = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      e.preventDefault();
      const rect = this.els.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_SIZE;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_SIZE;
      const cell = CANVAS_SIZE / this.gridSize;
      const c = Math.floor(x / cell);
      const r = Math.floor(y / cell);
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
      btn.className = `neon-grid-lvl-btn ${stars > 0 ? "is-done" : ""}`;
      btn.setAttribute("data-lvl", String(i));
      btn.innerHTML = `<span>${i}</span><span class="neon-grid-lvl-stars">${stars > 0 ? "★".repeat(stars) : "···"}</span>`;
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
    if (this.mode === "daily") this.startLevel(1, getTodaySeed().seed);
    else this.startLevel(this.level || 1);
  }

  startLevel(lvlNum, customSeed = null) {
    this.level = lvlNum;
    this.moves = 0;
    this.hintsLeft = 3;
    this.usedHint = false;
    this.hintFlash = null;

    this._generateSolvableBoard(lvlNum, customSeed);
    this.maxMoves = this.mode === "moves" ? this.idealMoves + Math.max(3, this.gridSize) : lvlNum >= 25 ? this.idealMoves + 6 : null;
    this.timeLeft = this.mode === "time" ? 40 + this.gridSize * 6 : lvlNum >= 41 ? 75 : null;

    this._traceLasers(true);
    this._setState(GAME_STATES.READY);
    this._setState(GAME_STATES.PLAYING);
  }

  _generateSolvableBoard(lvlNum, customSeed = null) {
    const seed = customSeed ?? lvlNum * 6173 + 911;
    const rng = mulberry32(seed);
    const size = lvlNum <= 10 ? 4 : lvlNum <= 20 ? 5 : lvlNum <= 30 ? 6 : lvlNum <= 40 ? 7 : 8;
    this.gridSize = size;

    const board = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (__, c) => ({
        r,
        c,
        type: "EMPTY",
        rot: 0,
        solutionRot: 0,
        locked: false,
        activated: false,
        color: "cyan",
        reqColor: null
      }))
    );

    // Place Source at left edge firing East, and Target(s) via clean L/Z-shaped mirror bounces
    const sr = Math.floor(rng() * size);
    board[sr][0].type = "SOURCE";
    board[sr][0].rot = 1; // East
    board[sr][0].locked = true;

    const numTargets = lvlNum >= 11 ? 2 : 1;
    const m1Col = 1 + Math.floor(rng() * Math.max(1, size - 2));
    const tr1 = sr === 0 ? size - 1 : sr === size - 1 ? 0 : rng() < 0.5 ? 0 : size - 1;

    // Mirror 1 at (sr, m1Col) turns East (1) -> North (0) or South (2)
    const goNorth = tr1 < sr;
    const sol1 = goNorth ? 0 : 1; // '/' turns E->N (0), '\' turns E->S (1)
    board[sr][m1Col].type = numTargets > 1 && lvlNum >= 21 ? "SPLITTER" : "MIRROR";
    board[sr][m1Col].solutionRot = sol1;

    // Mirror 2 at (tr1, m1Col) turns N/S -> East (1)
    const sol2 = goNorth ? 0 : 1; // '/' turns N->E, '\' turns S->E
    board[tr1][m1Col].type = "MIRROR";
    board[tr1][m1Col].solutionRot = sol2;

    // Target 1 at (tr1, size - 1)
    board[tr1][size - 1].type = "TARGET";
    board[tr1][size - 1].locked = true;

    // Optional Prism along horizontal leg in Levels 31+
    if (lvlNum >= 31 && m1Col + 1 < size - 1) {
      board[tr1][m1Col + 1].type = "PRISM";
      board[tr1][m1Col + 1].locked = true;
      board[tr1][size - 1].reqColor = "magenta";
    }

    // Second Target if numTargets === 2
    if (numTargets === 2) {
      if (board[sr][m1Col].type === "SPLITTER") {
        // Straight East path hits second target on (sr, size - 1)
        if (board[sr][size - 1].type === "EMPTY") {
          board[sr][size - 1].type = "TARGET";
          board[sr][size - 1].locked = true;
        }
      } else {
        // Add second independent source/target pair on another row
        const sr2 = (sr + 1) % size;
        if (board[sr2][0].type === "EMPTY" && board[sr2][size - 1].type === "EMPTY") {
          board[sr2][0].type = "SOURCE";
          board[sr2][0].rot = 1;
          board[sr2][0].locked = true;
          board[sr2][size - 1].type = "TARGET";
          board[sr2][size - 1].locked = true;
        }
      }
    }

    // Add decorative blockers & scramble rotatable mirrors
    let rotatable = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const t = board[r][c];
        if (t.type === "MIRROR" || t.type === "SPLITTER") {
          t.rot = (t.solutionRot + 1) % 2;
          rotatable += 1;
        } else if (t.type === "EMPTY" && lvlNum >= 11 && rng() < 0.14) {
          // Only place blockers on cells not on the carved path
          const onPath = (r === sr && c <= m1Col) || (c === m1Col && r >= Math.min(sr, tr1) && r <= Math.max(sr, tr1)) || (r === tr1 && c >= m1Col);
          if (!onPath) {
            t.type = "BLOCKER";
            t.locked = true;
          }
        }
      }
    }

    this.idealMoves = Math.max(1, rotatable);
    this.grid = board;
  }

  _rotateTile(r, c, delta) {
    const t = this.grid[r]?.[c];
    if (!t || t.locked || (t.type !== "MIRROR" && t.type !== "SPLITTER")) {
      this.audio.invalid();
      return;
    }
    t.rot = ((t.rot + delta) % 2 + 2) % 2;
    this.moves += 1;
    this.audio.rotate();
    this._traceLasers(false);

    if (this.state === GAME_STATES.PLAYING && this.maxMoves !== null && this.moves >= this.maxMoves) {
      this._triggerGameOver("OUT OF MOVES");
    }
  }

  _traceLasers(silent = false) {
    const size = this.gridSize;
    this.beams = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        this.grid[r][c].activated = false;
      }
    }

    const visited = new Set();
    const queue = [];

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.grid[r][c].type === "SOURCE") {
          queue.push({ r, c, dir: this.grid[r][c].rot, color: this.grid[r][c].color || "cyan" });
        }
      }
    }

    while (queue.length > 0) {
      const b = queue.shift();
      const key = `${b.r},${b.c},${b.dir},${b.color}`;
      if (visited.has(key)) continue;
      visited.add(key);

      const nr = b.r + DIRS[b.dir].dy;
      const nc = b.c + DIRS[b.dir].dx;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;

      this.beams.push({ r1: b.r, c1: b.c, r2: nr, c2: nc, color: BEAM_COLORS[b.color] || "#00f3ff" });
      const nextTile = this.grid[nr][nc];

      if (nextTile.type === "BLOCKER" || nextTile.type === "ABSORBER") continue;
      if (nextTile.type === "TARGET") {
        if (!nextTile.reqColor || nextTile.reqColor === b.color) {
          nextTile.activated = true;
        }
        continue;
      }
      if (nextTile.type === "PRISM") {
        queue.push({ r: nr, c: nc, dir: b.dir, color: PRISM_NEXT[b.color] || "magenta" });
        continue;
      }
      if (nextTile.type === "MIRROR" || nextTile.type === "LOCKED_MIRROR") {
        const reflectMap = nextTile.rot % 2 === 0 ? [1, 0, 3, 2] : [3, 2, 1, 0];
        queue.push({ r: nr, c: nc, dir: reflectMap[b.dir], color: b.color });
        continue;
      }
      if (nextTile.type === "SPLITTER") {
        const reflectMap = nextTile.rot % 2 === 0 ? [1, 0, 3, 2] : [3, 2, 1, 0];
        queue.push({ r: nr, c: nc, dir: b.dir, color: b.color });
        queue.push({ r: nr, c: nc, dir: reflectMap[b.dir], color: b.color });
        continue;
      }

      queue.push({ r: nr, c: nc, dir: b.dir, color: b.color });
    }

    let totalTargets = 0;
    let litTargets = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.grid[r][c].type === "TARGET") {
          totalTargets += 1;
          if (this.grid[r][c].activated) litTargets += 1;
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
    const moveBonus = Math.max(0, (this.idealMoves * 2 - this.moves) * 10);
    const earned = 100 + targetCount * 50 + moveBonus + (this.usedHint ? 0 : 50) + (this.moves <= this.idealMoves ? 150 : 0);

    let stars = 1;
    if (this.moves <= this.idealMoves * 1.5) stars = 2;
    if (!this.usedHint && this.moves <= this.idealMoves) stars = 3;

    this.score += earned;
    this.storage.data.score = this.score;
    if (this.level >= this.storage.data.unlockedLevel) this.storage.data.unlockedLevel = this.level + 1;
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
        if (!t.locked && (t.type === "MIRROR" || t.type === "SPLITTER") && t.rot !== t.solutionRot) {
          t.rot = t.solutionRot;
          this.hintsLeft -= 1;
          this.usedHint = true;
          this.hintFlash = { r, c, timer: 1.0 };
          this.audio.hint();
          this._traceLasers(false);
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

    // Grid cells
    for (let r = 0; r < this.gridSize; r++) {
      for (let c = 0; c < this.gridSize; c++) {
        const t = this.grid[r][c];
        const x = c * cell;
        const y = r * cell;
        ctx.fillStyle = t.type === "BLOCKER" ? "#1e1b2e" : "rgba(13, 22, 54, 0.78)";
        ctx.strokeStyle =
          this.hintFlash && this.hintFlash.r === r && this.hintFlash.c === c
            ? "#fbbf24"
            : "rgba(0, 243, 255, 0.14)";
        ctx.lineWidth = this.hintFlash && this.hintFlash.r === r && this.hintFlash.c === c ? 3 : 1.5;
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2, 8);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Laser beams
    for (const b of this.beams) {
      const x1 = (b.c1 + 0.5) * cell;
      const y1 = (b.r1 + 0.5) * cell;
      const x2 = (b.c2 + 0.5) * cell;
      const y2 = (b.r2 + 0.5) * cell;
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    // Optical tiles
    for (let r = 0; r < this.gridSize; r++) {
      for (let c = 0; c < this.gridSize; c++) {
        const t = this.grid[r][c];
        const cx = (c + 0.5) * cell;
        const cy = (r + 0.5) * cell;

        if (t.type === "SOURCE") {
          ctx.fillStyle = "#00f3ff";
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.22, 0, Math.PI * 2);
          ctx.fill();
        } else if (t.type === "TARGET") {
          const targetCol = t.reqColor ? BEAM_COLORS[t.reqColor] : "#00ff88";
          ctx.fillStyle = t.activated ? targetCol : "rgba(255, 255, 255, 0.15)";
          ctx.strokeStyle = targetCol;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (t.type === "MIRROR" || t.type === "SPLITTER") {
          const half = cell * 0.3;
          ctx.save();
          ctx.strokeStyle = t.type === "SPLITTER" ? "#fbbf24" : "#f8fafc";
          ctx.lineWidth = 5;
          ctx.lineCap = "round";
          if (t.type === "SPLITTER") ctx.setLineDash([6, 4]);
          ctx.beginPath();
          if (t.rot % 2 === 0) {
            ctx.moveTo(cx - half, cy + half);
            ctx.lineTo(cx + half, cy - half);
          } else {
            ctx.moveTo(cx - half, cy - half);
            ctx.lineTo(cx + half, cy + half);
          }
          ctx.stroke();
          ctx.restore();
        } else if (t.type === "PRISM") {
          ctx.fillStyle = "rgba(176, 38, 255, 0.35)";
          ctx.strokeStyle = "#b026ff";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy - cell * 0.25);
          ctx.lineTo(cx + cell * 0.25, cy + cell * 0.2);
          ctx.lineTo(cx - cell * 0.25, cy + cell * 0.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (t.type === "BLOCKER") {
          ctx.fillStyle = "#334155";
          ctx.fillRect(cx - cell * 0.24, cy - cell * 0.24, cell * 0.48, cell * 0.48);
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

export function createNeonGridGame(container, options = {}) {
  if (!container) throw new Error("createNeonGridGame requires a valid DOM container.");
  const game = new NeonGridGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createNeonGridGame = createNeonGridGame;

const standaloneRoot = document.getElementById("neon-grid-root");
if (standaloneRoot) {
  createNeonGridGame(standaloneRoot);
}
