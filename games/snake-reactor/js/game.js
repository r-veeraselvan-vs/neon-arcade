/* ==========================================================================
   SNAKE REACTOR — Core Game Engine & State Machine
   ========================================================================== */

import { Snake } from "./snake.js";
import { ObstacleManager } from "./obstacles.js";
import { PowerUpManager } from "./powerups.js";
import { ParticleSystem } from "./particles.js";
import { Renderer } from "./renderer.js";
import { InputController } from "./input.js";
import { AudioManager } from "./audio.js";
import { StorageManager } from "./storage.js";
import { UIController } from "./ui.js";

export const GAME_STATES = {
  LOADING: "LOADING",
  MAIN_MENU: "MAIN_MENU",
  READY: "READY",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_UP: "LEVEL_UP",
  GAME_OVER: "GAME_OVER"
};

const GRID_COLS = 28;
const GRID_ROWS = 21;

export class SnakeReactorGame {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.state = GAME_STATES.LOADING;

    this.storage = new StorageManager();
    const initialSound =
      typeof options.soundEnabled === "boolean"
        ? options.soundEnabled
        : this.storage.data.soundEnabled;

    this.audio = new AudioManager(initialSound);
    this.snake = new Snake(GRID_COLS, GRID_ROWS);
    this.obstacles = new ObstacleManager(GRID_COLS, GRID_ROWS);
    this.powerups = new PowerUpManager();
    this.particles = new ParticleSystem();

    this.mode = this.storage.data.lastMode || "classic";
    this.score = 0;
    this.level = 1;
    this.energyCollected = 0;
    this.elapsed = 0;
    this.orb = null;

    this.rafId = null;
    this.lastFrameTime = 0;
    this.accumulator = 0;
    this.destroyed = false;

    this.ui = new UIController(container, {
      onStart: () => this.start(),
      onPauseToggle: () => this.togglePause(),
      onResume: () => this.resume(),
      onRestart: () => this.restart(),
      onMenu: () => this.goToMenu(),
      onSelectMode: (mode) => this.selectMode(mode),
      onToggleSound: () => this.toggleSound(),
      onExit: () => this._handleExit()
    });

    this.renderer = new Renderer(this.ui.els.canvas, GRID_COLS, GRID_ROWS);

    this.input = new InputController({
      stageEl: this.ui.els.stage,
      dpadEl: this.ui.els.dpad,
      onPauseToggle: () => this.togglePause(),
      onRestart: () => this.restart(),
      onEscape: () => this.goToMenu(),
      isGameActive: () => this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED
    });
    this.input.setCurrentDirectionProvider(() => this.snake.direction);

    this._onVisibilityChange = () => {
      if (document.hidden && this.state === GAME_STATES.PLAYING) {
        this.pause();
      }
    };
    document.addEventListener("visibilitychange", this._onVisibilityChange);

