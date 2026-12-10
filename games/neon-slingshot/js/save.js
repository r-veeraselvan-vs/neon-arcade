(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_slingshot_save_v1';

  function loadSave() {
    const defaults = {
      unlockedLevel: 1,
      completedLevels: [],
      bestScores: {},
      stars: {},
      unlockedChars: ['spark', 'thunder', 'nova', 'frost', 'plasma', 'titan'],
      achievements: [],
      dailyDate: '',
      settings: { sfx: true, music: false, volume: 0.65 }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        ...defaults,
        ...p,
        completedLevels: Array.isArray(p.completedLevels) ? p.completedLevels : [],
        bestScores: p.bestScores || {},
        stars: p.stars || {},
        unlockedChars: Array.isArray(p.unlockedChars) && p.unlockedChars.length ? p.unlockedChars : defaults.unlockedChars,
        achievements: Array.isArray(p.achievements) ? p.achievements : [],
        settings: { ...defaults.settings, ...(p.settings || {}) }
      };
    } catch {
      return defaults;
    }
  }

  function persistSave(save) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }

  global.NeonSlingshotSave = { loadSave, persistSave };
})(window);
