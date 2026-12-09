/* ==========================================================================
   COLOR REACTOR – MATCH OR DIE
   HTML5 Canvas Engine, Web Audio Synthesizer, Storage & Public API
   ========================================================================== */

const SIZE = 600;
const CENTER = SIZE / 2;
const REACTOR_R = 66;
const CORE_R = 22;
const STORAGE_KEY = "color_reactor_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  READY: "READY",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_UP: "LEVEL_UP",
  GAME_OVER: "GAME_OVER"
};

const COLORS = [
  { name: "Cyan", hex: "#00f3ff", symbol: "◆" },
  { name: "Magenta", hex: "#ff2a85", symbol: "▲" },
  { name: "Yellow", hex: "#fbbf24", symbol: "●" },
  { name: "Green", hex: "#00ff88", symbol: "★" }
];

const LANE_ANGLES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

const MODES = {
  classic: { label: "CLASSIC", lives: 3, speedMult: 1.0, spawnMult: 1.0 },
  survival: { label: "SURVIVAL", lives: 1, speedMult: 1.22, spawnMult: 0.82 },
  challenge: { label: "CHALLENGE", lives: 3, speedMult: 1.08, spawnMult: 0.9 }
};

const SPECIAL_TYPES = [
  { id: "GOLDEN", label: "GOLDEN ORB", color: "#fde047", symbol: "★", duration: 0 },
  { id: "SLOW", label: "SLOW MO", color: "#38bdf8", symbol: "⏳", duration: 6.5 },
  { id: "SHIELD", label: "SHIELD", color: "#00f3ff", symbol: "🛡", duration: 0 },
  { id: "FREEZE", label: "FREEZE", color: "#e2e8f0", symbol: "❄", duration: 2.6 },
  { id: "DOUBLE", label: "2X SCORE", color: "#00ff88", symbol: "2x", duration: 8.0 },
  { id: "CHAOS", label: "CHAOS", color: "#c084fc", symbol: "⇄", duration: 5.5 }
];

class StorageManager {
  constructor() {
    this.data = this.load();
  }

  _defaults() {
    return {
      bestByMode: { classic: 0, survival: 0, challenge: 0 },
      highestCombo: 0,
      totalGames: 0,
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
      const num = (v, fb) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : fb);
      const vol = Number(p.volume);
      return {
        bestByMode: {
          classic: num(p.bestByMode?.classic, 0),
          survival: num(p.bestByMode?.survival, 0),
          challenge: num(p.bestByMode?.challenge, 0)
        },
        highestCombo: num(p.highestCombo, 0),
        totalGames: num(p.totalGames, 0),
        soundEnabled: typeof p.soundEnabled === "boolean" ? p.soundEnabled : true,
        volume: Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.75,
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
      // Ignore
    }
  }

  recordResult({ mode, score, maxCombo }) {
    this.data.totalGames += 1;
    if (maxCombo > this.data.highestCombo) this.data.highestCombo = maxCombo;
    if (this.data.bestByMode[mode] !== undefined && score > this.data.bestByMode[mode]) {
      this.data.bestByMode[mode] = score;
    }
    this.save();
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

  tone({ freq = 440, endFreq = null, duration = 0.1, type = "sine", gain = 0.12, delay = 0 }) {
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

  click() { this.tone({ freq: 600, endFreq: 840, duration: 0.05, type: "triangle", gain: 0.08 }); }
  rotate() { this.tone({ freq: 340, endFreq: 480, duration: 0.045, type: "sine", gain: 0.06 }); }
  match() { this.tone({ freq: 560, endFreq: 920, duration: 0.09, type: "sine", gain: 0.12 }); }
  combo() {
    this.tone({ freq: 660, endFreq: 990, duration: 0.09, type: "triangle", gain: 0.11 });
    this.tone({ freq: 990, endFreq: 1320, duration: 0.12, gain: 0.1, delay: 0.06 });
  }
  special() {
    this.tone({ freq: 520, endFreq: 1040, duration: 0.12, type: "sawtooth", gain: 0.09 });
    this.tone({ freq: 780, endFreq: 1560, duration: 0.14, gain: 0.1, delay: 0.07 });
  }
  mismatch() { this.tone({ freq: 200, endFreq: 75, duration: 0.22, type: "sawtooth", gain: 0.15 }); }
  wave() {
    [523.25, 659.25, 783.99].forEach((f, i) => this.tone({ freq: f, duration: 0.11, type: "triangle", gain: 0.1, delay: i * 0.06 }));
  }
  gameover() {
    this.tone({ freq: 240, endFreq: 85, duration: 0.28, type: "sawtooth", gain: 0.15 });
    this.tone({ freq: 160, endFreq: 55, duration: 0.34, type: "square", gain: 0.11, delay: 0.16 });
  }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

class ParticleSystem {
  constructor(size = 180) {
    this.pool = Array.from({ length: size }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 2, color: "#00f3ff"
    }));
    this.popups = [];
    this.waves = [];
  }

  reset() {
    for (const p of this.pool) p.active = false;
    this.popups.length = 0;
    this.waves.length = 0;
  }

  burst(x, y, color = "#00f3ff", count = 14, speed = 150) {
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
      p.maxLife = 0.3 + Math.random() * 0.32;
      p.life = p.maxLife;
      p.size = 2 + Math.random() * 2.5;
      p.color = color;
      if (++n >= count) break;
    }
  }

