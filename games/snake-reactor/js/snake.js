/* ==========================================================================
   SNAKE REACTOR — Snake Entity, Movement & Self/Wall Collision
   ========================================================================== */

export const DIRECTIONS = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 }
};

export function isOppositeDirection(a, b) {
  return a.x + b.x === 0 && a.y + b.y === 0;
}

export class Snake {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.reset();
  }

  reset() {
    const startX = Math.floor(this.cols / 2);
    const startY = Math.floor(this.rows / 2);
    this.segments = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY },
      { x: startX - 3, y: startY }
    ];
    this.prevSegments = this.segments.map((s) => ({ ...s }));
    this.direction = { ...DIRECTIONS.RIGHT };
    this.pendingGrowth = 0;
  }

  get head() {
    return this.segments[0];
  }

  get length() {
    return this.segments.length;
  }

  setDirection(nextDir) {
    if (!nextDir) return false;
    if (isOppositeDirection(this.direction, nextDir)) return false;
    this.direction = { ...nextDir };
    return true;
  }

  grow(amount = 1) {
    this.pendingGrowth += amount;
  }

  peekNextHead() {
    return {
      x: this.head.x + this.direction.x,
      y: this.head.y + this.direction.y
    };
  }

  step() {
    this.prevSegments = this.segments.map((s) => ({ ...s }));
    const nextHead = this.peekNextHead();
    this.segments.unshift(nextHead);
    if (this.pendingGrowth > 0) {
      this.pendingGrowth -= 1;
    } else {
      this.segments.pop();
    }
    return nextHead;
  }

  isOutOfBounds(pos = this.head) {
    return pos.x < 0 || pos.y < 0 || pos.x >= this.cols || pos.y >= this.rows;
  }

  hitsSelf(pos = this.head, includeTail = false) {
    const limit = includeTail ? this.segments.length : this.segments.length - 1;
    for (let i = 1; i < limit; i++) {
      if (this.segments[i].x === pos.x && this.segments[i].y === pos.y) {
        return true;
      }
    }
    return false;
  }

  occupies(x, y) {
    return this.segments.some((seg) => seg.x === x && seg.y === y);
  }
}
