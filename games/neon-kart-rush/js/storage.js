(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_kart_rush_save_v1';

  function createDefaultSave() {
    return {
      coins: 120,
      wins: 0,
      races: 0,
      unlockedChars: ['nova', 'blaze'],
      selectedChar: 'nova',
      unlockedKarts: ['comet', 'viper'],
      selectedKart: 'comet',
      customColor: '',
      unlockedTracks: ['neon_city', 'cyber_desert'],
      selectedTrack: 'neon_city',
      bestLapsMs: {},
      medals: [],
      achievements: [],
      settings: { muted: false, volume: 0.7, sensitivity: 1.0 }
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
        bestLapsMs: { ...def.bestLapsMs, ...(parsed.bestLapsMs || {}) },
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

  global.NEON_KART_STORAGE = {
    STORAGE_KEY,
    createDefaultSave,
    loadSave,
    persistSave
  };
})(window);
