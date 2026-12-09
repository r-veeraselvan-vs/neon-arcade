/* ==========================================================================
   SNAKE REACTOR — Dynamic Obstacles & Reactor Hazards
   ========================================================================== */

export class ObstacleManager {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.reset();
  }

  reset() {
    this.blocks = [];
    this.mines = [];
    this.lasers = [];
    this.plasmaZones = [];
    this.magneticField = null;
    this.reactorCore = null;

    this.hazardTimer = 4.0;
    this.mineTickTimer = 0;
    this.magnetPullTimer = 0;
    this.coreCooldown = 14;
    this.activeWarningText = "";
  }

  isCellBlocked(x, y) {
    if (this.blocks.some((b) => b.x === x && b.y === y)) return true;
    if (this.mines.some((m) => m.x === x && m.y === y)) return true;
    if (this.lasers.some((l) => l.state === "active" && this._laserHitsCell(l, x, y))) return true;
    if (this.plasmaZones.some((z) => z.state === "active" && this._zoneHitsCell(z, x, y))) return true;
    return false;
  }

  isCellOccupiedForSpawn(x, y) {
    if (this.blocks.some((b) => b.x === x && b.y === y)) return true;
    if (this.mines.some((m) => m.x === x && m.y === y)) return true;
    if (this.lasers.some((l) => this._laserHitsCell(l, x, y))) return true;
    if (this.plasmaZones.some((z) => this._zoneHitsCell(z, x, y))) return true;
    if (this.reactorCore && this.reactorCore.x === x && this.reactorCore.y === y) return true;
    return false;
  }

  _laserHitsCell(laser, x, y) {
    if (laser.orientation === "h") {
      return y === laser.pos && x >= laser.start && x <= laser.end;
    }
    return x === laser.pos && y >= laser.start && y <= laser.end;
  }

  _zoneHitsCell(zone, x, y) {
    return x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h;
  }

  isNearSnakeHead(x, y, snake) {
    const head = snake.head;
    const dist = Math.abs(x - head.x) + Math.abs(y - head.y);
    if (dist <= 3) return true;
    // Also protect 4 cells straight ahead
    for (let step = 1; step <= 4; step++) {
      if (head.x + snake.direction.x * step === x && head.y + snake.direction.y * step === y) {
        return true;
      }
    }
    return false;
  }

  update(dt, { level, mode, snake, findSafeCell, orb }) {
    this.activeWarningText = "";

    // Update lasers
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.timer -= dt;
      if (l.state === "warning") {
        this.activeWarningText = "LASER GRID CHARGING";
        if (l.timer <= 0) {
          l.state = "active";
          l.timer = 3.2;
        }
      } else if (l.timer <= 0) {
        this.lasers.splice(i, 1);
      }
    }

    // Update plasma zones
    for (let i = this.plasmaZones.length - 1; i >= 0; i--) {
      const z = this.plasmaZones[i];
      z.timer -= dt;
      if (z.state === "warning") {
        if (!this.activeWarningText) this.activeWarningText = "PLASMA SURGE DETECTED";
        if (z.timer <= 0) {
          z.state = "active";
          z.timer = 5.5;
        }
      } else if (z.timer <= 0) {
        this.plasmaZones.splice(i, 1);
      }
    }

    // Update moving mines
    const mineInterval = mode === "survival" ? 0.34 : 0.44;
    this.mineTickTimer += dt;
    if (this.mineTickTimer >= mineInterval) {
      this.mineTickTimer = 0;
      this._stepMines(snake);
    }

    // Update magnetic field
    if (this.magneticField) {
      this.magneticField.timer -= dt;
      this.magnetPullTimer += dt;
      if (this.magnetPullTimer >= 1.1 && orb) {
        this.magnetPullTimer = 0;
        this._pullOrbTowardField(orb, snake);
      }
      if (this.magneticField.timer <= 0) {
        this.magneticField = null;
      }
    }

    // Update rare reactor core
    if (this.reactorCore) {
      this.reactorCore.ttl -= dt;
      if (this.reactorCore.ttl <= 0) {
        this.reactorCore = null;
      }
    } else {
      this.coreCooldown -= dt;
      if (this.coreCooldown <= 0 && level >= 2) {
        const cell = findSafeCell();
        if (cell) {
          this.reactorCore = { x: cell.x, y: cell.y, ttl: 9.0 };
        }
        this.coreCooldown = 16 + Math.random() * 8;
      }
    }

    // Spawn progressive hazards
    const baseCooldown = mode === "survival" ? 3.8 : mode === "endless" ? 4.4 : 5.8;
    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      this._spawnProgressiveHazard(level, mode, snake, findSafeCell);
      this.hazardTimer = Math.max(2.4, baseCooldown - level * 0.18);
    }
  }

  _stepMines(snake) {
    for (const mine of this.mines) {
      let nx = mine.x + mine.vx;
      let ny = mine.y + mine.vy;

      const blocked =
        nx < 1 ||
        ny < 1 ||
        nx >= this.cols - 1 ||
        ny >= this.rows - 1 ||
        this.blocks.some((b) => b.x === nx && b.y === ny);

      if (blocked) {
        mine.vx *= -1;
        mine.vy *= -1;
        nx = mine.x + mine.vx;
        ny = mine.y + mine.vy;
      }

      // Avoid jumping directly onto snake head
      if (nx === snake.head.x && ny === snake.head.y) {
        mine.vx *= -1;
        mine.vy *= -1;
        continue;
      }

      if (nx >= 0 && ny >= 0 && nx < this.cols && ny < this.rows) {
        mine.x = nx;
        mine.y = ny;
      }
    }
  }

  _pullOrbTowardField(orb, snake) {
    if (!this.magneticField) return;
    const dx = Math.sign(this.magneticField.x - orb.x);
    const dy = Math.sign(this.magneticField.y - orb.y);
    const nx = orb.x + dx;
    const ny = orb.y + dy;
    if (
      nx >= 1 &&
      ny >= 1 &&
      nx < this.cols - 1 &&
      ny < this.rows - 1 &&
      !snake.occupies(nx, ny) &&
      !this.isCellBlocked(nx, ny)
    ) {
      orb.x = nx;
      orb.y = ny;
    }
  }

  _spawnProgressiveHazard(level, mode, snake, findSafeCell) {
    const maxBlocks = mode === "classic" ? Math.min(10, level * 2) : Math.min(14, level * 2 + 2);
    if (this.blocks.length < maxBlocks) {
      const cell = findSafeCell();
      if (cell && !this.isNearSnakeHead(cell.x, cell.y, snake)) {
        this.blocks.push({ x: cell.x, y: cell.y });
      }
    }

    // Moving mines from level 2 (or level 1 in survival)
    const minMineLevel = mode === "survival" ? 1 : 2;
    const maxMines = mode === "survival" ? Math.min(5, level + 1) : Math.min(3, Math.floor(level / 2));
    if (level >= minMineLevel && this.mines.length < maxMines) {
      const cell = findSafeCell();
      if (cell && !this.isNearSnakeHead(cell.x, cell.y, snake)) {
        const horiz = Math.random() < 0.5;
        this.mines.push({
          x: cell.x,
          y: cell.y,
          vx: horiz ? (Math.random() < 0.5 ? 1 : -1) : 0,
          vy: horiz ? 0 : Math.random() < 0.5 ? 1 : -1
        });
      }
    }

    // Laser walls from level 2 in survival / endless, level 3 in classic
    const minLaserLevel = mode === "classic" ? 3 : 2;
    if (level >= minLaserLevel && this.lasers.length < 2 && Math.random() < 0.55) {
      const horiz = Math.random() < 0.5;
      const span = 6;
      if (horiz) {
        const row = 2 + Math.floor(Math.random() * (this.rows - 4));
        const start = 2 + Math.floor(Math.random() * (this.cols - span - 4));
        if (Math.abs(row - snake.head.y) > 2) {
          this.lasers.push({
            orientation: "h",
            pos: row,
            start,
            end: start + span,
            state: "warning",
            timer: 2.0
          });
        }
      } else {
        const col = 2 + Math.floor(Math.random() * (this.cols - 4));
        const start = 2 + Math.floor(Math.random() * (this.rows - span - 4));
        if (Math.abs(col - snake.head.x) > 2) {
          this.lasers.push({
            orientation: "v",
            pos: col,
            start,
            end: start + span,
            state: "warning",
            timer: 2.0
          });
        }
      }
    }

    // Plasma zones from level 3
    if (level >= 3 && this.plasmaZones.length < 1 && Math.random() < 0.45) {
      const zx = 2 + Math.floor(Math.random() * (this.cols - 6));
      const zy = 2 + Math.floor(Math.random() * (this.rows - 6));
      if (Math.abs(zx + 1 - snake.head.x) > 3 || Math.abs(zy + 1 - snake.head.y) > 3) {
        this.plasmaZones.push({
          x: zx,
          y: zy,
          w: 3,
          h: 3,
          state: "warning",
          timer: 2.2
        });
      }
    }

    // Magnetic field from level 3
    if (level >= 3 && !this.magneticField && Math.random() < 0.35) {
      this.magneticField = {
        x: 3 + Math.floor(Math.random() * (this.cols - 6)),
        y: 3 + Math.floor(Math.random() * (this.rows - 6)),
        timer: 8.0
      };
    }
  }
}
