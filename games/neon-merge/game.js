/* ==========================================================================
   NEON MERGE – ENERGY FUSION
   HTML5 Canvas Merge Puzzle Engine, Power-Ups, Undo, Audio & Public API
   ========================================================================== */

const CANVAS_SIZE = 560;
const STORAGE_KEY = "neon_merge_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  READY: "READY",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
  VICTORY: "VICTORY"
};

const TILE_COLORS = {
  2: { bg: "#1e3a8a", border: "#3b82f6", text: "#eff6ff" },
  4: { bg: "#0e7490", border: "#00f3ff", text: "#ecfeff" },
  8: { bg: "#065f46", border: "#00ff88", text: "#ecfdf5" },
  16: { bg: "#854d0e", border: "#fbbf24", text: "#fefce8" },
  32: { bg: "#9a3412", border: "#f97316", text: "#fff7ed" },
  64: { bg: "#991b1b", border: "#ef4444", text: "#fef2f2" },
  128: { bg: "#86198f", border: "#ff2a85", text: "#fdf4ff" },
  256: { bg: "#581c87", border: "#b026ff", text: "#faf5ff" },
  512: { bg: "#9d174d", border: "#f472b6", text: "#fdf2f8" },
  1024: { bg: "#334155", border: "#ffffff", text: "#ffffff" },
  2048: { bg: "#78350f", border: "#fde047", text: "#fef08a" }
};

function getTileStyle(val) {
  if (TILE_COLORS[val]) return TILE_COLORS[val];
  return { bg: "#4c1d95", border: "#00f3ff", text: "#ffffff" };
}

class StorageManager {
  constructor() {
    this.data = this.load();
  }

