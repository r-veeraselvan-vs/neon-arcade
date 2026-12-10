(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_tetris_save_v1';

  function createDefaultSave() {
    return {
      bestScores: { classic: 0, sprint: 0, ultra: 0, endless: 0, challenge: 0 },
      bestSprintTimeMs: null,
      totalLines: 0,
      bestQuad: 0,
      highestCombo: 0,
      achievements: [],
      settings: { muted: false, volume: 0.7 }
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
      // Ignore storage quota errors
    }
  }

  global.NEON_TETRIS_STORAGE = {
    STORAGE_KEY,
    createDefaultSave,
    loadSave,
    persistSave
  };
})(window);
