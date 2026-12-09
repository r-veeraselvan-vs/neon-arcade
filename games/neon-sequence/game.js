/* ==========================================================================
   NEON SEQUENCE – MEMORY REACTOR
   HTML5 Canvas Sequence Engine, Web Audio Tones, Storage & Public API
   ========================================================================== */

const SIZE = 560;
const CENTER = SIZE / 2;
const STORAGE_KEY = "neon_sequence_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  READY: "READY",
  SHOWING_SEQUENCE: "SHOWING_SEQUENCE",
  WAITING_FOR_INPUT: "WAITING_FOR_INPUT",
  ROUND_COMPLETE: "ROUND_COMPLETE",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER"
};

const PADS = [
  { id: 0, key: "1", name: "Cyan", color: "#00f3ff", dim: "rgba(0, 243, 255, 0.22)", freq: 329.63, startAngle: Math.PI, endAngle: Math.PI * 1.5 },
  { id: 1, key: "2", name: "Magenta", color: "#ff2a85", dim: "rgba(255, 42, 133, 0.22)", freq: 440.0, startAngle: Math.PI * 1.5, endAngle: Math.PI * 2 },
  { id: 2, key: "3", name: "Yellow", color: "#fbbf24", dim: "rgba(251, 191, 36, 0.22)", freq: 554.37, startAngle: Math.PI * 0.5, endAngle: Math.PI },
  { id: 3, key: "4", name: "Green", color: "#00ff88", dim: "rgba(0, 255, 136, 0.22)", freq: 659.25, startAngle: 0, endAngle: Math.PI * 0.5 }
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
      highestRound: 1,
      bestSequence: 0,
      dailyCompleted: {},
      soundEnabled: true,
      volume: 0.75,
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
      const vol = Number(p.volume);
      return {
        bestScore: num(p.bestScore, 0),
        highestRound: num(p.highestRound, 1, 1),
        bestSequence: num(p.bestSequence, 0),
        dailyCompleted: p.dailyCompleted && typeof p.dailyCompleted === "object" ? p.dailyCompleted : {},
        soundEnabled: typeof p.soundEnabled === "boolean" ? p.soundEnabled : true,
        volume: Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.75,
        lastMode: ["classic", "survival", "time", "daily"].includes(p.lastMode) ? p.lastMode : "classic"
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

  tone({ freq = 440, endFreq = null, duration = 0.18, type = "sine", gain = 0.14, delay = 0 }) {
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
    vol.gain.linearRampToValueAtTime(Math.max(0.001, gain * this.volume), now + 0.015);
    vol.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(vol);
    vol.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() { this.tone({ freq: 580, endFreq: 800, duration: 0.05, type: "triangle", gain: 0.08 }); }
  pad(padIdx, dur = 0.22) {
    const p = PADS[padIdx];
    if (p) this.tone({ freq: p.freq, duration: dur, type: "sine", gain: 0.15 });
  }
  roundComplete() {
    [523.25, 659.25, 783.99].forEach((f, i) => this.tone({ freq: f, duration: 0.12, type: "triangle", gain: 0.1, delay: i * 0.07 }));
  }
  error() { this.tone({ freq: 160, endFreq: 75, duration: 0.26, type: "sawtooth", gain: 0.16 }); }
  powerup() { this.tone({ freq: 520, endFreq: 1040, duration: 0.13, type: "triangle", gain: 0.1 }); }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export class NeonSequenceGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.volume);

    this.mode = this.storage.data.lastMode || "classic";
    this.score = 0;
    this.round = 1;
    this.combo = 0;
    this.multiplier = 1;
    this.lives = 1;
    this.timeLeft = null;
    this.totalAttempts = 0;
    this.correctAttempts = 0;

    this.sequence = [];
    this.playerIndex = 0;
    this.isReverseRound = false;
    this.usedReplayThisRound = false;
    this.replaysLeft = 2;
    this.shieldsLeft = 1;
    this.slowLeft = 1;
    this.hintsLeft = 2;
    this.slowActive = false;

    this.litPad = -1;
    this.errorFlash = 0;
    this.playbackToken = 0;
    this.timers = [];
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
      <div class="neon-sequence-app">
        <header class="neon-sequence-header">
          <div class="neon-sequence-brand-group">
            <button type="button" class="neon-sequence-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="neon-sequence-logo-wrap">
              <h1 class="neon-sequence-logo">NEON <span class="neon-sequence-logo-accent">SEQUENCE</span></h1>
              <p class="neon-sequence-subtitle">MEMORY REACTOR</p>
            </div>
          </div>
          <div class="neon-sequence-header-actions">
            <button type="button" class="neon-sequence-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Mute (M)">
              <span aria-hidden="true">&#128266;</span>
              <span class="neon-sequence-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="neon-sequence-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (P)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="neon-sequence-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="neon-sequence-icon-btn" data-action="restart" aria-label="Restart Game" title="Restart" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="neon-sequence-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="neon-sequence-hud" aria-label="Game HUD">
          <div class="neon-sequence-stat"><span class="neon-sequence-stat-label">Score</span><span class="neon-sequence-stat-val" data-el="hud-score">0</span></div>
          <div class="neon-sequence-stat"><span class="neon-sequence-stat-label">Best</span><span class="neon-sequence-stat-val neon-sequence-stat-val--purple" data-el="hud-best">0</span></div>
          <div class="neon-sequence-stat"><span class="neon-sequence-stat-label">Round</span><span class="neon-sequence-stat-val neon-sequence-stat-val--amber" data-el="hud-round">1</span></div>
          <div class="neon-sequence-stat"><span class="neon-sequence-stat-label">Length</span><span class="neon-sequence-stat-val" data-el="hud-len">1</span></div>
          <div class="neon-sequence-stat"><span class="neon-sequence-stat-label">Combo</span><span class="neon-sequence-stat-val neon-sequence-stat-val--green" data-el="hud-combo">1x</span></div>
          <div class="neon-sequence-stat"><span class="neon-sequence-stat-label">Lives</span><span class="neon-sequence-stat-val neon-sequence-stat-val--pink" data-el="hud-lives">1</span></div>
          <div class="neon-sequence-stat"><span class="neon-sequence-stat-label" data-el="hud-acc-label">Accuracy</span><span class="neon-sequence-stat-val" data-el="hud-acc">100%</span></div>
        </section>

        <main class="neon-sequence-stage-wrap">
          <div class="neon-sequence-stage" data-el="stage">
            <canvas class="neon-sequence-canvas" data-el="canvas" aria-label="Neon Sequence Memory Reactor"></canvas>
            <div class="neon-sequence-status-pill" data-el="status-pill">READY</div>

            <!-- MAIN MENU -->
            <section class="neon-sequence-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="neon-sequence-modal">
                <p class="neon-sequence-tag">WATCH. LISTEN. REPEAT.</p>
                <h2 class="neon-sequence-title">NEON SEQUENCE</h2>
                <p class="neon-sequence-desc">Memorize the glowing reactor light &amp; tone sequence and repeat it accurately to climb higher rounds.</p>

                <div class="neon-sequence-modes">
                  <button type="button" class="neon-sequence-mode-btn is-active" data-mode="classic">
                    <span class="neon-sequence-mode-name">CLASSIC</span>
                    <span class="neon-sequence-mode-sub">1 Mistake Ends</span>
                  </button>
                  <button type="button" class="neon-sequence-mode-btn" data-mode="survival">
                    <span class="neon-sequence-mode-name">SURVIVAL</span>
                    <span class="neon-sequence-mode-sub">3 Lives</span>
                  </button>
                  <button type="button" class="neon-sequence-mode-btn" data-mode="time">
                    <span class="neon-sequence-mode-name">TIME ATTACK</span>
                    <span class="neon-sequence-mode-sub">75s Blitz</span>
                  </button>
                  <button type="button" class="neon-sequence-mode-btn" data-mode="daily">
                    <span class="neon-sequence-mode-name">DAILY</span>
                    <span class="neon-sequence-mode-sub" data-el="daily-status">Today's Seed</span>
                  </button>
                </div>

                <div class="neon-sequence-btn-stack">
                  <button type="button" class="neon-sequence-btn neon-sequence-btn--primary" data-action="start">PLAY</button>
                  <div class="neon-sequence-btn-row">
                    <button type="button" class="neon-sequence-btn neon-sequence-btn--secondary" data-action="howto">HOW TO PLAY</button>
                    <button type="button" class="neon-sequence-btn neon-sequence-btn--secondary" data-action="sound"><span data-el="menu-sound-label">SOUND: ON</span></button>
                  </div>
                </div>
                <div class="neon-sequence-volume-row">
                  <label for="ns-vol">Volume</label>
                  <input id="ns-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
              </div>
            </section>

            <!-- HOW TO PLAY -->
            <section class="neon-sequence-overlay" data-el="overlay-howto" hidden aria-label="How to Play">
              <div class="neon-sequence-modal">
                <p class="neon-sequence-tag">MEMORY BRIEFING</p>
                <h2 class="neon-sequence-title">HOW TO PLAY</h2>
                <div class="neon-sequence-howto">
                  <div><strong>Controls:</strong> Click/Tap the 4 colored pads or press keys <strong>1, 2, 3, 4</strong>. Press <strong>Space</strong> to Replay, <strong>P</strong> Pause, <strong>M</strong> Mute.</div>
                  <div><strong>Challenges:</strong> Every 4th round is a <strong>REVERSE</strong> round — repeat the sequence backward!</div>
                  <div><strong>Power-Ups:</strong> Use <strong>Replay</strong>, <strong>Shield</strong> (blocks 1 mistake), <strong>Slow Mode</strong>, and <strong>Hint</strong> (flashes next pad).</div>
                </div>
                <button type="button" class="neon-sequence-btn neon-sequence-btn--primary" data-action="close-howto">BACK TO MENU</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="neon-sequence-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="neon-sequence-modal">
                <p class="neon-sequence-tag">SEQUENCE HALTED</p>
                <h2 class="neon-sequence-title">PAUSED</h2>
                <div class="neon-sequence-btn-stack">
                  <button type="button" class="neon-sequence-btn neon-sequence-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="neon-sequence-btn neon-sequence-btn--secondary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-sequence-btn neon-sequence-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="neon-sequence-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="neon-sequence-modal">
                <p class="neon-sequence-tag neon-sequence-tag--danger">SEQUENCE DESYNC</p>
                <h2 class="neon-sequence-title">GAME OVER</h2>
                <div class="neon-sequence-go-grid">
                  <div class="neon-sequence-go-box"><span class="neon-sequence-go-label">Final Score</span><span class="neon-sequence-go-val" data-el="go-score">0</span></div>
                  <div class="neon-sequence-go-box"><span class="neon-sequence-go-label">Best Score</span><span class="neon-sequence-go-val" data-el="go-best">0</span></div>
                  <div class="neon-sequence-go-box"><span class="neon-sequence-go-label">Round Reached</span><span class="neon-sequence-go-val" data-el="go-round">1</span></div>
                  <div class="neon-sequence-go-box"><span class="neon-sequence-go-label">Accuracy</span><span class="neon-sequence-go-val" data-el="go-acc">100%</span></div>
                </div>
                <div class="neon-sequence-btn-stack">
                  <button type="button" class="neon-sequence-btn neon-sequence-btn--primary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-sequence-btn neon-sequence-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="neon-sequence-action-bar">
            <button type="button" class="neon-sequence-tool-btn" data-power="replay" disabled>REPLAY (<span data-el="p-replay">2</span>) [SPC]</button>
            <button type="button" class="neon-sequence-tool-btn" data-power="shield" disabled>SHIELD (<span data-el="p-shield">1</span>)</button>
            <button type="button" class="neon-sequence-tool-btn" data-power="slow" disabled>SLOW (<span data-el="p-slow">1</span>)</button>
            <button type="button" class="neon-sequence-tool-btn" data-power="hint" disabled>HINT (<span data-el="p-hint">2</span>)</button>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".neon-sequence-app");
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
        this.storage.data.lastMode = this.mode;
        this.storage.save();
        this._syncModeUI();
        return;
      }

      const powBtn = e.target.closest("[data-power]");
      if (powBtn && this.state === GAME_STATES.WAITING_FOR_INPUT) {
        this._usePowerUp(powBtn.getAttribute("data-power"));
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
      this.storage.data.volume = val;
      this.storage.save();
    };

    this._onKeyDown = (e) => {
      if (e.code === "KeyM" && this.state !== GAME_STATES.LOADING) {
        this.toggleSound();
        return;
      }
      if (this.state === GAME_STATES.PAUSED || this.state === GAME_STATES.WAITING_FOR_INPUT || this.state === GAME_STATES.SHOWING_SEQUENCE) {
        if (e.code === "KeyP") { e.preventDefault(); this.togglePause(); return; }
      }
      if (this.state !== GAME_STATES.WAITING_FOR_INPUT) return;

      if (e.key === "1") this._handlePadInput(0);
      else if (e.key === "2") this._handlePadInput(1);
      else if (e.key === "3") this._handlePadInput(2);
      else if (e.key === "4") this._handlePadInput(3);
      else if (e.code === "Space") { e.preventDefault(); this._usePowerUp("replay"); }
    };

    this._onCanvasPointer = (e) => {
      if (this.state !== GAME_STATES.WAITING_FOR_INPUT) return;
      const rect = this.els.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * SIZE;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * SIZE;
      const dx = x - CENTER;
      const dy = y - CENTER;
      const dist = Math.hypot(dx, dy);
      if (dist < 56 || dist > 250) return;

      // Map quadrant: Top-Left=0, Top-Right=1, Bottom-Left=2, Bottom-Right=3
      const padIdx = (dy >= 0 ? 2 : 0) + (dx >= 0 ? 1 : 0);
      this._handlePadInput(padIdx);
    };

    this._onVisibility = () => {
      if (document.hidden && (this.state === GAME_STATES.WAITING_FOR_INPUT || this.state === GAME_STATES.SHOWING_SEQUENCE)) {
        this.pause();
      }
    };

    this.root.addEventListener("click", this._onClick);
    this.els["vol-slider"].value = String(Math.round(this.audio.volume * 100));
    this.els["vol-slider"].addEventListener("input", this._onVolInput);
    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    this.els.canvas.addEventListener("pointerdown", this._onCanvasPointer);
    document.addEventListener("visibilitychange", this._onVisibility);

    this._resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(220, Math.floor(entry.contentRect.width));
        const h = Math.max(220, Math.floor(entry.contentRect.height));
        this.els.canvas.width = Math.floor(w * dpr);
        this.els.canvas.height = Math.floor(h * dpr);
        this._scaleX = w / SIZE;
        this._scaleY = h / SIZE;
        this._dpr = dpr;
      }
    });
    this._resizeObserver.observe(this.els.stage);
  }

  _clearTimers() {
    this.playbackToken += 1;
    while (this.timers.length > 0) {
      clearTimeout(this.timers.pop());
    }
  }

  _schedule(fn, ms) {
    const id = setTimeout(fn, ms);
    this.timers.push(id);
    return id;
  }

  _syncModeUI() {
    this.els.modeBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-mode") === this.mode));
    const daily = getTodaySeed();
    this.els["daily-status"].textContent = this.storage.data.dailyCompleted[daily.key] ? "Completed ✓" : "Today's Seed";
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

    const active = nextState === GAME_STATES.SHOWING_SEQUENCE || nextState === GAME_STATES.WAITING_FOR_INPUT || nextState === GAME_STATES.ROUND_COMPLETE || nextState === GAME_STATES.PAUSED;
    this.els.pauseBtn.disabled = !active;
    this.els.restartBtn.disabled = !active;
    this.els["pause-label"].textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";

    if (nextState === GAME_STATES.GAME_OVER) {
      const acc = this.totalAttempts > 0 ? Math.round((this.correctAttempts / this.totalAttempts) * 100) : 100;
      this.els["go-score"].textContent = String(this.score);
      this.els["go-best"].textContent = String(this.storage.data.bestScore);
      this.els["go-round"].textContent = String(this.round);
      this.els["go-acc"].textContent = `${acc}%`;
    }
    this._syncHUD();
  }

  _resetRun() {
    this._clearTimers();
    this.score = 0;
    this.round = 1;
    this.combo = 0;
    this.multiplier = 1;
    this.lives = this.mode === "survival" ? 3 : 1;
    this.timeLeft = this.mode === "time" ? 75 : null;
    this.totalAttempts = 0;
    this.correctAttempts = 0;
    this.sequence = [];
    this.playerIndex = 0;
    this.isReverseRound = false;
    this.usedReplayThisRound = false;
    this.replaysLeft = 2;
    this.shieldsLeft = 1;
    this.slowLeft = 1;
    this.hintsLeft = 2;
    this.slowActive = false;
    this.litPad = -1;
    this.errorFlash = 0;
    this.rng = this.mode === "daily" ? mulberry32(getTodaySeed().seed) : Math.random;
  }

  start() {
    this.audio.unlock();
    this.audio.click();
    this._resetRun();
    this._setState(GAME_STATES.READY);
    this._startNextRound(true);
  }

  _startNextRound(first = false) {
    if (!first) this.round += 1;
    this.sequence.push(Math.floor(this.rng() * 4));
    this.playerIndex = 0;
    this.usedReplayThisRound = false;
    this.slowActive = false;
    this.isReverseRound = this.round >= 4 && this.round % 4 === 0;
    this._playSequence();
  }

  _playSequence() {
    this._clearTimers();
    const token = this.playbackToken;
    this._setState(GAME_STATES.SHOWING_SEQUENCE);
    this.els["status-pill"].textContent = this.isReverseRound ? "WATCH (REVERSE ROUND!)" : "WATCH SEQUENCE";

    const baseStep = Math.max(240, 480 - this.round * 16) * (this.slowActive ? 1.5 : 1);
    const gap = Math.max(100, 180 - this.round * 6);

    let time = 350;
    this.sequence.forEach((padIdx) => {
      this._schedule(() => {
        if (this.playbackToken !== token || this.state !== GAME_STATES.SHOWING_SEQUENCE) return;
        this.litPad = padIdx;
        this.audio.pad(padIdx, baseStep / 1000);
      }, time);

      this._schedule(() => {
        if (this.playbackToken !== token || this.state !== GAME_STATES.SHOWING_SEQUENCE) return;
        this.litPad = -1;
      }, time + baseStep);

      time += baseStep + gap;
    });

    this._schedule(() => {
      if (this.playbackToken !== token || this.state !== GAME_STATES.SHOWING_SEQUENCE) return;
      this.litPad = -1;
      this._setState(GAME_STATES.WAITING_FOR_INPUT);
      this.els["status-pill"].textContent = this.isReverseRound ? "REPEAT BACKWARD!" : "YOUR TURN";
    }, time + 80);
  }

  _handlePadInput(padIdx) {
    if (this.state !== GAME_STATES.WAITING_FOR_INPUT) return;

    this.litPad = padIdx;
    this.audio.pad(padIdx, 0.16);
    this._schedule(() => {
      if (this.litPad === padIdx) this.litPad = -1;
    }, 170);

    const expectedIdx = this.isReverseRound
      ? this.sequence[this.sequence.length - 1 - this.playerIndex]
      : this.sequence[this.playerIndex];

    this.totalAttempts += 1;
    if (padIdx === expectedIdx) {
      this.correctAttempts += 1;
      this.playerIndex += 1;
      this.score += 10 * this.multiplier;
      this.options.onScoreChange?.(this.score);

      if (this.playerIndex >= this.sequence.length) {
        this._handleRoundComplete();
      } else {
        this._syncHUD();
      }
    } else {
      this._handleMistake();
    }
  }

  _handleRoundComplete() {
    this._setState(GAME_STATES.ROUND_COMPLETE);
    this.audio.roundComplete();
    this.els["status-pill"].textContent = "SEQUENCE COMPLETE!";

    if (!this.usedReplayThisRound) {
      this.combo += 1;
      this.multiplier = Math.min(5, 1 + Math.floor(this.combo / 2));
    }
    let bonus = 50 + (this.usedReplayThisRound ? 0 : 25);
    if (this.round % 5 === 0) bonus += 100;
    if (this.round % 10 === 0) bonus += 250;
    this.score += bonus * this.multiplier;

    if (this.score > this.storage.data.bestScore) this.storage.data.bestScore = this.score;
    if (this.round > this.storage.data.highestRound) this.storage.data.highestRound = this.round;
    if (this.sequence.length > this.storage.data.bestSequence) this.storage.data.bestSequence = this.sequence.length;
    if (this.mode === "daily" && this.round >= 5) {
      this.storage.data.dailyCompleted[getTodaySeed().key] = true;
      this._syncModeUI();
    }
    this.storage.save();

    this.options.onScoreChange?.(this.score);
    this.options.onRoundComplete?.(this.round);
    this._syncHUD();

    const token = this.playbackToken;
    this._schedule(() => {
      if (this.playbackToken !== token || this.state !== GAME_STATES.ROUND_COMPLETE) return;
      this._startNextRound(false);
    }, 850);
  }

  _handleMistake() {
    this.errorFlash = 1;
    this.audio.error();

    if (this.shieldsLeft > 0) {
      this.shieldsLeft -= 1;
      this.els["status-pill"].textContent = "SHIELD ABSORBED MISTAKE!";
      this._syncHUD();
      return;
    }

    this.combo = 0;
    this.multiplier = 1;
    this.lives -= 1;

    if (this.lives <= 0) {
      this._setState(GAME_STATES.GAME_OVER);
      this.options.onGameOver?.({
        score: this.score,
        best: this.storage.data.bestScore,
        round: this.round
      });
    } else {
      this.els["status-pill"].textContent = `MISTAKE! ${this.lives} LIVES LEFT`;
      this.playerIndex = 0;
      const token = this.playbackToken;
      this._schedule(() => {
        if (this.playbackToken !== token) return;
        this._playSequence();
      }, 750);
    }
    this._syncHUD();
  }

  _usePowerUp(kind) {
    if (this.state !== GAME_STATES.WAITING_FOR_INPUT) return;
    if (kind === "replay" && this.replaysLeft > 0) {
      this.replaysLeft -= 1;
      this.usedReplayThisRound = true;
      this.playerIndex = 0;
      this.audio.powerup();
      this._playSequence();
    } else if (kind === "slow" && this.slowLeft > 0 && !this.slowActive) {
      this.slowLeft -= 1;
      this.slowActive = true;
      this.playerIndex = 0;
      this.audio.powerup();
      this._playSequence();
    } else if (kind === "hint" && this.hintsLeft > 0) {
      this.hintsLeft -= 1;
      this.audio.powerup();
      const nextPad = this.isReverseRound
        ? this.sequence[this.sequence.length - 1 - this.playerIndex]
        : this.sequence[this.playerIndex];
      this.litPad = nextPad;
      this.audio.pad(nextPad, 0.25);
      this._schedule(() => {
        if (this.litPad === nextPad) this.litPad = -1;
      }, 360);
      this._syncHUD();
    }
  }

  pause() {
    if (this.state !== GAME_STATES.SHOWING_SEQUENCE && this.state !== GAME_STATES.WAITING_FOR_INPUT) return;
    this._prePauseState = this.state;
    this._clearTimers();
    this.audio.click();
    this._setState(GAME_STATES.PAUSED);
  }

  resume() {
    if (this.state !== GAME_STATES.PAUSED) return;
    this.audio.click();
    this.lastTime = performance.now();
    if (this._prePauseState === GAME_STATES.SHOWING_SEQUENCE) {
      this._playSequence();
    } else {
      this._setState(GAME_STATES.WAITING_FOR_INPUT);
    }
  }

  togglePause() {
    if (this.state === GAME_STATES.PAUSED) this.resume();
    else this.pause();
  }

  restart() {
    this.start();
  }

  goToMenu() {
    this._clearTimers();
    this.audio.click();
    this._setState(GAME_STATES.MAIN_MENU);
  }

  _syncHUD() {
    this.els["hud-score"].textContent = String(this.score);
    this.els["hud-best"].textContent = String(Math.max(this.score, this.storage.data.bestScore));
    this.els["hud-round"].textContent = String(this.round);
    this.els["hud-len"].textContent = String(Math.max(1, this.sequence.length));
    this.els["hud-combo"].textContent = `${this.multiplier}x`;
    this.els["hud-lives"].textContent = String(Math.max(0, this.lives));

    if (this.timeLeft !== null) {
      this.els["hud-acc-label"].textContent = "Time";
      this.els["hud-acc"].textContent = `${Math.max(0, Math.ceil(this.timeLeft))}s`;
    } else {
      const acc = this.totalAttempts > 0 ? Math.round((this.correctAttempts / this.totalAttempts) * 100) : 100;
      this.els["hud-acc-label"].textContent = "Accuracy";
      this.els["hud-acc"].textContent = `${acc}%`;
    }

    this.els["p-replay"].textContent = String(this.replaysLeft);
    this.els["p-shield"].textContent = String(this.shieldsLeft);
    this.els["p-slow"].textContent = String(this.slowLeft);
    this.els["p-hint"].textContent = String(this.hintsLeft);

    const waiting = this.state === GAME_STATES.WAITING_FOR_INPUT;
    this.els.powerBtns.forEach((btn) => {
      const k = btn.getAttribute("data-power");
      if (k === "replay") btn.disabled = !(waiting && this.replaysLeft > 0);
      else if (k === "slow") btn.disabled = !(waiting && this.slowLeft > 0 && !this.slowActive);
      else if (k === "hint") btn.disabled = !(waiting && this.hintsLeft > 0);
      else if (k === "shield") {
        btn.disabled = true;
        btn.classList.toggle("is-active", this.shieldsLeft > 0);
      }
    });
  }

  _startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.errorFlash > 0) this.errorFlash = Math.max(0, this.errorFlash - dt * 3);
      if (this.timeLeft !== null && (this.state === GAME_STATES.WAITING_FOR_INPUT || this.state === GAME_STATES.SHOWING_SEQUENCE)) {
        this.timeLeft -= dt;
        if (this.timeLeft <= 0) {
          this.timeLeft = 0;
          this._clearTimers();
          this.audio.error();
          this._setState(GAME_STATES.GAME_OVER);
        } else {
          this._syncHUD();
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
    ctx.fillRect(0, 0, SIZE, SIZE);

    if (this.errorFlash > 0) {
      ctx.fillStyle = `rgba(255, 42, 133, ${this.errorFlash * 0.25})`;
      ctx.fillRect(0, 0, SIZE, SIZE);
    }

    // 4 Reactor Pads (separated by gap)
    const outerR = 235;
    const innerR = 66;
    const padGap = 0.045;

    for (const pad of PADS) {
      const isLit = this.litPad === pad.id;
      ctx.save();
      ctx.beginPath();
      ctx.arc(CENTER, CENTER, outerR, pad.startAngle + padGap, pad.endAngle - padGap);
      ctx.arc(CENTER, CENTER, innerR, pad.endAngle - padGap, pad.startAngle + padGap, true);
      ctx.closePath();

      ctx.fillStyle = isLit ? pad.color : pad.dim;
      ctx.strokeStyle = pad.color;
      ctx.lineWidth = isLit ? 4 : 2;
      if (isLit) {
        ctx.shadowColor = pad.color;
        ctx.shadowBlur = 24;
      }
      ctx.fill();
      ctx.stroke();

      // Key number label inside pad
      const midA = (pad.startAngle + pad.endAngle) / 2;
      const lx = CENTER + Math.cos(midA) * ((outerR + innerR) / 2);
      const ly = CENTER + Math.sin(midA) * ((outerR + innerR) / 2);
      ctx.shadowBlur = 0;
      ctx.fillStyle = isLit ? "#040817" : pad.color;
      ctx.font = "900 26px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pad.key, lx, ly);
      ctx.restore();
    }

    // Central Core
    ctx.fillStyle = "#070d24";
    ctx.strokeStyle = "#00f3ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f1f5f9";
    ctx.font = "900 18px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${this.playerIndex}/${Math.max(1, this.sequence.length)}`, CENTER, CENTER);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this._clearTimers();
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this._resizeObserver.disconnect();
    this.root.removeEventListener("click", this._onClick);
    this.els["vol-slider"].removeEventListener("input", this._onVolInput);
    window.removeEventListener("keydown", this._onKeyDown);
    this.els.canvas.removeEventListener("pointerdown", this._onCanvasPointer);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

export function createNeonSequenceGame(container, options = {}) {
  if (!container) throw new Error("createNeonSequenceGame requires a valid DOM container.");
  const game = new NeonSequenceGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createNeonSequenceGame = createNeonSequenceGame;

const standaloneRoot = document.getElementById("neon-sequence-root");
if (standaloneRoot) {
  createNeonSequenceGame(standaloneRoot);
}