  _defaults() {
    return {
      bestScore: 0,
      bestTile: 2,
      lastMode: "classic",
      lastSize: 4,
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
        bestTile: num(p.bestTile, 2, 2),
        lastMode: ["classic", "time", "moves", "endless"].includes(p.lastMode) ? p.lastMode : "classic",
        lastSize: [4, 5, 6].includes(Number(p.lastSize)) ? Number(p.lastSize) : 4,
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
  move() { this.tone({ freq: 300, endFreq: 420, duration: 0.04, type: "sine", gain: 0.05 }); }
  merge(val = 4) {
    const base = Math.min(900, 360 + Math.log2(Math.max(2, val)) * 55);
    this.tone({ freq: base, endFreq: base * 1.35, duration: 0.09, type: "triangle", gain: 0.11 });
  }
  powerup() { this.tone({ freq: 540, endFreq: 1080, duration: 0.12, gain: 0.1 }); }
  undo() { this.tone({ freq: 480, endFreq: 320, duration: 0.08, type: "triangle", gain: 0.08 }); }
  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ freq: f, duration: 0.14, type: "triangle", gain: 0.1, delay: i * 0.07 }));
  }
  gameover() { this.tone({ freq: 240, endFreq: 80, duration: 0.28, type: "sawtooth", gain: 0.14 }); }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export class NeonMergeGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.volume);

    this.mode = this.storage.data.lastMode || "classic";
    this.size = this.storage.data.lastSize || 4;
    this.grid = [];
    this.score = 0;
    this.moves = 0;
    this.maxMoves = null;
    this.timeLeft = null;
    this.combo = 0;
    this.multiplier = 1;
    this.highestTile = 2;
    this.wonOnce = false;
    this.doubleNextMerge = false;
    this.removeMode = false;

    this.powers = { undo: 3, remove: 2, shuffle: 2, convert: 2, double: 2, clearRow: 1 };
    this.undoStack = [];
    this.particles = [];
    this.popups = [];
    this.pointerStart = null;

    this.rafId = null;
    this.lastTime = 0;
    this.destroyed = false;

    this._buildUI();
    this._bindEvents();
    this._syncMenuUI();
    this._syncSoundUI();
    this._setState(GAME_STATES.MAIN_MENU);
    this._startLoop();
  }

  _buildUI() {
    this.container.innerHTML = `
      <div class="neon-merge-app">
        <header class="neon-merge-header">
          <div class="neon-merge-brand-group">
            <button type="button" class="neon-merge-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="neon-merge-logo-wrap">
              <h1 class="neon-merge-logo">NEON <span class="neon-merge-logo-accent">MERGE</span></h1>
              <p class="neon-merge-subtitle">ENERGY FUSION</p>
            </div>
          </div>
          <div class="neon-merge-header-actions">
            <button type="button" class="neon-merge-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Mute (M)">
              <span aria-hidden="true">&#128266;</span>
              <span class="neon-merge-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="neon-merge-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (P)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="neon-merge-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="neon-merge-icon-btn" data-action="restart" aria-label="Restart Game" title="Restart (R)" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="neon-merge-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="neon-merge-hud" aria-label="Game HUD">
          <div class="neon-merge-stat"><span class="neon-merge-stat-label">Score</span><span class="neon-merge-stat-val" data-el="hud-score">0</span></div>
          <div class="neon-merge-stat"><span class="neon-merge-stat-label">Best</span><span class="neon-merge-stat-val neon-merge-stat-val--purple" data-el="hud-best">0</span></div>
          <div class="neon-merge-stat"><span class="neon-merge-stat-label">Top Core</span><span class="neon-merge-stat-val neon-merge-stat-val--amber" data-el="hud-top">2</span></div>
          <div class="neon-merge-stat"><span class="neon-merge-stat-label">Combo</span><span class="neon-merge-stat-val neon-merge-stat-val--green" data-el="hud-combo">1x</span></div>
          <div class="neon-merge-stat"><span class="neon-merge-stat-label">Moves</span><span class="neon-merge-stat-val" data-el="hud-moves">0</span></div>
          <div class="neon-merge-stat"><span class="neon-merge-stat-label" data-el="hud-limit-label">Limit</span><span class="neon-merge-stat-val neon-merge-stat-val--pink" data-el="hud-limit">&infin;</span></div>
        </section>

        <main class="neon-merge-stage-wrap">
          <div class="neon-merge-stage" data-el="stage">
            <canvas class="neon-merge-canvas" data-el="canvas" aria-label="Neon Merge Grid"></canvas>

            <!-- MAIN MENU -->
            <section class="neon-merge-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="neon-merge-modal">
                <p class="neon-merge-tag">SLIDE. FUSE. OVERLOAD.</p>
                <h2 class="neon-merge-title">NEON MERGE</h2>
                <p class="neon-merge-desc">Slide matching energy cores together to double their power and forge the 2048 Ultimate Core.</p>

                <div class="neon-merge-chips">
                  <button type="button" class="neon-merge-chip-btn is-active" data-size="4"><span class="neon-merge-chip-name">4x4</span><span class="neon-merge-chip-sub">Classic</span></button>
                  <button type="button" class="neon-merge-chip-btn" data-size="5"><span class="neon-merge-chip-name">5x5</span><span class="neon-merge-chip-sub">Extended</span></button>
                  <button type="button" class="neon-merge-chip-btn" data-size="6"><span class="neon-merge-chip-name">6x6</span><span class="neon-merge-chip-sub">Expert</span></button>
                </div>

                <div class="neon-merge-modes">
                  <button type="button" class="neon-merge-chip-btn is-active" data-mode="classic"><span class="neon-merge-chip-name">CLASSIC</span><span class="neon-merge-chip-sub">Reach 2048</span></button>
                  <button type="button" class="neon-merge-chip-btn" data-mode="time"><span class="neon-merge-chip-name">TIME ATTACK</span><span class="neon-merge-chip-sub">90s Blitz</span></button>
                  <button type="button" class="neon-merge-chip-btn" data-mode="moves"><span class="neon-merge-chip-name">MOVE LIMIT</span><span class="neon-merge-chip-sub">60 Moves</span></button>
                  <button type="button" class="neon-merge-chip-btn" data-mode="endless"><span class="neon-merge-chip-name">ENDLESS</span><span class="neon-merge-chip-sub">High Score</span></button>
                </div>

                <div class="neon-merge-btn-stack">
                  <button type="button" class="neon-merge-btn neon-merge-btn--primary" data-action="start">PLAY</button>
                  <div class="neon-merge-btn-row">
                    <button type="button" class="neon-merge-btn neon-merge-btn--secondary" data-action="howto">HOW TO PLAY</button>
                    <button type="button" class="neon-merge-btn neon-merge-btn--secondary" data-action="sound"><span data-el="menu-sound-label">SOUND: ON</span></button>
                  </div>
                </div>
                <div class="neon-merge-volume-row">
                  <label for="nm-vol">Volume</label>
                  <input id="nm-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
              </div>
            </section>

            <!-- HOW TO PLAY -->
            <section class="neon-merge-overlay" data-el="overlay-howto" hidden aria-label="How to Play">
              <div class="neon-merge-modal">
                <p class="neon-merge-tag">FUSION MANUAL</p>
                <h2 class="neon-merge-title">HOW TO PLAY</h2>
                <div class="neon-merge-howto">
                  <div><strong>Controls:</strong> Arrow Keys or <strong>WASD</strong> on desktop; swipe in 4 directions on mobile.</div>
                  <div><strong>Merging:</strong> Matching tiles double in value (2 &rarr; 4 &rarr; 8 ... &rarr; 2048+). Consecutive merge turns build up to a <strong>5x</strong> Combo!</div>
                  <div><strong>Power-Ups:</strong> Use <strong>Undo</strong>, <strong>Remove</strong> (tap any tile), <strong>Shuffle</strong>, <strong>Upgrade</strong>, <strong>2X Next</strong>, and <strong>Clear Row</strong>.</div>
                </div>
                <button type="button" class="neon-merge-btn neon-merge-btn--primary" data-action="close-howto">BACK TO MENU</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="neon-merge-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="neon-merge-modal">
                <p class="neon-merge-tag">REACTOR STANDBY</p>
                <h2 class="neon-merge-title">PAUSED</h2>
                <div class="neon-merge-btn-stack">
                  <button type="button" class="neon-merge-btn neon-merge-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="neon-merge-btn neon-merge-btn--secondary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-merge-btn neon-merge-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- VICTORY -->
            <section class="neon-merge-overlay" data-el="overlay-victory" hidden aria-label="Victory">
              <div class="neon-merge-modal">
                <p class="neon-merge-tag">2048 CORE FORGED!</p>
                <h2 class="neon-merge-title">VICTORY!</h2>
                <p class="neon-merge-desc">You forged the Ultimate Energy Core! Continue playing for an even higher score or start fresh.</p>
                <div class="neon-merge-btn-stack">
                  <button type="button" class="neon-merge-btn neon-merge-btn--primary" data-action="continue">KEEP GOING</button>
                  <button type="button" class="neon-merge-btn neon-merge-btn--secondary" data-action="restart">NEW GAME</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="neon-merge-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="neon-merge-modal">
                <p class="neon-merge-tag neon-merge-tag--danger" data-el="go-reason">NO VALID MOVES</p>
                <h2 class="neon-merge-title">GAME OVER</h2>
                <div class="neon-merge-go-grid">
                  <div class="neon-merge-go-box"><span class="neon-merge-go-label">Final Score</span><span class="neon-merge-go-val" data-el="go-score">0</span></div>
                  <div class="neon-merge-go-box"><span class="neon-merge-go-label">Best Score</span><span class="neon-merge-go-val" data-el="go-best">0</span></div>
                  <div class="neon-merge-go-box"><span class="neon-merge-go-label">Highest Core</span><span class="neon-merge-go-val" data-el="go-top">2</span></div>
                  <div class="neon-merge-go-box"><span class="neon-merge-go-label">Total Moves</span><span class="neon-merge-go-val" data-el="go-moves">0</span></div>
                </div>
                <div class="neon-merge-btn-stack">
                  <button type="button" class="neon-merge-btn neon-merge-btn--primary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-merge-btn neon-merge-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="neon-merge-action-bar">
            <button type="button" class="neon-merge-tool-btn" data-power="undo" disabled>UNDO (<span data-el="p-undo">3</span>)</button>
            <button type="button" class="neon-merge-tool-btn" data-power="remove" disabled>REMOVE (<span data-el="p-remove">2</span>)</button>
            <button type="button" class="neon-merge-tool-btn" data-power="shuffle" disabled>SHUFFLE (<span data-el="p-shuffle">2</span>)</button>
            <button type="button" class="neon-merge-tool-btn" data-power="convert" disabled>UPGRADE (<span data-el="p-convert">2</span>)</button>
            <button type="button" class="neon-merge-tool-btn" data-power="double" disabled>2X NEXT (<span data-el="p-double">2</span>)</button>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".neon-merge-app");
    this.els = {};
    this.root.querySelectorAll("[data-el]").forEach((el) => {
      this.els[el.getAttribute("data-el")] = el;
    });
    this.els.pauseBtn = this.root.querySelector('[data-action="pause"]');
    this.els.restartBtn = this.root.querySelector('[data-action="restart"]');
    this.els.soundBtns = this.root.querySelectorAll('[data-action="sound"]');
    this.els.sizeBtns = this.root.querySelectorAll("[data-size]");
    this.els.modeBtns = this.root.querySelectorAll("[data-mode]");
    this.els.powerBtns = this.root.querySelectorAll("[data-power]");
    this.ctx = this.els.canvas.getContext("2d");
  }

  _bindEvents() {
    this._onClick = (e) => {
      const sizeBtn = e.target.closest("[data-size]");
      if (sizeBtn) {
        this.audio.click();
        this.size = Number(sizeBtn.getAttribute("data-size"));
        this.storage.data.lastSize = this.size;
        this.storage.save();
        this._syncMenuUI();
        return;
      }

      const modeBtn = e.target.closest("[data-mode]");
      if (modeBtn) {
        this.audio.click();
        this.mode = modeBtn.getAttribute("data-mode");
        this.storage.data.lastMode = this.mode;
        this.storage.save();
        this._syncMenuUI();
        return;
      }

      const powBtn = e.target.closest("[data-power]");
      if (powBtn && this.state === GAME_STATES.PLAYING) {
        this._usePowerUp(powBtn.getAttribute("data-power"));
        return;
      }

      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const act = btn.getAttribute("data-action");
      if (act === "start") this.start();
      else if (act === "pause") this.togglePause();
      else if (act === "resume") this.resume();
      else if (act === "continue") this._setState(GAME_STATES.PLAYING);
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
      this.storage.data.volume = val;
      this.storage.save();
    };

    this._onKeyDown = (e) => {
      if (e.code === "KeyM" && this.state !== GAME_STATES.LOADING) {
        this.toggleSound();
        return;
      }
      if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.PAUSED) return;

      if (e.code === "KeyP") { e.preventDefault(); this.togglePause(); return; }
      if (e.code === "KeyR") { e.preventDefault(); this.restart(); return; }
      if (this.state !== GAME_STATES.PLAYING) return;

      if (e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); this._move("UP"); }
      else if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); this._move("DOWN"); }
      else if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); this._move("LEFT"); }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); this._move("RIGHT"); }
    };

    this._onPointerDown = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      if (this.removeMode) {
        const rect = this.els.canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_SIZE;
        const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_SIZE;
        const cell = CANVAS_SIZE / this.size;
        const r = Math.floor(y / cell);
        const c = Math.floor(x / cell);
        if (this.grid[r]?.[c]) {
          this._pushUndo();
          this.grid[r][c] = null;
          this.powers.remove -= 1;
          this.removeMode = false;
          this.audio.powerup();
          this._syncHUD();
        }
        return;
      }
      this.pointerStart = { x: e.clientX, y: e.clientY };
    };

    this._onPointerUp = (e) => {
      if (!this.pointerStart || this.state !== GAME_STATES.PLAYING) {
        this.pointerStart = null;
        return;
      }
      const dx = e.clientX - this.pointerStart.x;
      const dy = e.clientY - this.pointerStart.y;
      this.pointerStart = null;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) this._move(dx > 0 ? "RIGHT" : "LEFT");
      else this._move(dy > 0 ? "DOWN" : "UP");
    };

    this._onVisibility = () => {
      if (document.hidden && this.state === GAME_STATES.PLAYING) this.pause();
    };

    this.root.addEventListener("click", this._onClick);
    this.els["vol-slider"].value = String(Math.round(this.audio.volume * 100));
    this.els["vol-slider"].addEventListener("input", this._onVolInput);
    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    this.els.canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointerup", this._onPointerUp);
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

  _syncMenuUI() {
    this.els.sizeBtns.forEach((b) => b.classList.toggle("is-active", Number(b.getAttribute("data-size")) === this.size));
    this.els.modeBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-mode") === this.mode));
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
    this.els["overlay-victory"].hidden = nextState !== GAME_STATES.VICTORY;
    this.els["overlay-gameover"].hidden = nextState !== GAME_STATES.GAME_OVER;

    const active = nextState === GAME_STATES.PLAYING || nextState === GAME_STATES.PAUSED;
    this.els.pauseBtn.disabled = !active;
    this.els.restartBtn.disabled = !active;
    this.els["pause-label"].textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";

    if (nextState === GAME_STATES.GAME_OVER) {
      this.els["go-score"].textContent = String(this.score);
      this.els["go-best"].textContent = String(this.storage.data.bestScore);
      this.els["go-top"].textContent = String(this.highestTile);
      this.els["go-moves"].textContent = String(this.moves);
    }
    this._syncHUD();
  }

  _resetBoard() {
    this.grid = Array.from({ length: this.size }, () => Array(this.size).fill(null));
    this.score = 0;
    this.moves = 0;
    this.combo = 0;
    this.multiplier = 1;
    this.highestTile = 2;
    this.wonOnce = false;
    this.doubleNextMerge = false;
    this.removeMode = false;
    this.powers = { undo: 3, remove: 2, shuffle: 2, convert: 2, double: 2, clearRow: 1 };
    this.undoStack = [];
    this.particles = [];
    this.popups = [];

    this.maxMoves = this.mode === "moves" ? 60 : null;
    this.timeLeft = this.mode === "time" ? 90 : null;

    this._spawnRandomTile();
    this._spawnRandomTile();
    this._syncHUD();
  }

  _spawnRandomTile() {
    const empty = [];
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        if (!this.grid[r][c]) empty.push({ r, c });
      }
    }
    if (empty.length === 0) return false;
    const cell = empty[Math.floor(Math.random() * empty.length)];
    const val = Math.random() < 0.9 ? 2 : 4;
    this.grid[cell.r][cell.c] = { value: val, special: null };
    return true;
  }

  _pushUndo() {
    this.undoStack.push({
      grid: this.grid.map((row) => row.map((cell) => (cell ? { ...cell } : null))),
      score: this.score,
      moves: this.moves,
      combo: this.combo,
      multiplier: this.multiplier,
      highestTile: this.highestTile,
      doubleNextMerge: this.doubleNextMerge
    });
    if (this.undoStack.length > 15) this.undoStack.shift();
  }

  _usePowerUp(kind) {
    if (kind === "undo") {
      if (this.powers.undo <= 0 || this.undoStack.length === 0) return;
      const snap = this.undoStack.pop();
      this.grid = snap.grid;
      this.score = snap.score;
      this.moves = snap.moves;
      this.combo = snap.combo;
      this.multiplier = snap.multiplier;
      this.highestTile = snap.highestTile;
      this.doubleNextMerge = snap.doubleNextMerge;
      this.powers.undo -= 1;
      this.audio.undo();
      this._syncHUD();
    } else if (kind === "remove" && this.powers.remove > 0) {
      this.removeMode = !this.removeMode;
      this.audio.click();
      this._syncHUD();
    } else if (kind === "shuffle" && this.powers.shuffle > 0) {
      this._pushUndo();
      const tiles = [];
      for (let r = 0; r < this.size; r++) {
        for (let c = 0; c < this.size; c++) {
          tiles.push(this.grid[r][c]);
        }
      }
      for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
      }
      let idx = 0;
      for (let r = 0; r < this.size; r++) {
        for (let c = 0; c < this.size; c++) {
          this.grid[r][c] = tiles[idx++];
        }
      }
      this.powers.shuffle -= 1;
      this.audio.powerup();
      this._syncHUD();
    } else if (kind === "convert" && this.powers.convert > 0) {
      // Upgrade lowest tile
      let minCell = null;
      for (let r = 0; r < this.size; r++) {
        for (let c = 0; c < this.size; c++) {
          const t = this.grid[r][c];
          if (t && (!minCell || t.value < minCell.tile.value)) {
            minCell = { r, c, tile: t };
          }
        }
      }
      if (minCell) {
        this._pushUndo();
        minCell.tile.value *= 2;
        if (minCell.tile.value > this.highestTile) this.highestTile = minCell.tile.value;
        this.powers.convert -= 1;
        this.audio.powerup();
        this._syncHUD();
      }
    } else if (kind === "double" && this.powers.double > 0 && !this.doubleNextMerge) {
      this.doubleNextMerge = true;
      this.powers.double -= 1;
      this.audio.powerup();
      this._syncHUD();
    }
  }

  _move(direction) {
    const prevSnapshot = {
      grid: this.grid.map((row) => row.map((cell) => (cell ? { ...cell } : null))),
      score: this.score,
      moves: this.moves,
      combo: this.combo,
      multiplier: this.multiplier,
      highestTile: this.highestTile,
      doubleNextMerge: this.doubleNextMerge
    };

    let moved = false;
    let mergesInMove = 0;
    let maxMergedVal = 0;
    let gainedPoints = 0;

    const slideLine = (line) => {
      const filtered = line.filter(Boolean);
      const out = [];
      let i = 0;
      while (i < filtered.length) {
        if (i + 1 < filtered.length && filtered[i].value === filtered[i + 1].value) {
          const newVal = filtered[i].value * 2;
          out.push({ value: newVal, special: null });
          mergesInMove += 1;
          if (newVal > maxMergedVal) maxMergedVal = newVal;
          gainedPoints += newVal;
          i += 2;
        } else {
          out.push(filtered[i]);
          i += 1;
        }
      }
      while (out.length < this.size) out.push(null);
      return out;
    };

    const nextGrid = Array.from({ length: this.size }, () => Array(this.size).fill(null));
    if (direction === "LEFT" || direction === "RIGHT") {
      for (let r = 0; r < this.size; r++) {
        const row = this.grid[r].slice();
        if (direction === "RIGHT") row.reverse();
        const slid = slideLine(row);
        if (direction === "RIGHT") slid.reverse();
        for (let c = 0; c < this.size; c++) {
          nextGrid[r][c] = slid[c];
          const oldVal = this.grid[r][c]?.value ?? 0;
          const newVal = slid[c]?.value ?? 0;
          if (oldVal !== newVal) moved = true;
        }
      }
    } else {
      for (let c = 0; c < this.size; c++) {
        const col = [];
        for (let r = 0; r < this.size; r++) col.push(this.grid[r][c]);
        if (direction === "DOWN") col.reverse();
        const slid = slideLine(col);
        if (direction === "DOWN") slid.reverse();
        for (let r = 0; r < this.size; r++) {
          nextGrid[r][c] = slid[r];
          const oldVal = this.grid[r][c]?.value ?? 0;
          const newVal = slid[r]?.value ?? 0;
          if (oldVal !== newVal) moved = true;
        }
      }
    }

    if (!moved) return;

    // Commit valid move
    this.undoStack.push(prevSnapshot);
    if (this.undoStack.length > 15) this.undoStack.shift();

    this.grid = nextGrid;
    this.moves += 1;

    if (mergesInMove > 0) {
      this.combo += 1;
      this.multiplier = Math.min(5, 1 + Math.floor(this.combo / 2));
      let bonus = mergesInMove >= 4 ? 100 : mergesInMove === 3 ? 50 : mergesInMove === 2 ? 25 : 0;
      if (maxMergedVal === 128) bonus += 100;
      else if (maxMergedVal === 512) bonus += 500;
      else if (maxMergedVal === 2048) bonus += 2000;
      if (maxMergedVal > this.highestTile) {
        this.highestTile = maxMergedVal;
        bonus += 250;
      }
      const dbl = this.doubleNextMerge ? 2 : 1;
      this.doubleNextMerge = false;
      const totalAdd = (gainedPoints + bonus) * this.multiplier * dbl;
      this.score += totalAdd;
      this.audio.merge(maxMergedVal);
      this.popups.push({ x: CANVAS_SIZE / 2, y: CANVAS_SIZE / 2, text: `+${totalAdd}`, color: "#00ff88", life: 0.9, maxLife: 0.9 });
      this.options.onScoreChange?.(this.score);
      this.options.onTileMerge?.(maxMergedVal);
    } else {
      this.combo = 0;
      this.multiplier = 1;
      this.audio.move();
    }

    if (this.score > this.storage.data.bestScore) {
      this.storage.data.bestScore = this.score;
    }
    if (this.highestTile > this.storage.data.bestTile) {
      this.storage.data.bestTile = this.highestTile;
    }
    this.storage.save();

    this._spawnRandomTile();
    this._syncHUD();

    if (this.mode === "classic" && !this.wonOnce && this.highestTile >= 2048) {
      this.wonOnce = true;
      this.audio.victory();
      this._setState(GAME_STATES.VICTORY);
      return;
    }

    if (this.maxMoves !== null && this.moves >= this.maxMoves) {
      this._triggerGameOver("MOVE LIMIT REACHED");
      return;
    }

    if (!this._hasValidMoves()) {
      this._triggerGameOver("NO VALID MOVES");
    }
  }

  _hasValidMoves() {
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        const cur = this.grid[r][c];
        if (!cur) return true;
        if (r + 1 < this.size && this.grid[r + 1][c]?.value === cur.value) return true;
        if (c + 1 < this.size && this.grid[r][c + 1]?.value === cur.value) return true;
      }
    }
    return false;
  }

  _triggerGameOver(reason) {
    this.audio.gameover();
    this.els["go-reason"].textContent = reason;
    this._setState(GAME_STATES.GAME_OVER);
    this.options.onGameOver?.({
      score: this.score,
      best: this.storage.data.bestScore,
      highestTile: this.highestTile,
      moves: this.moves
    });
  }

  start() {
    this.audio.unlock();
    this.audio.click();
    this._resetBoard();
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
    this._setState(GAME_STATES.MAIN_MENU);
  }

  _syncHUD() {
    this.els["hud-score"].textContent = String(this.score);
    this.els["hud-best"].textContent = String(Math.max(this.score, this.storage.data.bestScore));
    this.els["hud-top"].textContent = String(this.highestTile);
    this.els["hud-combo"].textContent = `${this.multiplier}x`;
    this.els["hud-moves"].textContent = String(this.moves);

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

    this.els["p-undo"].textContent = String(this.powers.undo);
    this.els["p-remove"].textContent = String(this.powers.remove);
    this.els["p-shuffle"].textContent = String(this.powers.shuffle);
    this.els["p-convert"].textContent = String(this.powers.convert);
    this.els["p-double"].textContent = String(this.powers.double);

    const playing = this.state === GAME_STATES.PLAYING;
    this.els.powerBtns.forEach((btn) => {
      const key = btn.getAttribute("data-power");
      if (key === "undo") btn.disabled = !(playing && this.powers.undo > 0 && this.undoStack.length > 0);
      else btn.disabled = !(playing && this.powers[key] > 0);
      if (key === "remove") btn.classList.toggle("is-active", this.removeMode);
      if (key === "double") btn.classList.toggle("is-active", this.doubleNextMerge);
    });
  }

  _startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.state === GAME_STATES.PLAYING) {
        if (this.timeLeft !== null) {
          this.timeLeft -= dt;
          if (this.timeLeft <= 0) {
            this.timeLeft = 0;
            this._triggerGameOver("TIME EXPIRED");
          } else {
            this._syncHUD();
          }
        }
        for (let i = this.popups.length - 1; i >= 0; i--) {
          this.popups[i].life -= dt;
          this.popups[i].y -= 28 * dt;
          if (this.popups[i].life <= 0) this.popups.splice(i, 1);
        }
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
    const gap = 10;
    const cell = (CANVAS_SIZE - gap * (this.size + 1)) / this.size;

    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        const x = gap + c * (cell + gap);
        const y = gap + r * (cell + gap);

        ctx.fillStyle = "rgba(15, 23, 52, 0.78)";
        ctx.strokeStyle = "rgba(0, 243, 255, 0.14)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x, y, cell, cell, 12);
        ctx.fill();
        ctx.stroke();

        const t = this.grid[r][c];
        if (!t) continue;
        const st = getTileStyle(t.value);

        ctx.fillStyle = st.bg;
        ctx.strokeStyle = this.removeMode ? "#ff2a85" : st.border;
        ctx.lineWidth = this.removeMode ? 2.8 : 2.2;
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, cell - 4, cell - 4, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = st.text;
        const fontSize = t.value >= 1024 ? cell * 0.28 : t.value >= 128 ? cell * 0.34 : cell * 0.4;
        ctx.font = `900 ${Math.floor(fontSize)}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(t.value), x + cell / 2, y + cell / 2 + 1);
      }
    }

    ctx.font = "900 18px monospace";
    ctx.textAlign = "center";
    for (const pop of this.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this._resizeObserver.disconnect();
    this.root.removeEventListener("click", this._onClick);
    this.els["vol-slider"].removeEventListener("input", this._onVolInput);
    window.removeEventListener("keydown", this._onKeyDown);
    this.els.canvas.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointerup", this._onPointerUp);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

export function createNeonMergeGame(container, options = {}) {
  if (!container) throw new Error("createNeonMergeGame requires a valid DOM container.");
  const game = new NeonMergeGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createNeonMergeGame = createNeonMergeGame;

const standaloneRoot = document.getElementById("neon-merge-root");
if (standaloneRoot) {
  createNeonMergeGame(standaloneRoot);
}