  ring(color = "#00f3ff") {
    this.waves.push({ r: REACTOR_R, color, life: 0.4, maxLife: 0.4 });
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
    for (let i = this.waves.length - 1; i >= 0; i--) {
      this.waves[i].life -= dt;
      this.waves[i].r += 160 * dt;
      if (this.waves[i].life <= 0) this.waves.splice(i, 1);
    }
  }
}

export class ColorReactorGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.volume);
    this.particles = new ParticleSystem(180);

    this.mode = this.storage.data.lastMode || "classic";
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.multiplier = 1;
    this.lives = 3;
    this.wave = 1;
    this.elapsed = 0;

    this.reactor = {
      targetStep: 0,
      angle: 0,
      pulse: 0,
      damageFlash: 0,
      lastRotateTime: -10
    };

    this.powerUps = { SHIELD: false, SLOW: 0, FREEZE: 0, DOUBLE: 0, CHAOS: 0 };
    this.balls = [];
    this.spawnTimer = 1.0;
    this.waveTimer = 0;
    this.challengeQueue = [];
    this.pointerStart = null;

    this.rafId = null;
    this.lastTime = 0;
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
      <div class="color-reactor-app">
        <header class="color-reactor-header">
          <div class="color-reactor-brand-group">
            <button type="button" class="color-reactor-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="color-reactor-logo-wrap">
              <h1 class="color-reactor-logo">COLOR <span class="color-reactor-logo-accent">REACTOR</span></h1>
              <p class="color-reactor-subtitle">MATCH OR DIE</p>
            </div>
          </div>
          <div class="color-reactor-header-actions">
            <button type="button" class="color-reactor-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Mute (M)">
              <span aria-hidden="true">&#128266;</span>
              <span class="color-reactor-btn-label" data-el="sound-label">SOUND: ON</span>
            </button>
            <button type="button" class="color-reactor-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (P)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="color-reactor-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="color-reactor-icon-btn" data-action="restart" aria-label="Restart Game" title="Restart" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="color-reactor-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="color-reactor-hud" aria-label="Game HUD">
          <div class="color-reactor-stat"><span class="color-reactor-stat-label">Score</span><span class="color-reactor-stat-val" data-el="hud-score">0</span></div>
          <div class="color-reactor-stat"><span class="color-reactor-stat-label">Best</span><span class="color-reactor-stat-val color-reactor-stat-val--purple" data-el="hud-best">0</span></div>
          <div class="color-reactor-stat"><span class="color-reactor-stat-label">Combo</span><span class="color-reactor-stat-val color-reactor-stat-val--green" data-el="hud-combo">0</span></div>
          <div class="color-reactor-stat"><span class="color-reactor-stat-label">Multi</span><span class="color-reactor-stat-val color-reactor-stat-val--yellow" data-el="hud-multi">1x</span></div>
          <div class="color-reactor-stat"><span class="color-reactor-stat-label">Wave</span><span class="color-reactor-stat-val" data-el="hud-wave">1</span></div>
          <div class="color-reactor-stat"><span class="color-reactor-stat-label">Lives</span><span class="color-reactor-stat-val color-reactor-stat-val--magenta" data-el="hud-lives">3</span></div>
        </section>

        <div class="color-reactor-powerups" data-el="power-bar" aria-live="polite"></div>

        <main class="color-reactor-stage-wrap">
          <div class="color-reactor-stage" data-el="stage">
            <canvas class="color-reactor-canvas" data-el="canvas" aria-label="Color Reactor Arena"></canvas>
            <div class="color-reactor-banner color-reactor-hidden" data-el="banner">WAVE 1</div>

            <!-- MAIN MENU -->
            <section class="color-reactor-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="color-reactor-modal">
                <p class="color-reactor-tag">ROTATE. ABSORB. SURVIVE.</p>
                <h2 class="color-reactor-title">COLOR REACTOR</h2>
                <p class="color-reactor-desc">Rotate the 4-color reactor so incoming energy orbs hit their matching quadrant &amp; symbol.</p>
                <div class="color-reactor-modes">
                  <button type="button" class="color-reactor-mode-btn is-active" data-mode="classic">
                    <span class="color-reactor-mode-name">CLASSIC</span>
                    <span class="color-reactor-mode-best" data-best="classic">Best: 0</span>
                  </button>
                  <button type="button" class="color-reactor-mode-btn" data-mode="survival">
                    <span class="color-reactor-mode-name">SURVIVAL</span>
                    <span class="color-reactor-mode-best" data-best="survival">Best: 0</span>
                  </button>
                  <button type="button" class="color-reactor-mode-btn" data-mode="challenge">
                    <span class="color-reactor-mode-name">CHALLENGE</span>
                    <span class="color-reactor-mode-best" data-best="challenge">Best: 0</span>
                  </button>
                </div>
                <div class="color-reactor-btn-stack">
                  <button type="button" class="color-reactor-btn color-reactor-btn--primary" data-action="start">PLAY</button>
                  <div class="color-reactor-btn-row">
                    <button type="button" class="color-reactor-btn color-reactor-btn--secondary" data-action="howto">HOW TO PLAY</button>
                    <button type="button" class="color-reactor-btn color-reactor-btn--secondary" data-action="sound">
                      <span data-el="menu-sound-label">SOUND: ON</span>
                    </button>
                  </div>
                </div>
                <div class="color-reactor-volume-row">
                  <label for="cr-vol">Volume</label>
                  <input id="cr-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
              </div>
            </section>

            <!-- HOW TO PLAY -->
            <section class="color-reactor-overlay" data-el="overlay-howto" hidden aria-label="How to Play">
              <div class="color-reactor-modal">
                <p class="color-reactor-tag">REACTOR MANUAL</p>
                <h2 class="color-reactor-title">HOW TO PLAY</h2>
                <div class="color-reactor-howto">
                  <div><strong>Desktop:</strong> Press <strong>A / &larr;</strong> to rotate left, <strong>D / &rarr;</strong> to rotate right, <strong>Space</strong> to flip 180&deg;. <strong>P</strong> Pause, <strong>M</strong> Mute.</div>
                  <div><strong>Mobile:</strong> Tap left/right side of arena, swipe left/right, or use the rotation buttons below.</div>
                  <div><strong>Special Orbs:</strong> Golden (+50), Slow Mo, Shield (blocks 1 mistake), Freeze, 2X Score, and Chaos (reverses rotation briefly).</div>
                  <div><strong>Combos:</strong> Match consecutive orbs for streak bonuses (+25/+50/+100) and up to 5x Multiplier!</div>
                </div>
                <button type="button" class="color-reactor-btn color-reactor-btn--primary" data-action="close-howto">BACK TO MENU</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="color-reactor-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="color-reactor-modal">
                <p class="color-reactor-tag">CORE SUSPENDED</p>
                <h2 class="color-reactor-title">PAUSED</h2>
                <div class="color-reactor-btn-stack">
                  <button type="button" class="color-reactor-btn color-reactor-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="color-reactor-btn color-reactor-btn--secondary" data-action="restart">RESTART</button>
                  <button type="button" class="color-reactor-btn color-reactor-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- GAME OVER -->
            <section class="color-reactor-overlay" data-el="overlay-gameover" hidden aria-label="Game Over">
              <div class="color-reactor-modal">
                <p class="color-reactor-tag color-reactor-tag--danger">REACTOR OVERLOAD</p>
                <h2 class="color-reactor-title">GAME OVER</h2>
                <div class="color-reactor-go-grid">
                  <div class="color-reactor-go-box"><span class="color-reactor-go-label">Final Score</span><span class="color-reactor-go-val" data-el="go-score">0</span></div>
                  <div class="color-reactor-go-box"><span class="color-reactor-go-label">Best Score</span><span class="color-reactor-go-val" data-el="go-best">0</span></div>
                  <div class="color-reactor-go-box"><span class="color-reactor-go-label">Highest Combo</span><span class="color-reactor-go-val" data-el="go-combo">0</span></div>
                  <div class="color-reactor-go-box"><span class="color-reactor-go-label">Survival Time</span><span class="color-reactor-go-val" data-el="go-time">0.0s</span></div>
                </div>
                <div class="color-reactor-btn-stack">
                  <button type="button" class="color-reactor-btn color-reactor-btn--primary" data-action="restart">RESTART</button>
                  <button type="button" class="color-reactor-btn color-reactor-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="color-reactor-controls-bar" data-el="rot-bar">
            <button type="button" class="color-reactor-rot-btn" data-rot="-1" aria-label="Rotate Left">&#8634; LEFT</button>
            <button type="button" class="color-reactor-rot-btn" data-rot="2" aria-label="Flip 180">180&deg; FLIP</button>
            <button type="button" class="color-reactor-rot-btn" data-rot="1" aria-label="Rotate Right">RIGHT &#8635;</button>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".color-reactor-app");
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

      const rotBtn = e.target.closest("[data-rot]");
      if (rotBtn && this.state === GAME_STATES.PLAYING) {
        this._rotateBy(Number(rotBtn.getAttribute("data-rot")));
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
      if (this.state !== GAME_STATES.PLAYING && this.state !== GAME_STATES.PAUSED) return;

      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        e.preventDefault();
        if (this.state === GAME_STATES.PLAYING) this._rotateBy(-1);
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        if (this.state === GAME_STATES.PLAYING) this._rotateBy(1);
      } else if (e.code === "Space") {
        e.preventDefault();
        if (this.state === GAME_STATES.PLAYING) this._rotateBy(2);
      } else if (e.code === "KeyP") {
        e.preventDefault();
        this.togglePause();
      }
    };

    this._onPointerDown = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      this.pointerStart = { x: e.clientX, y: e.clientY, time: performance.now() };
    };

    this._onPointerUp = (e) => {
      if (!this.pointerStart || this.state !== GAME_STATES.PLAYING) {
        this.pointerStart = null;
        return;
      }
      const dx = e.clientX - this.pointerStart.x;
      this.pointerStart = null;

      if (Math.abs(dx) >= 28) {
        this._rotateBy(dx > 0 ? 1 : -1);
      } else {
        const rect = this.els.stage.getBoundingClientRect();
        const relX = e.clientX - rect.left;
        this._rotateBy(relX < rect.width / 2 ? -1 : 1);
      }
    };

    this._onVisibility = () => {
      if (document.hidden && this.state === GAME_STATES.PLAYING) this.pause();
    };

    this.root.addEventListener("click", this._onClick);
    this.els["vol-slider"].value = String(Math.round(this.audio.volume * 100));
    this.els["vol-slider"].addEventListener("input", this._onVolInput);
    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    this.els.stage.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointerup", this._onPointerUp);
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

  _rotateBy(steps) {
    const dir = this.powerUps.CHAOS > 0 && Math.abs(steps) === 1 ? -steps : steps;
    this.reactor.targetStep += dir;
    this.reactor.lastRotateTime = this.elapsed;
    this.audio.rotate();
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
      this.els["go-combo"].textContent = String(this.maxCombo);
      this.els["go-time"].textContent = `${this.elapsed.toFixed(1)}s`;
    }
    this._syncHUD();
  }

  _resetRound() {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.multiplier = 1;
    this.lives = MODES[this.mode].lives;
    this.wave = 1;
    this.elapsed = 0;
    this.waveTimer = 0;
    this.spawnTimer = 0.9;
    this.challengeQueue.length = 0;

    this.reactor.targetStep = 0;
    this.reactor.angle = 0;
    this.reactor.pulse = 0;
    this.reactor.damageFlash = 0;
    this.reactor.lastRotateTime = -10;

    this.powerUps = { SHIELD: false, SLOW: 0, FREEZE: 0, DOUBLE: 0, CHAOS: 0 };
    this.balls.length = 0;
    this.particles.reset();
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

  _showBanner(text) {
    const b = this.els.banner;
    b.textContent = text;
    b.classList.remove("color-reactor-hidden");
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => b.classList.add("color-reactor-hidden"), 1700);
  }

  _startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (this.state === GAME_STATES.PLAYING) {
        this._update(dt);
      }
      this._render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  _update(dt) {
    this.elapsed += dt;
    this.particles.update(dt);

    // Smooth spring rotation
    const targetAngle = this.reactor.targetStep * (Math.PI / 2);
    this.reactor.angle += (targetAngle - this.reactor.angle) * Math.min(1, dt * 18);
    if (this.reactor.pulse > 0) this.reactor.pulse = Math.max(0, this.reactor.pulse - dt * 4);
    if (this.reactor.damageFlash > 0) this.reactor.damageFlash = Math.max(0, this.reactor.damageFlash - dt * 3);

    for (const k of ["SLOW", "FREEZE", "DOUBLE", "CHAOS"]) {
      if (this.powerUps[k] > 0) this.powerUps[k] = Math.max(0, this.powerUps[k] - dt);
    }

    // Wave progression every 15s
    this.waveTimer += dt;
    if (this.waveTimer >= 15) {
      this.waveTimer = 0;
      this.wave += 1;
      this.audio.wave();
      this._addPoints(100, CENTER, CENTER - 95, "#00f3ff", "WAVE +");
      this._showBanner(this.wave % 2 === 0 ? `CHALLENGE WAVE ${this.wave}` : `WAVE ${this.wave}`);
    }

    // Spawn energy balls
    if (this.powerUps.FREEZE <= 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnWavePattern();
        const cfg = MODES[this.mode];
        const baseInterval = Math.max(0.55, (1.55 - this.wave * 0.08) * cfg.spawnMult);
        this.spawnTimer = baseInterval;
      }
    }

    // Move & collide balls
    const speedFactor = this.powerUps.FREEZE > 0 ? 0 : this.powerUps.SLOW > 0 ? 0.5 : 1;
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.dist -= b.speed * speedFactor * dt;
      b.x = CENTER + Math.cos(b.laneAngle) * b.dist;
      b.y = CENTER + Math.sin(b.laneAngle) * b.dist;
      b.trail.unshift({ x: b.x, y: b.y });
      if (b.trail.length > 8) b.trail.pop();

      if (b.dist <= REACTOR_R + b.r) {
        this.balls.splice(i, 1);
        this._resolveImpact(b);
      }
    }

    this._syncHUD();
  }

  _spawnWavePattern() {
    const cfg = MODES[this.mode];
    const speed = Math.min(265, (125 + this.wave * 11) * cfg.speedMult);

    if (this.mode === "challenge" && this.challengeQueue.length > 0) {
      const next = this.challengeQueue.shift();
      this._spawnBall(next.lane, next.colorIdx, speed, null);
      return;
    }

    // Special orb 12% chance
    if (Math.random() < 0.12) {
      const sp = SPECIAL_TYPES[Math.floor(Math.random() * SPECIAL_TYPES.length)];
      const lane = Math.floor(Math.random() * 4);
      this._spawnBall(lane, 0, speed * 0.95, sp);
      return;
    }

    // Simultaneous double ball on higher waves
    if (this.wave >= 3 && Math.random() < 0.25) {
      const laneA = Math.floor(Math.random() * 4);
      const laneB = (laneA + 2) % 4;
      const colA = Math.floor(Math.random() * 4);
      const colB = (colA + 2) % 4;
      this._spawnBall(laneA, colA, speed * 0.9, null);
      this._spawnBall(laneB, colB, speed * 0.9, null);
      return;
    }

    const lane = Math.floor(Math.random() * 4);
    const colorIdx = Math.floor(Math.random() * 4);
    this._spawnBall(lane, colorIdx, speed, null);
  }

  _spawnBall(lane, colorIdx, speed, special) {
    const laneAngle = LANE_ANGLES[lane];
    const dist = 315;
    this.balls.push({
      lane,
      laneAngle,
      colorIdx,
      special,
      speed,
      dist,
      r: special ? 14 : 12,
      x: CENTER + Math.cos(laneAngle) * dist,
      y: CENTER + Math.sin(laneAngle) * dist,
      trail: []
    });
  }

  _resolveImpact(ball) {
    if (ball.special) {
      this._collectSpecial(ball);
      return;
    }

    // Check matching quadrant using targetStep (forgiving window)
    const stepNorm = ((this.reactor.targetStep % 4) + 4) % 4;
    const facingColor = ((ball.lane - stepNorm) % 4 + 4) % 4;

    if (facingColor === ball.colorIdx) {
      const col = COLORS[ball.colorIdx].hex;
      this.reactor.pulse = 1;
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.multiplier = this.combo >= 15 ? 5 : this.combo >= 10 ? 4 : this.combo >= 6 ? 3 : this.combo >= 3 ? 2 : 1;

      const isPerfect = this.elapsed - this.reactor.lastRotateTime < 0.35;
      let pts = 10 + (isPerfect ? 15 : 0);
      if (this.combo === 3) pts += 25;
      else if (this.combo === 5) pts += 50;
      else if (this.combo === 10) pts += 100;

      if (this.combo === 3 || this.combo === 6 || this.combo === 10) this.audio.combo();
      else this.audio.match();

      this.particles.burst(ball.x, ball.y, col, 16, 160);
      this.particles.ring(col);
      this._addPoints(pts, ball.x, ball.y, col);
    } else {
      this._handleMismatch(ball);
    }
  }

  _collectSpecial(ball) {
    const sp = ball.special;
    this.audio.special();
    this.particles.burst(ball.x, ball.y, sp.color, 20, 180);
    this.particles.ring(sp.color);
    this._addPoints(50, ball.x, ball.y, sp.color, `${sp.label} +`);

    if (sp.id === "SHIELD") this.powerUps.SHIELD = true;
    else if (sp.duration > 0) this.powerUps[sp.id] = sp.duration;
  }

  _handleMismatch(ball) {
    if (this.powerUps.SHIELD) {
      this.powerUps.SHIELD = false;
      this.audio.special();
      this.particles.burst(ball.x, ball.y, "#00f3ff", 18, 170);
      this.particles.popup(CENTER, CENTER - 80, "SHIELD SAVED!", "#00f3ff");
      return;
    }

    this.lives -= 1;
    this.combo = 0;
    this.multiplier = 1;
    this.reactor.damageFlash = 1;
    this.els.stage.classList.remove("is-shaking");
    void this.els.stage.offsetWidth;
    this.els.stage.classList.add("is-shaking");

    this.particles.burst(ball.x, ball.y, "#ff3355", 22, 180);

    if (this.lives <= 0) {
      this.audio.gameover();
      this.storage.recordResult({ mode: this.mode, score: this.score, maxCombo: this.maxCombo });
      this._syncModeUI();
      this._setState(GAME_STATES.GAME_OVER);
      this.options.onGameOver?.({
        mode: this.mode,
        score: this.score,
        best: this.storage.data.bestByMode[this.mode] ?? 0,
        maxCombo: this.maxCombo,
        elapsed: this.elapsed
      });
    } else {
      this.audio.mismatch();
      this.particles.popup(CENTER, CENTER - 80, "MISMATCH!", "#ff3355");
    }
  }

  _addPoints(raw, x, y, color = "#fbbf24", prefix = "+") {
    const dbl = this.powerUps.DOUBLE > 0 ? 2 : 1;
    const pts = Math.round(raw * this.multiplier * dbl);
    this.score += pts;
    this.options.onScoreChange?.(this.score);
    if (x !== null) this.particles.popup(x, y, `${prefix}${pts}`, color);
  }

  _syncHUD() {
    const best = Math.max(this.score, this.storage.data.bestByMode[this.mode] ?? 0);
    this.els["hud-score"].textContent = String(this.score);
    this.els["hud-best"].textContent = String(best);
    this.els["hud-combo"].textContent = String(this.combo);
    this.els["hud-multi"].textContent = `${this.multiplier}x`;
    this.els["hud-wave"].textContent = String(this.wave);
    this.els["hud-lives"].textContent = String(Math.max(0, this.lives));

    const bar = this.els["power-bar"];
    bar.innerHTML = "";
    if (this.powerUps.SHIELD) {
      const s = document.createElement("span");
      s.className = "color-reactor-power-pill";
      s.style.color = "#00f3ff";
      s.textContent = "SHIELD: ACTIVE";
      bar.appendChild(s);
    }
    for (const sp of SPECIAL_TYPES) {
      if (sp.duration <= 0) continue;
      const rem = this.powerUps[sp.id];
      if (rem > 0) {
        const s = document.createElement("span");
        s.className = "color-reactor-power-pill";
        s.style.color = sp.color;
        s.textContent = `${sp.label}: ${rem.toFixed(1)}s`;
        bar.appendChild(s);
      }
    }
  }

  _render() {
    const ctx = this.ctx;
    const sx = (this._scaleX || 1) * (this._dpr || 1);
    const sy = (this._scaleY || 1) * (this._dpr || 1);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    // Background
    ctx.fillStyle = "#040817";
    ctx.fillRect(0, 0, SIZE, SIZE);

    if (this.reactor.damageFlash > 0) {
      ctx.fillStyle = `rgba(255, 42, 133, ${this.reactor.damageFlash * 0.22})`;
      ctx.fillRect(0, 0, SIZE, SIZE);
    }

    // Guide lanes
    ctx.strokeStyle = "rgba(0, 243, 255, 0.08)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CENTER, 0);
    ctx.lineTo(CENTER, SIZE);
    ctx.moveTo(0, CENTER);
    ctx.lineTo(SIZE, CENTER);
    ctx.stroke();

    // Expanding rings
    for (const w of this.particles.waves) {
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = Math.max(0, w.life / w.maxLife);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(CENTER, CENTER, w.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Central 4-quadrant reactor
    const rScale = 1 + this.reactor.pulse * 0.08;
    ctx.save();
    ctx.translate(CENTER, CENTER);
    ctx.rotate(this.reactor.angle);
    ctx.scale(rScale, rScale);

    for (let k = 0; k < 4; k++) {
      const startAngle = LANE_ANGLES[k] - Math.PI / 4;
      const endAngle = LANE_ANGLES[k] + Math.PI / 4;
      ctx.fillStyle = COLORS[k].hex;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, REACTOR_R, startAngle, endAngle);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#040817";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Accessible symbol inside quadrant
      const sxPos = Math.cos(LANE_ANGLES[k]) * (REACTOR_R * 0.65);
      const syPos = Math.sin(LANE_ANGLES[k]) * (REACTOR_R * 0.65);
      ctx.fillStyle = "#040817";
      ctx.font = "900 16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(COLORS[k].symbol, sxPos, syPos);
    }

    // Core
    ctx.fillStyle = "#040817";
    ctx.beginPath();
    ctx.arc(0, 0, CORE_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.powerUps.SHIELD ? "#00f3ff" : "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // Incoming balls
    for (const b of this.balls) {
      const col = b.special ? b.special.color : COLORS[b.colorIdx].hex;
      const sym = b.special ? b.special.symbol : COLORS[b.colorIdx].symbol;

      for (let t = b.trail.length - 1; t >= 0; t--) {
        ctx.fillStyle = col;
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

      ctx.fillStyle = "#040817";
      ctx.font = "900 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sym, b.x, b.y + 0.5);
    }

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
    clearTimeout(this._bannerTimer);
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this._resizeObserver.disconnect();
    this.root.removeEventListener("click", this._onClick);
    this.els["vol-slider"].removeEventListener("input", this._onVolInput);
    window.removeEventListener("keydown", this._onKeyDown);
    this.els.stage.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointerup", this._onPointerUp);
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

export function createColorReactorGame(container, options = {}) {
  if (!container) throw new Error("createColorReactorGame requires a valid DOM container.");
  const game = new ColorReactorGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createColorReactorGame = createColorReactorGame;

const standaloneRoot = document.getElementById("color-reactor-root");
if (standaloneRoot) {
  createColorReactorGame(standaloneRoot);
}
