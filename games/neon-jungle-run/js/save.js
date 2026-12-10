(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_jungle_run_save_v1';

  function loadSave() {
    const defaults = {
      bestDistance: 0,
      bestScore: 0,
      totalCoins: 0,
      unlockedChars: ['kira'],
      selectedChar: 'kira',
      unlockedEnvs: ['temple'],
      selectedEnv: 'temple',
      missionsCompleted: [],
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
        unlockedChars: Array.isArray(p.unlockedChars) && p.unlockedChars.length ? p.unlockedChars : ['kira'],
        unlockedEnvs: Array.isArray(p.unlockedEnvs) && p.unlockedEnvs.length ? p.unlockedEnvs : ['temple'],
        missionsCompleted: Array.isArray(p.missionsCompleted) ? p.missionsCompleted : [],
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

  global.NeonJungleSave = { loadSave, persistSave };
})(window);
