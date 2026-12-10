(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_pop_defense_save_v1';

  function loadSave() {
    const defaults = {
      unlockedMaps: 10,
      bestScore: 0,
      highestWave: 0,
      achievements: [],
      settings: { sfx: true, music: false, volume: 0.65, speed: 1 }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        ...defaults,
        ...p,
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

  global.NeonPopSave = { loadSave, persistSave };
})(window);
