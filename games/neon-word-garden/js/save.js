(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_word_garden_save_v1';

  function loadSave() {
    const defaults = {
      unlockedPuzzle: 1,
      completedPuzzles: [],
      coins: 100,
      hints: 3,
      dailyStreak: 0,
      dailyDate: '',
      bestScore: 0,
      longestWord: '',
      consecutive: 0,
      achievements: [],
      settings: { sfx: true, highContrast: false, volume: 0.65 }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        ...defaults,
        ...p,
        completedPuzzles: Array.isArray(p.completedPuzzles) ? p.completedPuzzles : [],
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
    } catch {}
  }

  global.NeonWordSave = { loadSave, persistSave };
})(window);
