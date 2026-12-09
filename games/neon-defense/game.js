/* ==========================================================================
   NEON DEFENSE – TOWER WARS
   Tower Defense Engine, 6 Towers, 5 Abilities, Web Audio & Public API
   ========================================================================== */

import { COLS, ROWS, CELL, TOWER_DEFS, ENEMY_DEFS, BOSS_DEFS, MAPS, buildPathGrid } from "./maps.js";

const W = COLS * CELL; // 840
const H = ROWS * CELL; // 540
const STORAGE_KEY = "neon_defense_save_v1";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  MAP_SELECT: "MAP_SELECT",
  STATS: "STATS",
  SETTINGS: "SETTINGS",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  VICTORY: "VICTORY",
  GAME_OVER: "GAME_OVER"
};

class StorageManager {
  constructor() {
    this.data = this.load();
  }

  _defaults() {
    return {
      bestScore: 0,
      starsByMap: {},
      totalKills: 0,
      totalGames: 0,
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
        starsByMap: p.starsByMap && typeof p.starsByMap === "object" ? p.starsByMap : {},
        totalKills: num(p.totalKills, 0),
        totalGames: num(p.totalGames, 0),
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
    this.lastPlayed = {};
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

  tone({ key = "sfx", minGap = 45, freq = 440, endFreq = null, duration = 0.08, type = "sine", gain = 0.1, delay = 0 }) {
    if (!this.soundEnabled || this.volume <= 0) return;
    const nowMs = performance.now();
    if (this.lastPlayed[key] && nowMs - this.lastPlayed[key] < minGap) return;
    this.lastPlayed[key] = nowMs;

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

  click() { this.tone({ key: "clk", freq: 580, endFreq: 800, duration: 0.045, type: "triangle", gain: 0.07 }); }
  shoot() { this.tone({ key: "sht", minGap: 80, freq: 640, endFreq: 280, duration: 0.06, type: "triangle", gain: 0.05 }); }
  boom() { this.tone({ key: "bom", minGap: 70, freq: 180, endFreq: 50, duration: 0.16, type: "sawtooth", gain: 0.1 }); }
  upgrade() { this.tone({ key: "upg", freq: 520, endFreq: 1040, duration: 0.12, type: "triangle", gain: 0.1 }); }
  wave() { this.tone({ key: "wav", freq: 380, endFreq: 760, duration: 0.16, type: "triangle", gain: 0.1 }); }
  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ key: `v${i}`, minGap: 10, freq: f, duration: 0.14, type: "triangle", gain: 0.1, delay: i * 0.07 }));
  }
  defeat() { this.tone({ key: "def", freq: 240, endFreq: 70, duration: 0.3, type: "sawtooth", gain: 0.14 }); }

  startMusic() {
    if (!this.musicEnabled || this.bgmTimer) return;
    const notes = [130.81, 130.81, 155.56, 174.61, 130.81, 130.81, 196.0, 174.61];
    this.bgmTimer = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running" || this.volume <= 0) return;
      const f = notes[this.bgmStep % notes.length];
      this.bgmStep += 1;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const vol = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now);
      vol.gain.setValueAtTime(0.001, now);
      vol.gain.linearRampToValueAtTime(0.03 * this.volume, now + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);
      osc.connect(vol);
      vol.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }, 260);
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

