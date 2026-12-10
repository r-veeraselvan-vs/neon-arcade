(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_knife_master_save_v1';

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function createDefaultSave() {
    return {
      bestScore: 0,
      highestStage: 1,
      totalHits: 0,
      coins: 0,
      unlockedBlades: ['neon'],
      selectedBlade: 'neon',
      achievements: [],
      daily: { date: getTodayKey(), hits: 0, target: 35, completed: false },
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
        settings: { ...def.settings, ...(parsed.settings || {}) }
      };
      const today = getTodayKey();
      if (!merged.daily || merged.daily.date !== today) {
        merged.daily = { date: today, hits: 0, target: 35, completed: false };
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
      // Ignore quota errors
    }
  }

  global.NEON_KNIFE_SAVE = {
    STORAGE_KEY,
    createDefaultSave,
    loadSave,
    persistSave
  };
})(window);