    this._resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        this.renderer.resize(width, height);
      }
    });
    this._resizeObserver.observe(this.ui.els.stage);

    this.ui.setSoundEnabled(this.audio.enabled);
    this.ui.setMode(this.mode, this.storage.data);
    this.ui.updateTelemetry(this.storage.data);
    this._resetRoundData();
    this._transitionTo(GAME_STATES.MAIN_MENU);
    this._startLoop();
  }

  _handleExit() {
    this.audio.playClick();
    if (typeof this.options.onExit === "function") {
      this.options.onExit();
    } else {
      window.location.href = "../../index.html";
    }
  }

  _transitionTo(nextState, stats = null) {
    this.state = nextState;
    this.ui.setScreenState(nextState, stats);
    this._syncHUD();
  }

  _resetRoundData() {
    this.snake.reset();
    this.obstacles.reset();
    this.powerups.reset();
    this.particles.reset();
    this.input.clearQueue();

    this.score = 0;
    this.level = 1;
    this.energyCollected = 0;
    this.elapsed = 0;
    this.accumulator = 0;
    this._spawnOrb();
    this._syncHUD();
  }

  _findSafeCell() {
    for (let attempt = 0; attempt < 80; attempt++) {
      const x = Math.floor(Math.random() * GRID_COLS);
      const y = Math.floor(Math.random() * GRID_ROWS);
      if (this.snake.occupies(x, y)) continue;
      if (this.obstacles.isCellOccupiedForSpawn(x, y)) continue;
      if (this.orb && this.orb.x === x && this.orb.y === y) continue;
      if (this.powerups.item && this.powerups.item.x === x && this.powerups.item.y === y) continue;
      return { x, y };
    }
    return null;
  }

  _spawnOrb() {
    const cell = this._findSafeCell();
    if (!cell) return;
    const isBonus = Math.random() < (this.level >= 3 ? 0.24 : 0.14);
    this.orb = {
      x: cell.x,
      y: cell.y,
      kind: isBonus ? "bonus" : "normal"
    };
  }

  _getStepInterval() {
    const baseMs = this.mode === "survival" ? 132 : this.mode === "endless" ? 138 : 148;
    const levelReduction = Math.min(62, (this.level - 1) * 7);
    const intervalSec = Math.max(0.068, (baseMs - levelReduction) / 1000);
    return intervalSec / this.powerups.getSpeedFactor();
  }

  selectMode(mode) {
    this.audio.playClick();
    this.mode = mode;
    this.storage.setLastMode(mode);
    this.ui.setMode(mode, this.storage.data);
    this._syncHUD();
  }

  toggleSound() {
    const next = !this.audio.enabled;
    this.audio.setEnabled(next);
    this.storage.setSoundEnabled(next);
    this.ui.setSoundEnabled(next);
    if (next) this.audio.playClick();
  }

  start() {
    this.audio.unlock();
    this.audio.playStart();
    this._resetRoundData();
    this._transitionTo(GAME_STATES.READY);
    this._transitionTo(GAME_STATES.PLAYING);
  }

  pause() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.audio.playClick();
    this._transitionTo(GAME_STATES.PAUSED);
  }

  resume() {
    if (this.state !== GAME_STATES.PAUSED) return;
    this.audio.playClick();
    this.lastFrameTime = performance.now();
    this._transitionTo(GAME_STATES.PLAYING);
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) {
      this.pause();
    } else if (this.state === GAME_STATES.PAUSED) {
      this.resume();
    }
  }

  restart() {
    this.start();
  }

  goToMenu() {
    this.audio.playClick();
    this._resetRoundData();
    this._transitionTo(GAME_STATES.MAIN_MENU);
  }

  _startLoop() {
    if (this.rafId !== null) return;
    this.lastFrameTime = performance.now();

    const tick = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.1, Math.max(0, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      this._update(dt);
      const stepInterval = this._getStepInterval();
      const alpha = this.state === GAME_STATES.PLAYING ? Math.min(1, this.accumulator / stepInterval) : 1;
      this.renderer.render(
        {
          snake: this.snake,
          obstacles: this.obstacles,
          powerups: this.powerups,
          particles: this.particles,
          orb: this.orb,
          elapsed: this.elapsed
        },
        alpha,
        dt
      );

      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  _update(dt) {
    if (this.state !== GAME_STATES.PLAYING) return;

    this.elapsed += dt;
    this.particles.update(dt);
    this.powerups.update(dt, () => this._findSafeCell());
    this.obstacles.update(dt, {
      level: this.level,
      mode: this.mode,
      snake: this.snake,
      findSafeCell: () => this._findSafeCell(),
      orb: this.orb
    });

    const stepInterval = this._getStepInterval();
    this.accumulator += dt;
    while (this.accumulator >= stepInterval && this.state === GAME_STATES.PLAYING) {
      this.accumulator -= stepInterval;
      this._stepSimulation();
    }

    this._syncHUD();
  }

  _stepSimulation() {
    const queued = this.input.consumeNextDirection();
    if (queued) {
      this.snake.setDirection(queued);
    }

    const nextPos = this.snake.peekNextHead();

    // Check arena walls (cannot pass even in ghost mode)
    if (this.snake.isOutOfBounds(nextPos)) {
      this._triggerCollision("WALL BREACH");
      return;
    }

    // Check self collision (cannot pass even in ghost mode)
    if (this.snake.hitsSelf(nextPos)) {
      this._triggerCollision("SELF COLLISION");
      return;
    }

    // Check obstacle collision (bypassed in ghost mode)
    if (!this.powerups.isGhost() && this.obstacles.isCellBlocked(nextPos.x, nextPos.y)) {
      if (this.powerups.consumeShield()) {
        this.audio.playShieldBreak();
        this.ui.triggerShake();
        const px = (nextPos.x + 0.5) * this.renderer.cellW;
        const py = (nextPos.y + 0.5) * this.renderer.cellH;
        this.particles.burst(px, py, "#00f3ff", 18, 150);
        this.particles.addPopup(px, py, "SHIELD SAVED!", "#00f3ff");
      } else {
        this._triggerCollision("REACTOR HAZARD");
        return;
      }
    }

    // Commit snake move
    this.snake.step();
    const head = this.snake.head;
    const headPx = (head.x + 0.5) * this.renderer.cellW;
    const headPy = (head.y + 0.5) * this.renderer.cellH;

    // Collect normal / bonus orb
    if (this.orb && head.x === this.orb.x && head.y === this.orb.y) {
      const basePts = this.orb.kind === "bonus" ? 25 : 10;
      const multi = this.powerups.getScoreMultiplier();
      const gained = basePts * multi;

      this.score += gained;
      this.energyCollected += 1;
      this.snake.grow(1);

      if (this.orb.kind === "bonus") {
        this.audio.playBonus();
        this.particles.burst(headPx, headPy, "#fbbf24", 18, 140);
      } else {
        this.audio.playOrb();
        this.particles.burst(headPx, headPy, "#00f3ff", 12, 110);
      }
      this.particles.addPopup(headPx, headPy - 6, `+${gained}`, "#00ff88");

      this.options.onScoreChange?.(this.score);
      this._spawnOrb();
      this._checkLevelProgression();
    }

    // Collect rare reactor core
    if (this.obstacles.reactorCore && head.x === this.obstacles.reactorCore.x && head.y === this.obstacles.reactorCore.y) {
      const gained = 50 * this.powerups.getScoreMultiplier();
      this.score += gained;
      this.energyCollected += 2;
      this.snake.grow(2);
      this.obstacles.reactorCore = null;
      this.audio.playBonus();
      this.particles.burst(headPx, headPy, "#ff2a85", 24, 170);
      this.particles.addPopup(headPx, headPy - 6, `CORE +${gained}`, "#ff2a85");
      this.options.onScoreChange?.(this.score);
      this._checkLevelProgression();
    }

    // Collect power-up
    const pickedPower = this.powerups.collectAt(head.x, head.y);
    if (pickedPower) {
      this.audio.playPowerUp();
      this.particles.burst(headPx, headPy, pickedPower.color, 18, 150);
      this.particles.addPopup(headPx, headPy - 6, pickedPower.label, pickedPower.color);
    }
  }

  _checkLevelProgression() {
    const targetLevel = 1 + Math.floor(this.energyCollected / 5);
    if (targetLevel > this.level) {
      this.level = targetLevel;
      this.audio.playLevelUp();
      this.ui.showLevelUp(this.level);
    }
  }

  _triggerCollision(_reason) {
    if (this.powerups.consumeShield() && !this.snake.isOutOfBounds(this.snake.peekNextHead())) {
      this.audio.playShieldBreak();
      this.ui.triggerShake();
      return;
    }

    this.audio.playGameOver();
    this.ui.triggerShake();

    const headPx = (this.snake.head.x + 0.5) * this.renderer.cellW;
    const headPy = (this.snake.head.y + 0.5) * this.renderer.cellH;
    this.particles.burst(headPx, headPy, "#ff2a85", 28, 180);

    this.storage.recordGameResult({
      mode: this.mode,
      score: this.score,
      level: this.level,
      energyCollected: this.energyCollected
    });
    this.ui.setMode(this.mode, this.storage.data);
    this.ui.updateTelemetry(this.storage.data);

    const stats = {
      mode: this.mode,
      score: this.score,
      best: this.storage.getBestForMode(this.mode),
      length: this.snake.length,
      elapsed: this.elapsed,
      level: this.level,
      energyCollected: this.energyCollected
    };

    this._transitionTo(GAME_STATES.GAME_OVER, stats);
    this.options.onGameOver?.(stats);
  }

  _syncHUD() {
    const best = Math.max(this.score, this.storage.getBestForMode(this.mode));
    this.ui.updateHUD({
      score: this.score,
      best,
      length: this.snake.length,
      level: this.level,
      elapsed: this.elapsed,
      multiplier: this.powerups.getScoreMultiplier(),
      activePowerUps: this.powerups.getActiveList(),
      warningText: this.obstacles.activeWarningText
    });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    document.removeEventListener("visibilitychange", this._onVisibilityChange);
    this._resizeObserver.disconnect();
    this.input.destroy();
    this.audio.destroy();
    this.ui.destroy();
  }
}
