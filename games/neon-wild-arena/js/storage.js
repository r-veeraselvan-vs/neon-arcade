(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_wild_arena_save_v1';

  function createDefaultSave() {
    return {
      xp: 0,
      coins: 0,
      wins: 0,
      matches: 0,
      totalKills: 0,
      bestScore: 0,
      unlockedHeroes: ['fox', 'rhino'],
      selectedHero: 'fox',
      selectedSkin: 'Default',
      selectedMap: 'cyber_jungle',
      achievements: [],
      history: [],
      settings: { muted: false, volume: 0.7, autoFire: false, aimAssist: true }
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

  global.NEON_WILD_STORAGE = {
    STORAGE_KEY,
    createDefaultSave,
    loadSave,
    persistSave
  };
})(window);
