/* ==========================================================================
   NEON COLLAPSE – COLOR BLAST
   BFS Group Matching, Chain Reactions, 50+ Levels, Web Audio & Public API
   ========================================================================== */

const GRID_SIZE = 10;
const CANVAS_SIZE = 560;
const STORAGE_KEY = "neon_collapse_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  LEVEL_SELECT: "LEVEL_SELECT",
  READY: "READY",
  PLAYING: "PLAYING",
  RESOLVING: "RESOLVING",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER"
};

const COLORS = [
  { id: 0, name: "Cyan", hex: "#00f3ff", bg: "#083344" },
  { id: 1, name: "Magenta", hex: "#ff2a85", bg: "#500724" },
  { id: 2, name: "Yellow", hex: "#fbbf24", bg: "#451a03" },
  { id: 3, name: "Green", hex: "#00ff88", bg: "#022c22" },
  { id: 4, name: "Orange", hex: "#f97316", bg: "#431407" },
  { id: 5, name: "Purple", hex: "#b026ff", bg: "#3b0764" }
];

const DIRS = [
  { dr: -1, dc: 0 },
  { dr: 0, dc: 1 },
  { dr: 1, dc: 0 },
  { dr: 0, dc: -1 }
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
        bestScore: Number.isFinite(Number(p.bestScore)) ? Math.max(0, Math.floor(Number(p.bestScore))) : 0,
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

  tone({ freq = 440, endFreq = null, duration = 0.08, type = "sine", gain = 0.11, delay = 0 }) {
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
  blast(size = 2) {
    const f = Math.min(920, 420 + size * 35);
    this.tone({ freq: f, endFreq: f * 1.4, duration: 0.09, type: "triangle", gain: 0.11 });
  }
  bomb() { this.tone({ freq: 180, endFreq: 45, duration: 0.22, type: "sawtooth", gain: 0.14 }); }
  powerup() { this.tone({ freq: 520, endFreq: 1040, duration: 0.13, type: "triangle", gain: 0.1 }); }
  invalid() { this.tone({ freq: 180, endFreq: 110, duration: 0.08, type: "sawtooth", gain: 0.08 }); }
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

class ParticleSystem {
  constructor(size = 220) {
    this.pool = Array.from({ length: size }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 3, color: "#00f3ff"
    }));
    this.popups = [];
  }

  reset() {
    for (const p of this.pool) p.active = false;
    this.popups.length = 0;
  }

  burst(x, y, color = "#00f3ff", count = 10, speed = 150) {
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
      p.maxLife = 0.3 + Math.random() * 0.3;
      p.life = p.maxLife;
      p.size = 2.5 + Math.random() * 2.5;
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

export class NeonCollapseGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.volume);
    this.particles = new ParticleSystem(220);

    this.mode = "classic"; // classic | moves | time | endless | daily
    this.level = 1;
    this.score = 0;
    this.combo = 0;
    this.highestCombo = 0;
    this.multiplier = 1;
    this.blocksDestroyed = 0;
    this.groupsCleared = 0;
    this.movesLeft = null;
    this.timeLeft = null;
    this.targetScore = 0;
    this.numColors = 4;

    this.grid = [];
    this.hoverGroup = [];
    this.cursor = { r: 0, c: 0 };
    this.activePower = null; // null | "bomb" | "color" | "row"
    this.powers = { bomb: 2, color: 1, row: 1, shuffle: 2, hint: 3 };
    this.hintGroup = [];
    this.rng = Math.random;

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
      <div class="neon-collapse-app">
        <header class="neon-collapse-header">
          <div class="neon-collapse-brand-group">
            <button type="button" class="neon-collapse-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="neon-collapse-logo-wrap">
              <h1 class="neon-collapse-logo">NEON <span class="neon-collapse-logo-accent">COLLAPSE</span></h1>
              <p class="neon-collapse-subtitle">COLOR BLAST</p>
            </div>
          </div>
          <div class="neon-collapse-header-actions">
            <button type="button" class="neon-collapse-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Mute (M)">
              <span aria-hidden="true">&#128266;</span>
              <span class="neon-collapse-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="neon-collapse-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (P)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="neon-collapse-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="neon-collapse-icon-btn" data-action="restart" aria-label="Restart Game" title="Restart (R)" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="neon-collapse-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="neon-collapse-hud" aria-label="Game HUD">
          <div class="neon-collapse-stat"><span class="neon-collapse-stat-label">Score</span><span class="neon-collapse-stat-val" data-el="hud-score">0</span></div>
          <div class="neon-collapse-stat"><span class="neon-collapse-stat-label">Best</span><span class="neon-collapse-stat-val neon-collapse-stat-val--purple" data-el="hud-best">0</span></div>
          <div class="neon-collapse-stat"><span class="neon-collapse-stat-label">Level</span><span class="neon-collapse-stat-val neon-collapse-stat-val--amber" data-el="hud-level">1</span></div>
          <div class="neon-collapse-stat"><span class="neon-collapse-stat-label">Combo</span><span class="neon-collapse-stat-val neon-collapse-stat-val--green" data-el="hud-combo">1x</span></div>
          <div class="neon-collapse-stat"><span class="neon-collapse-stat-label">Blocks</span><span class="neon-collapse-stat-val" data-el="hud-blocks">0</span></div>
          <div class="neon-collapse-stat"><span class="neon-collapse-stat-label" data-el="hud-limit-label">Limit</span><span class="neon-collapse-stat-val neon-collapse-stat-val--pink" data-el="hud-limit">&infin;</span></div>
        </section>

        <div class="neon-collapse-objective" data-el="objective-bar">Clear connected groups of 2+ matching blocks!</div>

        <main class="neon-collapse-stage-wrap">
          <div class="neon-collapse-stage" data-el="stage">
            <canvas class="neon-collapse-canvas" data-el="canvas" aria-label="Neon Collapse Block Grid"></canvas>

            <!-- MAIN MENU -->
            <section class="neon-collapse-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="neon-collapse-modal">
                <p class="neon-collapse-tag">MATCH. BLAST. CHAIN.</p>
                <h2 class="neon-collapse-title">NEON COLLAPSE</h2>
                <p class="neon-collapse-desc">Click or tap groups of 2+ matching neon blocks to detonate combos and trigger chain reactions.</p>
                <div class="neon-collapse-modes">
                  <button type="button" class="neon-collapse-mode-btn is-active" data-mode="classic">
                    <span class="neon-collapse-mode-name">CLASSIC</span>
                    <span class="neon-collapse-mode-sub">Clear the Grid</span>
                  </button>
                  <button type="button" class="neon-collapse-mode-btn" data-mode="moves">
                    <span class="neon-collapse-mode-name">50+ LEVELS</span>
                    <span class="neon-collapse-mode-sub">Move Challenge</span>
                  </button>
                  <button type="button" class="neon-collapse-mode-btn" data-mode="time">
                    <span class="neon-collapse-mode-name">TIME ATTACK</span>
                    <span class="neon-collapse-mode-sub">75s Blitz</span>
                  </button>
                  <button type="button" class="neon-collapse-mode-btn" data-mode="endless">
                    <span class="neon-collapse-mode-name">ENDLESS</span>
                    <span class="neon-collapse-mode-sub">Auto Refill</span>
                  </button>
                  <button type="button" class="neon-collapse-mode-btn" data-mode="daily" style="grid-column: span 2">
                    <span class="neon-collapse-mode-name">DAILY CHALLENGE</span>
                    <span class="neon-collapse-mode-sub" data-el="daily-status">Today's Seed</span>
                  </button>
                </div>
                <div class="neon-collapse-btn-stack">
                  <button type="button" class="neon-collapse-btn neon-collapse-btn--primary" data-action="start">PLAY</button>
                  <div class="neon-collapse-btn-row">
                    <button type="button" class="neon-collapse-btn neon-collapse-btn--secondary" data-action="levels">LEVELS</button>
                    <button type="button" class="neon-collapse-btn neon-collapse-btn--secondary" data-action="howto">HOW TO PLAY</button>
                  </div>
                </div>
                <div class="neon-collapse-volume-row">
                  <label for="ncp-vol">Volume</label>
                  <input id="ncp-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
              </div>
            </section>

            <!-- LEVEL SELECT -->
            <section class="neon-collapse-overlay" data-el="overlay-levels" hidden aria-label="Level Select">
              <div class="neon-collapse-modal">
                <p class="neon-collapse-tag">CHALLENGE SECTORS</p>
                <h2 class="neon-collapse-title">LEVELS 1–50</h2>
                <div class="neon-collapse-level-grid" data-el="level-grid"></div>
                <button type="button" class="neon-collapse-btn neon-collapse-btn--secondary" data-action="close-levels">BACK</button>
              </div>
            </section>

            <!-- HOW TO PLAY -->
            <section class="neon-collapse-overlay" data-el="overlay-howto" hidden aria-label="How to Play">
              <div class="neon-collapse-modal">
                <p class="neon-collapse-tag">BLAST MANUAL</p>
                <h2 class="neon-collapse-title">HOW TO PLAY</h2>
                <div class="neon-collapse-howto">
                  <div><strong>Controls:</strong> Hover &amp; click (or tap) connected groups of 2+ matching blocks. Use Arrow Keys + Enter/Space on keyboard.</div>
                  <div><strong>Special Blocks:</strong> Bombs (3x3), Row/Col Blasters, Lightning (clears color), Rainbow (wild match), and Frozen (2 hits).</div>
                  <div><strong>Power-Ups:</strong> Use <strong>Bomb</strong>, <strong>Color Blast</strong>, <strong>Row Clear</strong>, <strong>Shuffle</strong>, and <strong>Hint</strong> below the board.</div>
                </div>
                <button type="button" class="neon-collapse-btn neon-collapse-btn--primary" data-action="close-howto">BACK TO MENU</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="neon-collapse-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="neon-collapse-modal">
                <p class="neon-collapse-tag">GRID SUSPENDED</p>
                <h2 class="neon-collapse-title">PAUSED</h2>
                <div class="neon-collapse-btn-stack">
                  <button type="button" class="neon-collapse-btn neon-collapse-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="neon-collapse-btn neon-collapse-btn--secondary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-collapse-btn neon-collapse-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- LEVEL COMPLETE -->
            <section class="neon-collapse-overlay" data-el="overlay-complete" hidden aria-label="Level Complete">
              <div class="neon-collapse-modal">
                <p class="neon-collapse-tag">OBJECTIVE CLEARED</p>
                <h2 class="neon-collapse-title">LEVEL COMPLETE!</h2>
                <div class="neon-collapse-go-grid">
                  <div class="neon-collapse-go-box"><span class="neon-collapse-go-label">Stars</span><span class="neon-collapse-go-val" data-el="lc-stars">★★★</span></div>
                  <div class="neon-collapse-go-box"><span class="neon-collapse-go-label">Score</span><span class="neon-collapse-go-val" data-el="lc-score">0</span></div>
                </div>
                <div class="neon-collapse-btn-stack">
                  <button type="button" class="neon-collapse-btn neon-collapse-btn--primary" data-action="next">NEXT LEVEL</button>
                  <button type="button" class="neon-collapse-btn neon-collapse-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="neon-collapse-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="neon-collapse-modal">
                <p class="neon-collapse-tag neon-collapse-tag--danger" data-el="go-reason">NO VALID GROUPS</p>
                <h2 class="neon-collapse-title">GAME OVER</h2>
                <div class="neon-collapse-go-grid">
                  <div class="neon-collapse-go-box"><span class="neon-collapse-go-label">Final Score</span><span class="neon-collapse-go-val" data-el="go-score">0</span></div>
                  <div class="neon-collapse-go-box"><span class="neon-collapse-go-label">Best Score</span><span class="neon-collapse-go-val" data-el="go-best">0</span></div>
                  <div class="neon-collapse-go-box"><span class="neon-collapse-go-label">Groups Cleared</span><span class="neon-collapse-go-val" data-el="go-groups">0</span></div>
                  <div class="neon-collapse-go-box"><span class="neon-collapse-go-label">Highest Combo</span><span class="neon-collapse-go-val" data-el="go-combo">0</span></div>
                </div>
                <div class="neon-collapse-btn-stack">
                  <button type="button" class="neon-collapse-btn neon-collapse-btn--primary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-collapse-btn neon-collapse-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="neon-collapse-action-bar">
            <button type="button" class="neon-collapse-tool-btn" data-power="bomb" disabled>BOMB (<span data-el="p-bomb">2</span>)</button>
            <button type="button" class="neon-collapse-tool-btn" data-power="color" disabled>BLAST (<span data-el="p-color">1</span>)</button>
            <button type="button" class="neon-collapse-tool-btn" data-power="row" disabled>ROW (<span data-el="p-row">1</span>)</button>
            <button type="button" class="neon-collapse-tool-btn" data-power="shuffle" disabled>SHUFFLE (<span data-el="p-shuffle">2</span>)</button>
            <button type="button" class="neon-collapse-tool-btn" data-power="hint" disabled>HINT (<span data-el="p-hint">3</span>)</button>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".neon-collapse-app");
    this.els = {};
    this.root.querySelectorAll("[data-el]").forEach((el) => {
      this.els[el.getAttribute("data-el")] = el;
    });
    this.els.pauseBtn = this.root.querySelector('[data-action="pause"]');
    this.els.restartBtn = this.root.querySelector('[data-action="restart"]');
    this.els.soundBtns = this.root.querySelectorAll('[data-action="sound"]');
    this.els.modeBtns = this.root.querySelectorAll("[data-mode]");
    this.els.powerBtns = this.root.querySelectorAll("[data-power]");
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
        this.mode = "moves";
        this._syncModeUI();
        this.start();
        return;
      }

      const powBtn = e.target.closest("[data-power]");
      if (powBtn && this.state === GAME_STATES.PLAYING) {
        this._activatePowerButton(powBtn.getAttribute("data-power"));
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
        this.level += 1;
        this.start();
      } else if (act === "menu") this.goToMenu();
      else if (act === "sound") this.toggleSound();
      else if (act === "levels") {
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
      if (e.code === "KeyP") { e.preventDefault(); this.togglePause(); return; }
      if (e.code === "KeyR") { e.preventDefault(); this.restart(); return; }
      if (this.state !== GAME_STATES.PLAYING) return;

      if (e.code === "ArrowUp") { e.preventDefault(); this.cursor.r = Math.max(0, this.cursor.r - 1); this.hoverGroup = this._getGroup(this.cursor.r, this.cursor.c); }
      else if (e.code === "ArrowDown") { e.preventDefault(); this.cursor.r = Math.min(GRID_SIZE - 1, this.cursor.r + 1); this.hoverGroup = this._getGroup(this.cursor.r, this.cursor.c); }
      else if (e.code === "ArrowLeft") { e.preventDefault(); this.cursor.c = Math.max(0, this.cursor.c - 1); this.hoverGroup = this._getGroup(this.cursor.r, this.cursor.c); }
      else if (e.code === "ArrowRight") { e.preventDefault(); this.cursor.c = Math.min(GRID_SIZE - 1, this.cursor.c + 1); this.hoverGroup = this._getGroup(this.cursor.r, this.cursor.c); }
      else if (e.code === "Enter" || e.code === "Space") { e.preventDefault(); this._handleCellClick(this.cursor.r, this.cursor.c); }
    };

    this._onCanvasMove = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      const cell = this._cellFromPointer(e);
      if (cell) {
        this.cursor = cell;
        this.hoverGroup = this._getGroup(cell.r, cell.c);
      } else {
        this.hoverGroup = [];
      }
    };

    this._onCanvasDown = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      const cell = this._cellFromPointer(e);
      if (cell) this._handleCellClick(cell.r, cell.c);
    };

    this._onVisibility = () => {
      if (document.hidden && this.state === GAME_STATES.PLAYING) this.pause();
    };

    this.root.addEventListener("click", this._onClick);
    this.els["vol-slider"].value = String(Math.round(this.audio.volume * 100));
    this.els["vol-slider"].addEventListener("input", this._onVolInput);
    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    this.els.canvas.addEventListener("pointermove", this._onCanvasMove);
    this.els.canvas.addEventListener("pointerdown", this._onCanvasDown);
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

  _cellFromPointer(e) {
    const rect = this.els.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_SIZE;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_SIZE;
    const cellPx = CANVAS_SIZE / GRID_SIZE;
    const c = Math.floor(x / cellPx);
    const r = Math.floor(y / cellPx);
    if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) return { r, c };
    return null;
  }

  _syncModeUI() {
    this.els.modeBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-mode") === this.mode));
    const daily = getTodaySeed();
    this.els["daily-status"].textContent = this.storage.data.dailyCompleted[daily.key] ? "Completed ✓" : "Today's Seed";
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
      btn.className = `neon-collapse-lvl-btn ${stars > 0 ? "is-done" : ""}`;
      btn.setAttribute("data-lvl", String(i));
      btn.innerHTML = `<span>${i}</span><span class="neon-collapse-lvl-stars">${stars > 0 ? "★".repeat(stars) : "···"}</span>`;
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
    this.els.restartBtn.disabled = !active;
    this.els["pause-label"].textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";

    if (nextState === GAME_STATES.GAME_OVER) {
      this.els["go-score"].textContent = String(this.score);
      this.els["go-best"].textContent = String(this.storage.data.bestScore);
      this.els["go-groups"].textContent = String(this.groupsCleared);
      this.els["go-combo"].textContent = String(this.highestCombo);
    }
    this._syncHUD();
  }

  start() {
    this.audio.unlock();
    this.audio.click();
    this._resetBoard();
    this._setState(GAME_STATES.READY);
    this._setState(GAME_STATES.PLAYING);
  }

  _resetBoard() {
    this.score = 0;
    this.combo = 0;
    this.highestCombo = 0;
    this.multiplier = 1;
    this.blocksDestroyed = 0;
    this.groupsCleared = 0;
    this.hoverGroup = [];
    this.hintGroup = [];
    this.activePower = null;
    this.powers = { bomb: 2, color: 1, row: 1, shuffle: 2, hint: 3 };
    this.particles.reset();

    this.numColors = this.mode === "moves" ? Math.min(6, 4 + Math.floor((this.level - 1) / 15)) : 5;
    this.movesLeft = this.mode === "moves" ? Math.max(16, 28 - Math.floor(this.level / 8)) : null;
    this.timeLeft = this.mode === "time" ? 75 : null;
    this.targetScore = this.mode === "moves" ? 800 + this.level * 220 : 0;

    if (this.mode === "daily") this.rng = mulberry32(getTodaySeed().seed);
    else if (this.mode === "moves") this.rng = mulberry32(this.level * 4999 + 313);
    else this.rng = Math.random;

    this.grid = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => this._randomBlock())
    );

    if (this.mode === "moves") {
      this.els["objective-bar"].textContent = `Objective: Reach ${this.targetScore} pts in ${this.movesLeft} moves!`;
    } else if (this.mode === "time") {
      this.els["objective-bar"].textContent = "Time Attack: Blast as many groups as possible in 75s!";
    } else if (this.mode === "endless") {
      this.els["objective-bar"].textContent = "Endless Mode: Columns refill continuously!";
    } else {
      this.els["objective-bar"].textContent = "Classic: Clear connected groups of 2+ matching blocks!";
    }

    this._syncHUD();
  }

  _randomBlock() {
    const roll = this.rng();
    const color = Math.floor(this.rng() * this.numColors);
    let special = null;
    if (roll < 0.03) special = "bomb";
    else if (roll < 0.05) special = "row";
    else if (roll < 0.065) special = "col";
    else if (roll < 0.08) special = "lightning";
    return { color, special, hp: 1 };
  }

  _getGroup(sr, sc) {
    const start = this.grid[sr]?.[sc];
    if (!start || start.special === "stone") return [];
    if (start.special === "bomb" || start.special === "row" || start.special === "col" || start.special === "lightning") {
      return [{ r: sr, c: sc }];
    }

    const targetColor = start.color;
    const visited = new Set([`${sr},${sc}`]);
    const queue = [{ r: sr, c: sc }];
    const group = [];

    while (queue.length > 0) {
      const cur = queue.shift();
      group.push(cur);
      for (const d of DIRS) {
        const nr = cur.r + d.dr;
        const nc = cur.c + d.dc;
        if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) continue;
        const key = `${nr},${nc}`;
        if (visited.has(key)) continue;
        const nb = this.grid[nr][nc];
        if (!nb || nb.special === "stone") continue;
        if (nb.color === targetColor || nb.special === "rainbow") {
          visited.add(key);
          queue.push({ r: nr, c: nc });
        }
      }
    }
    return group;
  }

  _handleCellClick(r, c) {
    if (this.activePower) {
      this._executePowerAt(r, c);
      return;
    }

    const block = this.grid[r]?.[c];
    if (!block) return;

    const group = this._getGroup(r, c);
    const isSpecialTrigger = block.special === "bomb" || block.special === "row" || block.special === "col" || block.special === "lightning";
    if (!isSpecialTrigger && group.length < 2) {
      this.combo = 0;
      this.multiplier = 1;
      this.audio.invalid();
      this._syncHUD();
      return;
    }

    this._destroyCellsWithChains(group, block.color);
    this._applyGravityAndCollapse();
    this.hoverGroup = [];
    this.hintGroup = [];

    if (this.movesLeft !== null) {
      this.movesLeft -= 1;
    }

    if (this.score > this.storage.data.bestScore) {
      this.storage.data.bestScore = this.score;
      this.storage.save();
    }

    this._syncHUD();

    // Check win/end conditions
    if (this.mode === "moves" && this.score >= this.targetScore) {
      this._handleLevelComplete();
      return;
    }

    if (this.movesLeft !== null && this.movesLeft <= 0) {
      this._triggerGameOver("OUT OF MOVES");
      return;
    }

    if (!this._hasAnyValidMove()) {
      if (this.mode === "endless" || this.mode === "time") {
        this._shuffleBoard();
      } else {
        const totalRemaining = this.grid.flat().filter(Boolean).length;
        if (totalRemaining === 0) {
          this.score += 500;
          this._handleLevelComplete();
        } else {
          this._triggerGameOver("NO VALID GROUPS LEFT");
        }
      }
    }
  }

  _destroyCellsWithChains(initialCells, refColor) {
    const toClear = new Map();
    const queue = initialCells.map((p) => ({ ...p }));
    const triggeredSpecials = new Set();

    while (queue.length > 0) {
      const { r, c } = queue.shift();
      const key = `${r},${c}`;
      if (toClear.has(key)) continue;
      const b = this.grid[r]?.[c];
      if (!b) continue;
      toClear.set(key, { r, c, block: b });

      if (b.special && !triggeredSpecials.has(key)) {
        triggeredSpecials.add(key);
        if (b.special === "bomb") {
          this.audio.bomb();
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && this.grid[nr][nc]) {
                queue.push({ r: nr, c: nc });
              }
            }
          }
        } else if (b.special === "row") {
          this.audio.bomb();
          for (let nc = 0; nc < GRID_SIZE; nc++) {
            if (this.grid[r][nc]) queue.push({ r, c: nc });
          }
        } else if (b.special === "col") {
          this.audio.bomb();
          for (let nr = 0; nr < GRID_SIZE; nr++) {
            if (this.grid[nr][c]) queue.push({ r: nr, c });
          }
        } else if (b.special === "lightning") {
          this.audio.powerup();
          const targetCol = refColor ?? b.color;
          for (let nr = 0; nr < GRID_SIZE; nr++) {
            for (let nc = 0; nc < GRID_SIZE; nc++) {
              if (this.grid[nr][nc]?.color === targetCol) queue.push({ r: nr, c: nc });
            }
          }
        }
      }
    }

    const count = toClear.size;
    const cellPx = CANVAS_SIZE / GRID_SIZE;
    for (const { r, c, block } of toClear.values()) {
      const colHex = COLORS[block.color]?.hex || "#00f3ff";
      this.particles.burst((c + 0.5) * cellPx, (r + 0.5) * cellPx, colHex, 6, 130);
      this.grid[r][c] = null;
    }

    this.blocksDestroyed += count;
    this.groupsCleared += 1;
    this.combo += 1;
    if (this.combo > this.highestCombo) this.highestCombo = this.combo;
    this.multiplier = this.combo >= 8 ? 4 : this.combo >= 5 ? 3 : this.combo >= 3 ? 2 : 1;

    const pts = this._calcGroupScore(count) * this.multiplier + triggeredSpecials.size * 50;
    this.score += pts;
    this.audio.blast(count);
    this.particles.popup(CANVAS_SIZE / 2, CANVAS_SIZE / 2, `+${pts}`, "#00ff88");
    this.options.onScoreChange?.(this.score);
  }

  _calcGroupScore(n) {
    if (n <= 2) return 10;
    if (n === 3) return 20;
    if (n === 4) return 40;
    if (n === 5) return 70;
    if (n === 6) return 110;
    if (n <= 10) return 110 + (n - 6) * 15;
    return 170 + (n - 10) * 25;
  }

  _applyGravityAndCollapse() {
    // 1. Gravity downward
    for (let c = 0; c < GRID_SIZE; c++) {
      let writeR = GRID_SIZE - 1;
      for (let r = GRID_SIZE - 1; r >= 0; r--) {
        if (this.grid[r][c]) {
          const temp = this.grid[r][c];
          this.grid[r][c] = null;
          this.grid[writeR][c] = temp;
          writeR -= 1;
        }
      }
      // Endless & Time Attack refill top
      if (this.mode === "endless" || this.mode === "time") {
        while (writeR >= 0) {
          this.grid[writeR][c] = this._randomBlock();
          writeR -= 1;
        }
      }
    }

    // 2. Column collapse left (in Classic / Move Challenge / Daily)
    if (this.mode !== "endless" && this.mode !== "time") {
      let writeC = 0;
      for (let c = 0; c < GRID_SIZE; c++) {
        const hasBlock = this.grid.some((row) => row[c] !== null);
        if (hasBlock) {
          if (writeC !== c) {
            for (let r = 0; r < GRID_SIZE; r++) {
              this.grid[r][writeC] = this.grid[r][c];
              this.grid[r][c] = null;
            }
          }
          writeC += 1;
        }
      }
    }
  }

  _hasAnyValidMove() {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const b = this.grid[r][c];
        if (!b) continue;
        if (b.special === "bomb" || b.special === "row" || b.special === "col" || b.special === "lightning") return true;
        if (this._getGroup(r, c).length >= 2) return true;
      }
    }
    return false;
  }

  _activatePowerButton(kind) {
    if (kind === "shuffle" && this.powers.shuffle > 0) {
      this.powers.shuffle -= 1;
      this.audio.powerup();
      this._shuffleBoard();
      this._syncHUD();
    } else if (kind === "hint" && this.powers.hint > 0) {
      let best = [];
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const g = this._getGroup(r, c);
          if (g.length > best.length) best = g;
        }
      }
      if (best.length >= 2) {
        this.powers.hint -= 1;
        this.hintGroup = best;
        this.audio.powerup();
        this._syncHUD();
      }
    } else if ((kind === "bomb" || kind === "color" || kind === "row") && this.powers[kind] > 0) {
      this.activePower = this.activePower === kind ? null : kind;
      this.audio.click();
      this._syncHUD();
    }
  }

  _executePowerAt(r, c) {
    const kind = this.activePower;
    this.activePower = null;
    if (kind === "bomb" && this.powers.bomb > 0) {
      this.powers.bomb -= 1;
      const cells = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE && this.grid[nr][nc]) cells.push({ r: nr, c: nc });
        }
      }
      this._destroyCellsWithChains(cells);
    } else if (kind === "color" && this.powers.color > 0 && this.grid[r][c]) {
      this.powers.color -= 1;
      const col = this.grid[r][c].color;
      const cells = [];
      for (let nr = 0; nr < GRID_SIZE; nr++) {
        for (let nc = 0; nc < GRID_SIZE; nc++) {
          if (this.grid[nr][nc]?.color === col) cells.push({ r: nr, c: nc });
        }
      }
      this._destroyCellsWithChains(cells, col);
    } else if (kind === "row" && this.powers.row > 0) {
      this.powers.row -= 1;
      const cells = [];
      for (let nc = 0; nc < GRID_SIZE; nc++) {
        if (this.grid[r][nc]) cells.push({ r, c: nc });
      }
      this._destroyCellsWithChains(cells);
    }
    this._applyGravityAndCollapse();
    this._syncHUD();
  }

  _shuffleBoard() {
    const flat = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (this.grid[r][c]) flat.push(this.grid[r][c]);
      }
    }
    for (let i = flat.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [flat[i], flat[j]] = [flat[j], flat[i]];
    }
    let idx = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (this.grid[r][c]) this.grid[r][c] = flat[idx++];
      }
    }
  }

  _handleLevelComplete() {
    this.audio.complete();
    const stars = this.movesLeft >= 8 ? 3 : this.movesLeft >= 3 ? 2 : 1;
    if (this.level >= this.storage.data.unlockedLevel) this.storage.data.unlockedLevel = this.level + 1;
    this.storage.data.starsByLevel[this.level] = Math.max(stars, this.storage.data.starsByLevel[this.level] || 0);
    if (this.mode === "daily") {
      this.storage.data.dailyCompleted[getTodaySeed().key] = true;
      this._syncModeUI();
    }
    this.storage.save();
    this.els["lc-stars"].textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    this.els["lc-score"].textContent = String(this.score);
    this.options.onLevelComplete?.(this.level, { score: this.score, stars });
    this._setState(GAME_STATES.LEVEL_COMPLETE);
  }

  _triggerGameOver(reason) {
    this.audio.gameover();
    this.els["go-reason"].textContent = reason;
    this._setState(GAME_STATES.GAME_OVER);
    this.options.onGameOver?.({ score: this.score, best: this.storage.data.bestScore, groups: this.groupsCleared });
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
    this.els["hud-level"].textContent = this.mode === "daily" ? "DAILY" : String(this.level);
    this.els["hud-combo"].textContent = `${this.multiplier}x`;
    this.els["hud-blocks"].textContent = String(this.blocksDestroyed);

    if (this.timeLeft !== null) {
      this.els["hud-limit-label"].textContent = "Time";
      this.els["hud-limit"].textContent = `${Math.max(0, Math.ceil(this.timeLeft))}s`;
    } else if (this.movesLeft !== null) {
      this.els["hud-limit-label"].textContent = "Moves";
      this.els["hud-limit"].textContent = String(Math.max(0, this.movesLeft));
    } else {
      this.els["hud-limit-label"].textContent = "Limit";
      this.els["hud-limit"].textContent = "∞";
    }

    this.els["p-bomb"].textContent = String(this.powers.bomb);
    this.els["p-color"].textContent = String(this.powers.color);
    this.els["p-row"].textContent = String(this.powers.row);
    this.els["p-shuffle"].textContent = String(this.powers.shuffle);
    this.els["p-hint"].textContent = String(this.powers.hint);

    const playing = this.state === GAME_STATES.PLAYING;
    this.els.powerBtns.forEach((b) => {
      const k = b.getAttribute("data-power");
      b.disabled = !(playing && this.powers[k] > 0);
      b.classList.toggle("is-active", this.activePower === k);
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
        this.particles.update(dt);
        if (this.timeLeft !== null) {
          this.timeLeft -= dt;
          if (this.timeLeft <= 0) {
            this.timeLeft = 0;
            this._triggerGameOver("TIME EXPIRED");
          } else {
            this._syncHUD();
          }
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
    const cell = CANVAS_SIZE / GRID_SIZE;
    const hoverSet = new Set(this.hoverGroup.map((p) => `${p.r},${p.c}`));
    const hintSet = new Set(this.hintGroup.map((p) => `${p.r},${p.c}`));

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const b = this.grid[r][c];
        if (!b) continue;
        const col = COLORS[b.color] || COLORS[0];
        const x = c * cell + 3;
        const y = r * cell + 3;
        const sz = cell - 6;
        const isHover = hoverSet.has(`${r},${c}`) && this.hoverGroup.length >= 2;
        const isHint = hintSet.has(`${r},${c}`);

        ctx.fillStyle = col.bg;
        ctx.strokeStyle = isHint ? "#ffffff" : isHover ? "#ffffff" : col.hex;
        ctx.lineWidth = isHint || isHover ? 3 : 2;
        ctx.beginPath();
        ctx.roundRect(x, y, sz, sz, 8);
        ctx.fill();
        ctx.stroke();

        // Inner glow core or special icon
        if (b.special) {
          ctx.fillStyle = "#ffffff";
          ctx.font = "900 16px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const icon = b.special === "bomb" ? "💣" : b.special === "row" ? "↔" : b.special === "col" ? "↕" : "⚡";
          ctx.fillText(icon, x + sz / 2, y + sz / 2 + 1);
        } else {
          ctx.fillStyle = col.hex;
          ctx.beginPath();
          ctx.arc(x + sz / 2, y + sz / 2, sz * 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Hover group count badge
    if (this.hoverGroup.length >= 2) {
      const first = this.hoverGroup[0];
      ctx.fillStyle = "rgba(4, 8, 23, 0.9)";
      ctx.strokeStyle = "#00f3ff";
      ctx.lineWidth = 1.5;
      const bx = (first.c + 0.5) * cell;
      const by = Math.max(18, first.r * cell);
      ctx.beginPath();
      ctx.roundRect(bx - 18, by - 12, 36, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 12px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${this.hoverGroup.length}x`, bx, by - 1);
    }

    // Particles & popups
    for (const p of this.particles.pool) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.font = "900 18px monospace";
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
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this._resizeObserver.disconnect();
    this.root.removeEventListener("click", this._onClick);
    this.els["vol-slider"].removeEventListener("input", this._onVolInput);
    window.removeEventListener("keydown", this._onKeyDown);
    this.els.canvas.removeEventListener("pointermove", this._onCanvasMove);
    this.els.canvas.removeEventListener("pointerdown", this._onCanvasDown);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

export function createNeonCollapseGame(container, options = {}) {
  if (!container) throw new Error("createNeonCollapseGame requires a valid DOM container.");
  const game = new NeonCollapseGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createNeonCollapseGame = createNeonCollapseGame;

const standaloneRoot = document.getElementById("neon-collapse-root");
if (standaloneRoot) {
  createNeonCollapseGame(standaloneRoot);
}
