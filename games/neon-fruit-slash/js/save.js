(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_fruit_slash_save_v1';

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function createDefaultSave() {
    return {
      bestScores: { classic: 0, arcade: 0, zen: 0, survival: 0, challenge: 0 },
      totalSliced: 0,
      highestCombo: 0,
      unlockedBlades: ['cyan'],
      selectedBlade: 'cyan',
      selectedTheme: 'cyber',
      achievements: [],
      daily: { date: getTodayKey(), sliced: 0, target: 40, completed: false },
      settings: { muted: false, volume: 0.7 }
    };
  }

  function loadSave() {
    const def = createDefaultSave();
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      const merged = {
        ...def,
        ...parsed,
        bestScores: { ...def.bestScores, ...(parsed.bestScores || {}) },
        settings: { ...def.settings, ...(parsed.settings || {}) }
      };
      const today = getTodayKey();
      if (!merged.daily || merged.daily.date !== today) {
        merged.daily = { date: today, sliced: 0, target: 40, completed: false };
      }
      return merged;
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

  global.NEON_FRUIT_SAVE = {
    STORAGE_KEY,
    createDefaultSave,
    loadSave,
    persistSave
  };
})(window);