export class NeonDefenseGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initSound = typeof options.soundEnabled === "boolean" ? options.soundEnabled : this.storage.data.soundEnabled;
    this.audio = new AudioManager(initSound, this.storage.data.musicEnabled, this.storage.data.volume);

    this.mode = "campaign"; // campaign | endless | challenge | daily
    this.selectedMapIdx = 0;
    this.speedMult = 1;
    this.buildType = "pulse";
    this.selectedTower = null;

    this.energy = 160;
    this.coreHp = 20;
    this.maxCoreHp = 20;
    this.score = 0;
    this.wave = 0;
    this.maxWaves = 20;
    this.waveActive = false;
    this.spawnQueue = [];
    this.spawnTimer = 0;

    this.abilityCd = { emp: 0, storm: 0, repair: 0, slow: 0, mega: 0 };
    this.globalSlowTimer = 0;

    this.mapDef = MAPS[0];
    this.pathCells = new Set();
    this.blockedCells = new Set();
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.particles = [];
    this.popups = [];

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
      <div class="neon-defense-app">
        <header class="neon-defense-header">
          <div class="neon-defense-brand-group">
            <button type="button" class="neon-defense-back-btn" data-action="back" aria-label="Back to Arcade">&larr; Arcade</button>
            <div class="neon-defense-logo-wrap">
              <h1 class="neon-defense-logo">NEON <span class="neon-defense-logo-accent">DEFENSE</span></h1>
              <p class="neon-defense-subtitle">TOWER WARS</p>
            </div>
          </div>
          <div class="neon-defense-header-actions">
            <button type="button" class="neon-defense-icon-btn" data-action="speed" title="Toggle 1x/2x Speed" disabled>1x</button>
            <button type="button" class="neon-defense-icon-btn" data-action="sound" aria-label="Toggle Sound" title="Sound">
              <span aria-hidden="true">&#128266;</span>
              <span class="neon-defense-btn-label" data-el="sound-label">SFX: ON</span>
            </button>
            <button type="button" class="neon-defense-icon-btn" data-action="pause" aria-label="Pause Game" title="Pause (Esc)" disabled>
              <span aria-hidden="true">&#9208;</span>
              <span class="neon-defense-btn-label" data-el="pause-label">PAUSE</span>
            </button>
            <button type="button" class="neon-defense-icon-btn" data-action="restart" aria-label="Restart Match" title="Restart" disabled>
              <span aria-hidden="true">&#8635;</span>
              <span class="neon-defense-btn-label">RESTART</span>
            </button>
          </div>
        </header>

        <section class="neon-defense-hud" aria-label="Game HUD">
          <div class="neon-defense-stat"><span class="neon-defense-stat-label">Wave</span><span class="neon-defense-stat-val" data-el="hud-wave">0/20</span></div>
          <div class="neon-defense-stat"><span class="neon-defense-stat-label">Enemies</span><span class="neon-defense-stat-val neon-defense-stat-val--pink" data-el="hud-enemies">0</span></div>
          <div class="neon-defense-stat"><span class="neon-defense-stat-label">Energy</span><span class="neon-defense-stat-val neon-defense-stat-val--amber" data-el="hud-energy">160</span></div>
          <div class="neon-defense-stat"><span class="neon-defense-stat-label">Core HP</span><span class="neon-defense-stat-val neon-defense-stat-val--green" data-el="hud-hp">20/20</span></div>
          <div class="neon-defense-stat"><span class="neon-defense-stat-label">Score</span><span class="neon-defense-stat-val neon-defense-stat-val--purple" data-el="hud-score">0</span></div>
          <div class="neon-defense-stat"><span class="neon-defense-stat-label">Selected</span><span class="neon-defense-stat-val" data-el="hud-build">Pulse</span></div>
        </section>

        <main class="neon-defense-stage-wrap">
          <div class="neon-defense-stage" data-el="stage">
            <canvas class="neon-defense-canvas" data-el="canvas" aria-label="Neon Defense Battlefield"></canvas>

            <div class="neon-defense-inspector" data-el="inspector" hidden>
              <span data-el="ins-info">Pulse Lv.1</span>
              <button type="button" class="neon-defense-btn neon-defense-btn--primary neon-defense-btn--sm" data-action="upgrade-tower">UPGRADE</button>
              <button type="button" class="neon-defense-btn neon-defense-btn--secondary neon-defense-btn--sm" data-action="sell-tower">SELL</button>
              <button type="button" class="neon-defense-btn neon-defense-btn--ghost neon-defense-btn--sm" data-action="close-ins">&times;</button>
            </div>

            <!-- MAIN MENU -->
            <section class="neon-defense-overlay" data-el="overlay-menu" aria-label="Main Menu">
              <div class="neon-defense-modal">
                <p class="neon-defense-tag">BUILD. UPGRADE. DEFEND.</p>
                <h2 class="neon-defense-title">NEON DEFENSE</h2>
                <p class="neon-defense-desc">Deploy 6 neon tower types, unleash tactical abilities, and defend the Energy Core across 10 strategic maps.</p>
                <div class="neon-defense-modes">
                  <button type="button" class="neon-defense-mode-btn is-active" data-mode="campaign"><span class="neon-defense-mode-name">CAMPAIGN</span><span class="neon-defense-mode-sub">20 Waves + Bosses</span></button>
                  <button type="button" class="neon-defense-mode-btn" data-mode="endless"><span class="neon-defense-mode-name">ENDLESS</span><span class="neon-defense-mode-sub">Infinite Waves</span></button>
                  <button type="button" class="neon-defense-mode-btn" data-mode="challenge"><span class="neon-defense-mode-name">CHALLENGE</span><span class="neon-defense-mode-sub">Tight Economy</span></button>
                  <button type="button" class="neon-defense-mode-btn" data-mode="daily"><span class="neon-defense-mode-name">DAILY TACTICAL</span><span class="neon-defense-mode-sub">Today's Sector</span></button>
                </div>
                <div class="neon-defense-btn-stack">
                  <button type="button" class="neon-defense-btn neon-defense-btn--primary" data-action="start">DEPLOY</button>
                  <div class="neon-defense-btn-row">
                    <button type="button" class="neon-defense-btn neon-defense-btn--secondary" data-action="maps">MAPS (10)</button>
                    <button type="button" class="neon-defense-btn neon-defense-btn--secondary" data-action="stats">STATS</button>
                    <button type="button" class="neon-defense-btn neon-defense-btn--secondary" data-action="settings">SETTINGS</button>
                  </div>
                </div>
              </div>
            </section>

            <!-- MAP SELECT -->
            <section class="neon-defense-overlay" data-el="overlay-maps" hidden aria-label="Map Select">
              <div class="neon-defense-modal">
                <p class="neon-defense-tag">TACTICAL SECTORS</p>
                <h2 class="neon-defense-title">SELECT MAP</h2>
                <div class="neon-defense-maps-grid" data-el="maps-grid"></div>
                <button type="button" class="neon-defense-btn neon-defense-btn--secondary" data-action="menu">BACK</button>
              </div>
            </section>

            <!-- STATS -->
            <section class="neon-defense-overlay" data-el="overlay-stats" hidden aria-label="Statistics">
              <div class="neon-defense-modal">
                <p class="neon-defense-tag">COMMAND RECORD</p>
                <h2 class="neon-defense-title">STATISTICS</h2>
                <div class="neon-defense-go-grid">
                  <div class="neon-defense-go-box"><span class="neon-defense-go-label">Best Score</span><span class="neon-defense-go-val" data-el="st-best">0</span></div>
                  <div class="neon-defense-go-box"><span class="neon-defense-go-label">Total Kills</span><span class="neon-defense-go-val" data-el="st-kills">0</span></div>
                  <div class="neon-defense-go-box"><span class="neon-defense-go-label">Matches Played</span><span class="neon-defense-go-val" data-el="st-games">0</span></div>
                  <div class="neon-defense-go-box"><span class="neon-defense-go-label">Maps Cleared</span><span class="neon-defense-go-val" data-el="st-maps">0/10</span></div>
                </div>
                <button type="button" class="neon-defense-btn neon-defense-btn--secondary" data-action="menu">BACK</button>
              </div>
            </section>

            <!-- SETTINGS -->
            <section class="neon-defense-overlay" data-el="overlay-settings" hidden aria-label="Settings">
              <div class="neon-defense-modal">
                <p class="neon-defense-tag">AUDIO CONFIG</p>
                <h2 class="neon-defense-title">SETTINGS</h2>
                <div class="neon-defense-btn-stack" style="margin-bottom:12px">
                  <button type="button" class="neon-defense-btn neon-defense-btn--secondary" data-action="sound"><span data-el="set-sfx">SFX: ON</span></button>
                  <button type="button" class="neon-defense-btn neon-defense-btn--secondary" data-action="music"><span data-el="set-bgm">MUSIC: ON</span></button>
                </div>
                <div class="neon-defense-volume-row">
                  <label for="ndf-vol">Volume</label>
                  <input id="ndf-vol" type="range" min="0" max="100" value="75" data-el="vol-slider">
                </div>
                <button type="button" class="neon-defense-btn neon-defense-btn--primary" data-action="menu">SAVE &amp; BACK</button>
              </div>
            </section>

            <!-- PAUSE -->
            <section class="neon-defense-overlay" data-el="overlay-pause" hidden aria-label="Pause Menu">
              <div class="neon-defense-modal">
                <p class="neon-defense-tag">COMMAND STANDBY</p>
                <h2 class="neon-defense-title">PAUSED</h2>
                <div class="neon-defense-btn-stack">
                  <button type="button" class="neon-defense-btn neon-defense-btn--primary" data-action="resume">RESUME</button>
                  <button type="button" class="neon-defense-btn neon-defense-btn--secondary" data-action="restart">RESTART</button>
                  <button type="button" class="neon-defense-btn neon-defense-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>

            <!-- VICTORY / DEFEAT -->
            <section class="neon-defense-overlay" data-el="overlay-end" hidden aria-label="Match Result">
              <div class="neon-defense-modal">
                <p class="neon-defense-tag" data-el="end-tag">SECTOR SECURED</p>
                <h2 class="neon-defense-title" data-el="end-title">VICTORY!</h2>
                <div class="neon-defense-go-grid">
                  <div class="neon-defense-go-box"><span class="neon-defense-go-label">Final Score</span><span class="neon-defense-go-val" data-el="end-score">0</span></div>
                  <div class="neon-defense-go-box"><span class="neon-defense-go-label">Best Score</span><span class="neon-defense-go-val" data-el="end-best">0</span></div>
                  <div class="neon-defense-go-box"><span class="neon-defense-go-label">Wave Reached</span><span class="neon-defense-go-val" data-el="end-wave">1</span></div>
                  <div class="neon-defense-go-box"><span class="neon-defense-go-label">Rating</span><span class="neon-defense-go-val" data-el="end-stars">★★★</span></div>
                </div>
                <div class="neon-defense-btn-stack">
                  <button type="button" class="neon-defense-btn neon-defense-btn--primary" data-action="restart">PLAY AGAIN</button>
                  <button type="button" class="neon-defense-btn neon-defense-btn--ghost" data-action="menu">MAIN MENU</button>
                </div>
              </div>
            </section>
          </div>

          <div class="neon-defense-dock">
            <div class="neon-defense-bar" data-el="tower-bar">
              <button type="button" class="neon-defense-tool-btn is-active" data-tower="pulse">1:Pulse (50)</button>
              <button type="button" class="neon-defense-tool-btn" data-tower="laser">2:Laser (85)</button>
              <button type="button" class="neon-defense-tool-btn" data-tower="plasma">3:Plasma (110)</button>
              <button type="button" class="neon-defense-tool-btn" data-tower="frost">4:Frost (75)</button>
              <button type="button" class="neon-defense-tool-btn" data-tower="tesla">5:Tesla (125)</button>
              <button type="button" class="neon-defense-tool-btn" data-tower="missile">6:Missile (150)</button>
            </div>
            <div class="neon-defense-bar" data-el="ability-bar">
              <button type="button" class="neon-defense-tool-btn neon-defense-tool-btn--wave" data-action="next-wave" disabled>NEXT WAVE [SPC]</button>
              <button type="button" class="neon-defense-tool-btn" data-ability="emp" disabled>EMP (40)</button>
              <button type="button" class="neon-defense-tool-btn" data-ability="storm" disabled>STORM (60)</button>
              <button type="button" class="neon-defense-tool-btn" data-ability="repair" disabled>REPAIR (50)</button>
              <button type="button" class="neon-defense-tool-btn" data-ability="slow" disabled>SLOW (35)</button>
              <button type="button" class="neon-defense-tool-btn" data-ability="mega" disabled>MEGA (80)</button>
            </div>
          </div>
        </main>
      </div>
    `;

    this.root = this.container.querySelector(".neon-defense-app");
    this.els = {};
    this.root.querySelectorAll("[data-el]").forEach((el) => {
      this.els[el.getAttribute("data-el")] = el;
    });
    this.els.speedBtn = this.root.querySelector('[data-action="speed"]');
    this.els.pauseBtn = this.root.querySelector('[data-action="pause"]');
    this.els.restartBtn = this.root.querySelector('[data-action="restart"]');
    this.els.waveBtn = this.root.querySelector('[data-action="next-wave"]');
    this.els.modeBtns = this.root.querySelectorAll("[data-mode]");
    this.els.towerBtns = this.root.querySelectorAll("[data-tower]");
    this.els.abilityBtns = this.root.querySelectorAll("[data-ability]");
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

      const mapBtn = e.target.closest("[data-map]");
      if (mapBtn) {
        this.audio.click();
        this.selectedMapIdx = Number(mapBtn.getAttribute("data-map"));
        this.start();
        return;
      }

      const tBtn = e.target.closest("[data-tower]");
      if (tBtn) {
        this.audio.click();
        this._selectBuildType(tBtn.getAttribute("data-tower"));
        return;
      }

      const abBtn = e.target.closest("[data-ability]");
      if (abBtn && this.state === GAME_STATES.PLAYING) {
        this._useAbility(abBtn.getAttribute("data-ability"));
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
      else if (act === "next-wave") this._startNextWave();
      else if (act === "speed") {
        this.audio.click();
        this.speedMult = this.speedMult === 1 ? 2 : 1;
        this.els.speedBtn.textContent = `${this.speedMult}x`;
        this.els.speedBtn.classList.toggle("is-active", this.speedMult === 2);
      } else if (act === "upgrade-tower") this._upgradeSelectedTower();
      else if (act === "sell-tower") this._sellSelectedTower();
      else if (act === "close-ins") this._closeInspector();
      else if (act === "maps") {
        this.audio.click();
        this._renderMaps();
        this._setState(GAME_STATES.MAP_SELECT);
      } else if (act === "stats") {
        this.audio.click();
        this._renderStats();
        this._setState(GAME_STATES.STATS);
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
      if (e.code === "Space") { e.preventDefault(); this._startNextWave(); return; }
      const mapKey = { "1": "pulse", "2": "laser", "3": "plasma", "4": "frost", "5": "tesla", "6": "missile" }[e.key];
      if (mapKey) this._selectBuildType(mapKey);
    };

    this._onCanvasPointer = (e) => {
      if (this.state !== GAME_STATES.PLAYING) return;
      const rect = this.els.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      const c = Math.floor(x / CELL);
      const r = Math.floor(y / CELL);
      if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;

      const existing = this.towers.find((t) => t.c === c && t.r === r);
      if (existing) {
        this._openInspector(existing);
        return;
      }
      this._closeInspector();

      if (this.pathCells.has(`${c},${r}`) || this.blockedCells.has(`${c},${r}`)) return;
      const def = TOWER_DEFS[this.buildType];
      if (!def || this.energy < def.cost) return;

      this.energy -= def.cost;
      this.towers.push({
        id: def.id,
        c,
        r,
        x: (c + 0.5) * CELL,
        y: (r + 0.5) * CELL,
        level: 1,
        spent: def.cost,
        cd: 0,
        dmg: def.dmg,
        range: def.range,
        rate: def.rate,
        color: def.color,
        splash: def.splash,
        slow: def.slow,
        chain: def.chain
      });
      this.audio.upgrade();
      this._syncHUD();
    };

    this._onVisibility = () => {
      if (document.hidden && this.state === GAME_STATES.PLAYING) this.pause();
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
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(160, Math.floor(entry.contentRect.height));
        this.els.canvas.width = Math.floor(w * dpr);
        this.els.canvas.height = Math.floor(h * dpr);
        this._scaleX = w / W;
        this._scaleY = h / H;
        this._dpr = dpr;
      }
    });
    this._resizeObserver.observe(this.els.stage);
  }

  _selectBuildType(id) {
    this.buildType = id;
    this.els.towerBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-tower") === id));
    this.els["hud-build"].textContent = TOWER_DEFS[id]?.name || "Pulse";
  }

  _openInspector(tower) {
    this.selectedTower = tower;
    const upgCost = Math.round(TOWER_DEFS[tower.id].cost * 0.75 * tower.level);
    const sellVal = Math.round(tower.spent * 0.7);
    this.els["ins-info"].textContent = `${TOWER_DEFS[tower.id].name} Lv.${tower.level} (Up: ${tower.level >= 3 ? "MAX" : upgCost} | Sell: +${sellVal})`;
    this.els.inspector.hidden = false;
  }

  _closeInspector() {
    this.selectedTower = null;
    this.els.inspector.hidden = true;
  }

  _upgradeSelectedTower() {
    const t = this.selectedTower;
    if (!t || t.level >= 3) return;
    const cost = Math.round(TOWER_DEFS[t.id].cost * 0.75 * t.level);
    if (this.energy < cost) return;
    this.energy -= cost;
    t.spent += cost;
    t.level += 1;
    t.dmg = Math.round(t.dmg * 1.45);
    t.range = Math.round(t.range * 1.12);
    this.audio.upgrade();
    this._openInspector(t);
    this._syncHUD();
  }

  _sellSelectedTower() {
    const t = this.selectedTower;
    if (!t) return;
    this.energy += Math.round(t.spent * 0.7);
    this.towers = this.towers.filter((x) => x !== t);
    this._closeInspector();
    this.audio.click();
    this._syncHUD();
  }

  _useAbility(kind) {
    if (this.abilityCd[kind] > 0) return;
    const costs = { emp: 40, storm: 60, repair: 50, slow: 35, mega: 80 };
    if (this.energy < costs[kind]) return;
    this.energy -= costs[kind];
    this.abilityCd[kind] = 12;

    if (kind === "emp") {
      this.enemies.forEach((e) => (e.stunTimer = 2.5));
      this.audio.boom();
    } else if (kind === "storm") {
      this.enemies.forEach((e) => (e.hp -= 65));
      this.audio.boom();
    } else if (kind === "repair") {
      this.coreHp = Math.min(this.maxCoreHp, this.coreHp + 4);
      this.audio.upgrade();
    } else if (kind === "slow") {
      this.globalSlowTimer = 4.0;
      this.audio.wave();
    } else if (kind === "mega" && this.enemies.length > 0) {
      const target = this.enemies[0];
      target.hp -= 200;
      this.beams.push({ x1: W / 2, y1: 0, x2: target.x, y2: target.y, color: "#fbbf24", life: 0.25 });
      this.audio.boom();
    }
    this._syncHUD();
  }

  _syncSettingsUI() {
    this.els["sound-label"].textContent = this.audio.soundEnabled ? "SFX: ON" : "SFX: OFF";
    this.els["set-sfx"].textContent = this.audio.soundEnabled ? "SFX: ON" : "SFX: OFF";
    this.els["set-bgm"].textContent = this.audio.musicEnabled ? "MUSIC: ON" : "MUSIC: OFF";
  }

  _renderMaps() {
    const grid = this.els["maps-grid"];
    grid.innerHTML = "";
    MAPS.forEach((m, idx) => {
      const stars = this.storage.data.starsByMap[idx] || 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "neon-defense-map-btn";
      btn.setAttribute("data-map", String(idx));
      btn.innerHTML = `<span class="neon-defense-mode-name">${idx + 1}. ${m.name}</span><span class="neon-defense-mode-sub">${stars > 0 ? "★".repeat(stars) : "READY"}</span>`;
      grid.appendChild(btn);
    });
  }

  _renderStats() {
    const cleared = Object.keys(this.storage.data.starsByMap).length;
    this.els["st-best"].textContent = String(this.storage.data.bestScore);
    this.els["st-kills"].textContent = String(this.storage.data.totalKills);
    this.els["st-games"].textContent = String(this.storage.data.totalGames);
    this.els["st-maps"].textContent = `${cleared}/10`;
  }

  _setState(nextState) {
    this.state = nextState;
    this.els["overlay-menu"].hidden = nextState !== GAME_STATES.MAIN_MENU;
    this.els["overlay-maps"].hidden = nextState !== GAME_STATES.MAP_SELECT;
    this.els["overlay-stats"].hidden = nextState !== GAME_STATES.STATS;
    this.els["overlay-settings"].hidden = nextState !== GAME_STATES.SETTINGS;
    this.els["overlay-pause"].hidden = nextState !== GAME_STATES.PAUSED;
    this.els["overlay-end"].hidden = nextState !== GAME_STATES.VICTORY && nextState !== GAME_STATES.GAME_OVER;

    const active = nextState === GAME_STATES.PLAYING || nextState === GAME_STATES.PAUSED;
    this.els.speedBtn.disabled = !active;
    this.els.pauseBtn.disabled = !active;
    this.els.restartBtn.disabled = !active;
    this.els["pause-label"].textContent = nextState === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";
    this._syncHUD();
  }

  start() {
    this.audio.unlock();
    this.audio.click();
    this._resetMatch();
    this.audio.startMusic();
    this._setState(GAME_STATES.PLAYING);
  }

  _resetMatch() {
    this.mapDef = MAPS[this.selectedMapIdx] || MAPS[0];
    const built = buildPathGrid(this.mapDef);
    this.pathCells = built.pathCells;
    this.blockedCells = built.blockedCells;

    this.energy = this.mode === "challenge" ? 120 : 160;
    this.coreHp = 20;
    this.maxCoreHp = 20;
    this.score = 0;
    this.wave = 0;
    this.maxWaves = this.mode === "endless" ? 999 : 20;
    this.waveActive = false;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.abilityCd = { emp: 0, storm: 0, repair: 0, slow: 0, mega: 0 };
    this.globalSlowTimer = 0;

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.particles = [];
    this.popups = [];
    this._closeInspector();
  }

  _startNextWave() {
    if (this.state !== GAME_STATES.PLAYING || this.waveActive) return;
    this.wave += 1;
    this.waveActive = true;
    this.audio.wave();

    const count = 6 + this.wave * 2;
    const types = ["drone", "runner", "tank", "shielded", "flyer", "stealth", "elite"];
    this.spawnQueue = [];
    for (let i = 0; i < count; i++) {
      const maxIdx = Math.min(types.length - 1, Math.floor(this.wave / 2));
      const kind = types[(i + this.wave) % (maxIdx + 1)];
      this.spawnQueue.push({ kind, isBoss: false });
    }
    if (this.wave % 7 === 0 || this.wave === 20) {
      this.spawnQueue.push({ kind: "boss", bossIdx: Math.min(2, Math.floor(this.wave / 7)), isBoss: true });
    }
    this.spawnTimer = 0.2;
    this._syncHUD();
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
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000)) * this.speedMult;
      this.lastTime = now;
      if (this.state === GAME_STATES.PLAYING) this._update(dt);
      this._render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  _update(dt) {
    for (const k of Object.keys(this.abilityCd)) {
      if (this.abilityCd[k] > 0) this.abilityCd[k] = Math.max(0, this.abilityCd[k] - dt);
    }
    if (this.globalSlowTimer > 0) this.globalSlowTimer = Math.max(0, this.globalSlowTimer - dt);

    // Spawn wave enemies
    if (this.waveActive && this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.spawnQueue.shift();
        this._spawnEnemy(next);
        this.spawnTimer = 0.65;
      }
    }

    // Move enemies along waypoints
    const pts = this.mapDef.waypoints;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.energy += e.reward;
        this.score += e.reward * 2;
        this.storage.data.totalKills += 1;
        this.audio.boom();
        this.enemies.splice(i, 1);
        this.options.onScoreChange?.(this.score);
        continue;
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }
      if (e.slowTimer > 0) e.slowTimer -= dt;

      const slowFactor = (e.slowTimer > 0 || this.globalSlowTimer > 0) ? 0.5 : 1;
      const targetPt = pts[e.wpIdx];
      const tx = (targetPt[0] + 0.5) * CELL;
      const ty = (targetPt[1] + 0.5) * CELL;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 4) {
        e.wpIdx += 1;
        if (e.wpIdx >= pts.length) {
          this.coreHp -= e.isBoss ? 5 : 1;
          this.enemies.splice(i, 1);
          if (this.coreHp <= 0) {
            this._finishMatch(false);
            return;
          }
          continue;
        }
      } else {
        e.x += (dx / dist) * e.speed * slowFactor * dt;
        e.y += (dy / dist) * e.speed * slowFactor * dt;
      }
    }

    // Towers attack
    for (const t of this.towers) {
      if (t.cd > 0) t.cd -= dt;
      if (t.cd > 0) continue;

      const target = this.enemies.find((e) => Math.hypot(e.x - t.x, e.y - t.y) <= t.range);
      if (!target) continue;
      t.cd = t.rate;

      if (t.id === "laser") {
        target.hp -= t.dmg;
        this.beams.push({ x1: t.x, y1: t.y, x2: target.x, y2: target.y, color: t.color, life: 0.1 });
      } else if (t.id === "tesla") {
        let chained = 0;
        for (const e of this.enemies) {
          if (chained >= t.chain) break;
          if (Math.hypot(e.x - t.x, e.y - t.y) <= t.range) {
            e.hp -= t.dmg;
            this.beams.push({ x1: t.x, y1: t.y, x2: e.x, y2: e.y, color: t.color, life: 0.14 });
            chained += 1;
          }
        }
        this.audio.shoot();
      } else {
        this.audio.shoot();
        this.projectiles.push({
          x: t.x,
          y: t.y,
          target,
          speed: 360,
          dmg: t.dmg,
          splash: t.splash,
          slow: t.slow,
          color: t.color
        });
      }
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (!pr.target || pr.target.hp <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      const dx = pr.target.x - pr.x;
      const dy = pr.target.y - pr.y;
      const d = Math.hypot(dx, dy);
      if (d < 12) {
        if (pr.splash > 0) {
          this.enemies.forEach((e) => {
            if (Math.hypot(e.x - pr.target.x, e.y - pr.target.y) <= pr.splash) {
              e.hp -= pr.dmg;
              if (pr.slow > 0) e.slowTimer = 2.5;
            }
          });
        } else {
          pr.target.hp -= pr.dmg;
          if (pr.slow > 0) pr.target.slowTimer = 2.5;
        }
        this.projectiles.splice(i, 1);
      } else {
        pr.x += (dx / d) * pr.speed * dt;
        pr.y += (dy / d) * pr.speed * dt;
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    // Check wave complete
    if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveActive = false;
      this.energy += 30 + this.wave * 5;
      this.score += 100;
      this.options.onWaveComplete?.(this.wave);
      if (this.mode !== "endless" && this.wave >= this.maxWaves) {
        this._finishMatch(true);
        return;
      }
    }

    this._syncHUD();
  }

  _spawnEnemy(spec) {
    const start = this.mapDef.waypoints[0];
    const scale = 1 + (this.wave - 1) * 0.14;
    if (spec.isBoss) {
      const def = BOSS_DEFS[spec.bossIdx || 0];
      this.enemies.push({
        x: (start[0] + 0.5) * CELL,
        y: (start[1] + 0.5) * CELL,
        wpIdx: 1,
        hp: Math.round(def.hp * scale),
        maxHp: Math.round(def.hp * scale),
        speed: def.speed,
        reward: def.reward,
        color: def.color,
        r: def.r,
        isBoss: true,
        stunTimer: 0,
        slowTimer: 0
      });
    } else {
      const def = ENEMY_DEFS[spec.kind] || ENEMY_DEFS.drone;
      this.enemies.push({
        x: (start[0] + 0.5) * CELL,
        y: (start[1] + 0.5) * CELL,
        wpIdx: 1,
        hp: Math.round(def.hp * scale),
        maxHp: Math.round(def.hp * scale),
        speed: def.speed,
        reward: def.reward,
        color: def.color,
        r: def.r,
        isBoss: false,
        stunTimer: 0,
        slowTimer: 0
      });
    }
  }

  _finishMatch(won) {
    this.audio.stopMusic();
    if (won) this.audio.victory();
    else this.audio.defeat();

    const stars = won ? (this.coreHp >= 16 ? 3 : this.coreHp >= 10 ? 2 : 1) : 0;
    this.storage.data.totalGames += 1;
    if (this.score > this.storage.data.bestScore) this.storage.data.bestScore = this.score;
    if (stars > 0) {
      this.storage.data.starsByMap[this.selectedMapIdx] = Math.max(stars, this.storage.data.starsByMap[this.selectedMapIdx] || 0);
    }
    this.storage.save();

    this.els["end-tag"].textContent = won ? "SECTOR SECURED" : "CORE DESTROYED";
    this.els["end-title"].textContent = won ? "VICTORY!" : "DEFEAT";
    this.els["end-score"].textContent = String(this.score);
    this.els["end-best"].textContent = String(this.storage.data.bestScore);
    this.els["end-wave"].textContent = String(this.wave);
    this.els["end-stars"].textContent = stars > 0 ? "★".repeat(stars) + "☆".repeat(3 - stars) : "☆☆☆";

    this._setState(won ? GAME_STATES.VICTORY : GAME_STATES.GAME_OVER);
    this.options.onGameOver?.({ won, score: this.score, wave: this.wave, stars });
  }

  _syncHUD() {
    this.els["hud-wave"].textContent = this.mode === "endless" ? String(this.wave) : `${this.wave}/${this.maxWaves}`;
    this.els["hud-enemies"].textContent = String(this.enemies.length + this.spawnQueue.length);
    this.els["hud-energy"].textContent = String(this.energy);
    this.els["hud-hp"].textContent = `${Math.max(0, this.coreHp)}/${this.maxCoreHp}`;
    this.els["hud-score"].textContent = String(this.score);

    const playing = this.state === GAME_STATES.PLAYING;
    this.els.waveBtn.disabled = !(playing && !this.waveActive);
    const abCosts = { emp: 40, storm: 60, repair: 50, slow: 35, mega: 80 };
    this.els.abilityBtns.forEach((b) => {
      const k = b.getAttribute("data-ability");
      b.disabled = !(playing && this.abilityCd[k] <= 0 && this.energy >= abCosts[k]);
    });
  }

  _startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000)) * this.speedMult;
      this.lastTime = now;
      if (this.state === GAME_STATES.PLAYING) this._update(dt);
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
    ctx.fillRect(0, 0, W, H);

    // Grid cells
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const key = `${c},${r}`;
        const isPath = this.pathCells.has(key);
        const isBlocked = this.blockedCells.has(key);
        ctx.fillStyle = isPath ? "rgba(0, 243, 255, 0.12)" : isBlocked ? "#1e1b2e" : "rgba(13, 22, 54, 0.55)";
        ctx.strokeStyle = isPath ? "rgba(0, 243, 255, 0.25)" : "rgba(255, 255, 255, 0.05)";
        ctx.lineWidth = 1;
        ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
        ctx.strokeRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
      }
    }

    // Core destination
    const endPt = this.mapDef.waypoints[this.mapDef.waypoints.length - 1];
    ctx.fillStyle = "#00ff88";
    ctx.beginPath();
    ctx.arc((endPt[0] + 0.5) * CELL, (endPt[1] + 0.5) * CELL, 18, 0, Math.PI * 2);
    ctx.fill();

    // Towers & selected range
    for (const t of this.towers) {
      if (this.selectedTower === t) {
        ctx.strokeStyle = "rgba(0, 243, 255, 0.35)";
        ctx.fillStyle = "rgba(0, 243, 255, 0.07)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "#0b132b";
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(t.x - 18, t.y - 18, 36, 36, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 7 + t.level * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies
    for (const e of this.enemies) {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();

      // HP bar
      const bw = e.r * 2.2;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(e.x - bw / 2, e.y - e.r - 8, bw, 4);
      ctx.fillStyle = "#00ff88";
      ctx.fillRect(e.x - bw / 2, e.y - e.r - 8, bw * Math.max(0, e.hp / e.maxHp), 4);
    }

    // Beams & projectiles
    for (const b of this.beams) {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }
    for (const pr of this.projectiles) {
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 5, 0, Math.PI * 2);
      ctx.fill();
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
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.audio.destroy();
    this.container.innerHTML = "";
  }
}

export function createNeonDefenseGame(container, options = {}) {
  if (!container) throw new Error("createNeonDefenseGame requires a valid DOM container.");
  const game = new NeonDefenseGame(container, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    restart: () => game.restart(),
    destroy: () => game.destroy()
  };
}

window.createNeonDefenseGame = createNeonDefenseGame;

const standaloneRoot = document.getElementById("neon-defense-root");
if (standaloneRoot) {
  createNeonDefenseGame(standaloneRoot);
}
