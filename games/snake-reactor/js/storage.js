/* ==========================================================================
   SNAKE REACTOR — LocalStorage Persistence & Validation
   ========================================================================== */

const STORAGE_KEY = "snake_reactor_save_v1";

const DEFAULT_DATA = {
  bestOverall: 0,
  bestByMode: {
    classic: 0,
    survival: 0,
    endless: 0
  },
  totalGames: 0,
  totalEnergy: 0,
  highestLevel: 1,
  soundEnabled: true,
  lastMode: "classic"
};

function sanitizeInt(value, fallback = 0, min = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min) return fallback;
  return Math.floor(num);
}

export class StorageManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_DATA);
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return structuredClone(DEFAULT_DATA);
      }

      const mode = ["classic", "survival", "endless"].includes(parsed.lastMode)
        ? parsed.lastMode
        : "classic";

      return {
        bestOverall: sanitizeInt(parsed.bestOverall, 0),
        bestByMode: {
          classic: sanitizeInt(parsed.bestByMode?.classic, 0),
          survival: sanitizeInt(parsed.bestByMode?.survival, 0),
          endless: sanitizeInt(parsed.bestByMode?.endless, 0)
        },
        totalGames: sanitizeInt(parsed.totalGames, 0),
        totalEnergy: sanitizeInt(parsed.totalEnergy, 0),
        highestLevel: sanitizeInt(parsed.highestLevel, 1, 1),
        soundEnabled: typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true,
        lastMode: mode
      };
    } catch {
      return structuredClone(DEFAULT_DATA);
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Storage may be unavailable in private/sandboxed contexts; ignore safely.
    }
  }

  getBestForMode(mode) {
    return this.data.bestByMode[mode] ?? 0;
  }

  setSoundEnabled(enabled) {
    this.data.soundEnabled = Boolean(enabled);
    this.save();
  }

  setLastMode(mode) {
    if (["classic", "survival", "endless"].includes(mode)) {
      this.data.lastMode = mode;
      this.save();
    }
  }

  recordGameResult({ mode, score, level, energyCollected }) {
    const safeScore = sanitizeInt(score, 0);
    const safeLevel = sanitizeInt(level, 1, 1);
    const safeEnergy = sanitizeInt(energyCollected, 0);

    this.data.totalGames += 1;
    this.data.totalEnergy += safeEnergy;
    if (safeLevel > this.data.highestLevel) {
      this.data.highestLevel = safeLevel;
    }
    if (safeScore > this.data.bestOverall) {
      this.data.bestOverall = safeScore;
    }
    if (this.data.bestByMode[mode] !== undefined && safeScore > this.data.bestByMode[mode]) {
      this.data.bestByMode[mode] = safeScore;
    }
    this.save();
  }
}
