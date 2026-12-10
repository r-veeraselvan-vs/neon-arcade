(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_bubble_shooter_save_v1';

  function createDefaultSave() {
    return {
      unlockedLevel: 1,
      levelStars: {},
      bestScores: { classic: 0, endless: 0, timed: 0, challenge: 0, precision: 0 },
      totalPopped: 0,
      highestChain: 0,
      settings: { muted: false, music: true, volume: 0.7 }
    };
  }

  function loadSave() {
    const def = createDefaultSave();
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      return {
        ...def,
        ...parsed,
        levelStars: { ...def.levelStars, ...(parsed.levelStars || {}) },
        bestScores: { ...def.bestScores, ...(parsed.bestScores || {}) },
        settings: { ...def.settings, ...(parsed.settings || {}) }
      };
    } catch (_) {
      return def;
    }
  }

  function persistSave(save) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (_) {
      // Ignore quota errors
    }
  }

  global.NEON_BUBBLE_STORAGE = {
    STORAGE_KEY,
    createDefaultSave,
    loadSave,
    persistSave
  };
})(window);
