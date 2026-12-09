/* ==========================================================================
   SNAKE REACTOR — Power-Up Spawning, Timers & Effects
   ========================================================================== */

export const POWERUP_TYPES = {
  SHIELD: {
    id: "SHIELD",
    label: "SHIELD",
    short: "SHD",
    color: "#00f3ff",
    duration: 0 // Lasts until absorbing one collision
  },
  SPEED_BOOST: {
    id: "SPEED_BOOST",
    label: "OVERDRIVE",
    short: "SPD",
    color: "#fbbf24",
    duration: 6.5
  },
  SLOW_MOTION: {
    id: "SLOW_MOTION",
    label: "TIME DILATION",
    short: "SLW",
    color: "#b026ff",
    duration: 6.5
  },
  DOUBLE_SCORE: {
    id: "DOUBLE_SCORE",
    label: "2X MULTI",
    short: "2X",
    color: "#00ff88",
    duration: 8.5
  },
  GHOST_MODE: {
    id: "GHOST_MODE",
    label: "PHASE GHOST",
    short: "GHT",
    color: "#e2e8f0",
    duration: 6.0
  }
};

const TYPE_LIST = Object.values(POWERUP_TYPES);

export class PowerUpManager {
  constructor() {
    this.item = null;
    this.active = {
      SHIELD: false,
      SPEED_BOOST: 0,
      SLOW_MOTION: 0,
      DOUBLE_SCORE: 0,
      GHOST_MODE: 0
    };
    this.spawnCooldown = 7;
  }

  reset() {
    this.item = null;
    this.active = {
      SHIELD: false,
      SPEED_BOOST: 0,
      SLOW_MOTION: 0,
      DOUBLE_SCORE: 0,
      GHOST_MODE: 0
    };
    this.spawnCooldown = 6;
  }

  update(dt, findSafeCell) {
    // Tick active timed power-ups
    if (this.active.SPEED_BOOST > 0) this.active.SPEED_BOOST = Math.max(0, this.active.SPEED_BOOST - dt);
    if (this.active.SLOW_MOTION > 0) this.active.SLOW_MOTION = Math.max(0, this.active.SLOW_MOTION - dt);
    if (this.active.DOUBLE_SCORE > 0) this.active.DOUBLE_SCORE = Math.max(0, this.active.DOUBLE_SCORE - dt);
    if (this.active.GHOST_MODE > 0) this.active.GHOST_MODE = Math.max(0, this.active.GHOST_MODE - dt);

    // Expire uncollected field item
    if (this.item) {
      this.item.ttl -= dt;
      if (this.item.ttl <= 0) {
        this.item = null;
        this.spawnCooldown = 5 + Math.random() * 4;
      }
      return;
    }

    this.spawnCooldown -= dt;
    if (this.spawnCooldown <= 0) {
      const cell = findSafeCell();
      if (cell) {
        const def = TYPE_LIST[Math.floor(Math.random() * TYPE_LIST.length)];
        this.item = {
          x: cell.x,
          y: cell.y,
          type: def,
          ttl: 11
        };
      }
      this.spawnCooldown = 9 + Math.random() * 5;
    }
  }

  collectAt(x, y) {
    if (!this.item || this.item.x !== x || this.item.y !== y) return null;
    const def = this.item.type;
    this.item = null;
    this.spawnCooldown = 8 + Math.random() * 4;

    if (def.id === "SHIELD") {
      this.active.SHIELD = true;
    } else {
      this.active[def.id] = def.duration;
      // Mutually balance speed & slow motion
      if (def.id === "SPEED_BOOST") this.active.SLOW_MOTION = 0;
      if (def.id === "SLOW_MOTION") this.active.SPEED_BOOST = 0;
    }
    return def;
  }

  consumeShield() {
    if (!this.active.SHIELD) return false;
    this.active.SHIELD = false;
    return true;
  }

  hasShield() {
    return this.active.SHIELD;
  }

  isGhost() {
    return this.active.GHOST_MODE > 0;
  }

  getScoreMultiplier() {
    return this.active.DOUBLE_SCORE > 0 ? 2 : 1;
  }

  getSpeedFactor() {
    if (this.active.SPEED_BOOST > 0) return 1.38;
    if (this.active.SLOW_MOTION > 0) return 0.65;
    return 1;
  }

  getActiveList() {
    const list = [];
    if (this.active.SHIELD) {
      list.push({ ...POWERUP_TYPES.SHIELD, remaining: null });
    }
    ["SPEED_BOOST", "SLOW_MOTION", "DOUBLE_SCORE", "GHOST_MODE"].forEach((key) => {
      if (this.active[key] > 0) {
        list.push({ ...POWERUP_TYPES[key], remaining: this.active[key] });
      }
    });
    return list;
  }
}
