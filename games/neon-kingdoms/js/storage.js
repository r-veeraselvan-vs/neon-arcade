(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_kingdoms_save_v1';

  function createDefaultSave() {
    const now = Date.now();
    return {
      kingdomLevel: 1,
      xp: 0,
      resources: { gold: 450, crystal: 220, research: 40 },
      lastResourceTickMs: now,
      nextUid: 10,
      buildings: [
        { uid: 1, typeId: 'core',         gx: 6, gy: 6, level: 1, rot: 0, finishAtMs: 0 },
        { uid: 2, typeId: 'gold_gen',     gx: 3, gy: 6, level: 1, rot: 0, finishAtMs: 0 },
        { uid: 3, typeId: 'crystal_mine', gx: 10, gy: 6, level: 1, rot: 0, finishAtMs: 0 },
        { uid: 4, typeId: 'barracks',     gx: 6, gy: 10, level: 1, rot: 0, finishAtMs: 0 },
        { uid: 5, typeId: 'camp',         gx: 3, gy: 10, level: 1, rot: 0, finishAtMs: 0 },
        { uid: 6, typeId: 'laser_tower',  gx: 10, gy: 10, level: 1, rot: 0, finishAtMs: 0 },
        { uid: 7, typeId: 'research_lab', gx: 6, gy: 3, level: 1, rot: 0, finishAtMs: 0 }
      ],
      army: { infantry: 4, archer: 3, guardian: 1, rider: 0, mage: 0, shieldbot: 0, siege: 0, assassin: 0 },
      trainingQueue: [],
      heroes: { knight: { level: 1 }, valkyrie: { level: 1 }, titan: { level: 1 } },
      selectedHero: 'knight',
      research: { troopDmg: 0, troopHp: 0, resourceProd: 0, storageCap: 0, defenseDmg: 0, buildingHp: 0, heroPower: 0 },
      campaignCleared: [],
      achievements: [],
      stats: { battlesWon: 0, battlesPlayed: 0, buildingsBuilt: 0, troopsTrained: 0 },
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
        resources: { ...def.resources, ...(parsed.resources || {}) },
        army: { ...def.army, ...(parsed.army || {}) },
        research: { ...def.research, ...(parsed.research || {}) },
        stats: { ...def.stats, ...(parsed.stats || {}) },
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

  function resetSave() {
    const fresh = createDefaultSave();
    persistSave(fresh);
    return fresh;
  }

  global.NEON_KINGDOMS_STORAGE = {
    STORAGE_KEY,
    createDefaultSave,
    loadSave,
    persistSave,
    resetSave
  };
})(window);
