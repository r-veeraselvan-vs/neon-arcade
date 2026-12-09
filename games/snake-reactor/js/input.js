/* ==========================================================================
   SNAKE REACTOR — Input Controller (Keyboard, Swipe, Touch D-Pad)
   ========================================================================== */

import { DIRECTIONS, isOppositeDirection } from "./snake.js";

const KEY_TO_DIR = {
  ArrowUp: DIRECTIONS.UP,
  KeyW: DIRECTIONS.UP,
  ArrowDown: DIRECTIONS.DOWN,
  KeyS: DIRECTIONS.DOWN,
  ArrowLeft: DIRECTIONS.LEFT,
  KeyA: DIRECTIONS.LEFT,
  ArrowRight: DIRECTIONS.RIGHT,
  KeyD: DIRECTIONS.RIGHT
};

export class InputController {
  constructor({ stageEl, dpadEl, onPauseToggle, onRestart, onEscape, isGameActive }) {
    this.stageEl = stageEl;
    this.dpadEl = dpadEl;
    this.onPauseToggle = onPauseToggle;
    this.onRestart = onRestart;
    this.onEscape = onEscape;
    this.isGameActive = isGameActive;

    this.queue = [];
    this.pointerStart = null;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onDpadClick = this._handleDpadClick.bind(this);

    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    if (this.stageEl) {
      this.stageEl.addEventListener("pointerdown", this._onPointerDown);
      window.addEventListener("pointerup", this._onPointerUp);
    }
    if (this.dpadEl) {
      this.dpadEl.addEventListener("pointerdown", this._onDpadClick);
    }
  }

  clearQueue() {
    this.queue.length = 0;
  }

  enqueueDirection(dir, currentDir) {
    if (!dir) return;
    const referenceDir = this.queue.length > 0 ? this.queue[this.queue.length - 1] : currentDir;
    if (isOppositeDirection(referenceDir, dir)) return;
    if (referenceDir.x === dir.x && referenceDir.y === dir.y) return;
    if (this.queue.length < 2) {
      this.queue.push({ ...dir });
    }
  }

  consumeNextDirection() {
    return this.queue.shift() || null;
  }

  _handleKeyDown(e) {
    if (!this.isGameActive()) return;

    const dir = KEY_TO_DIR[e.code];
    if (dir) {
      e.preventDefault();
      if (this._currentDirProvider) {
        this.enqueueDirection(dir, this._currentDirProvider());
      }
      return;
    }

    if (e.code === "Space") {
      e.preventDefault();
      this.onPauseToggle?.();
    } else if (e.code === "KeyR") {
      e.preventDefault();
      this.onRestart?.();
    } else if (e.code === "Escape") {
      e.preventDefault();
      this.onEscape?.();
    }
  }

  setCurrentDirectionProvider(fn) {
    this._currentDirProvider = fn;
  }

  _handlePointerDown(e) {
    if (!this.isGameActive()) return;
    this.pointerStart = { x: e.clientX, y: e.clientY };
  }

  _handlePointerUp(e) {
    if (!this.pointerStart || !this.isGameActive()) {
      this.pointerStart = null;
      return;
    }

    const dx = e.clientX - this.pointerStart.x;
    const dy = e.clientY - this.pointerStart.y;
    this.pointerStart = null;

    const minSwipe = 24;
    if (Math.abs(dx) < minSwipe && Math.abs(dy) < minSwipe) return;

    let dir;
    if (Math.abs(dx) > Math.abs(dy)) {
      dir = dx > 0 ? DIRECTIONS.RIGHT : DIRECTIONS.LEFT;
    } else {
      dir = dy > 0 ? DIRECTIONS.DOWN : DIRECTIONS.UP;
    }

    if (this._currentDirProvider) {
      this.enqueueDirection(dir, this._currentDirProvider());
    }
  }

  _handleDpadClick(e) {
    const btn = e.target.closest("[data-dir]");
    if (!btn || !this.isGameActive()) return;
    e.preventDefault();
    const map = {
      up: DIRECTIONS.UP,
      down: DIRECTIONS.DOWN,
      left: DIRECTIONS.LEFT,
      right: DIRECTIONS.RIGHT
    };
    const dir = map[btn.getAttribute("data-dir")];
    if (dir && this._currentDirProvider) {
      this.enqueueDirection(dir, this._currentDirProvider());
    }
  }

  destroy() {
    window.removeEventListener("keydown", this._onKeyDown);
    if (this.stageEl) {
      this.stageEl.removeEventListener("pointerdown", this._onPointerDown);
    }
    window.removeEventListener("pointerup", this._onPointerUp);
    if (this.dpadEl) {
      this.dpadEl.removeEventListener("pointerdown", this._onDpadClick);
    }
  }
}
