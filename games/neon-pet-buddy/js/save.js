(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_pet_buddy_save_v1';

  function loadSave() {
    const defaults = {
      petName: 'Zippy',
      level: 1,
      xp: 0,
      coins: 120,
      needs: {
        hunger: 85,
        happiness: 85,
        energy: 90,
        cleanliness: 88,
        health: 95,
        friendship: 30
      },
      inventory: {
        berries: 3,
        apples: 2,
        cookies: 2,
        drinks: 2,
        crystals: 1,
        bubbles: 2
      },
      ownedGear: ['color_cyan', 'bg_loft'],
      equipped: {
        hat: null,
        glasses: null,
        outfit: null,
        color: 'color_cyan',
        bg: 'bg_loft'
      },
      sleeping: false,
      miniGameBest: { catch: 0, bubble: 0, memory: 0 },
      achievements: [],
      dailyDate: '',
      lastSavedAt: Date.now(),
      settings: { sfx: true, speech: true, volume: 0.65 }
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      const save = {
        ...defaults,
        ...p,
        needs: { ...defaults.needs, ...(p.needs || {}) },
        inventory: { ...defaults.inventory, ...(p.inventory || {}) },
        ownedGear: Array.isArray(p.ownedGear) ? p.ownedGear : defaults.ownedGear,
        equipped: { ...defaults.equipped, ...(p.equipped || {}) },
        miniGameBest: { ...defaults.miniGameBest, ...(p.miniGameBest || {}) },
        achievements: Array.isArray(p.achievements) ? p.achievements : [],
        settings: { ...defaults.settings, ...(p.settings || {}) }
      };

      // Clamp offline elapsed decay so Zippy is never irrecoverably unhappy
      const elapsedSec = Math.max(0, Math.min(3600, (Date.now() - (save.lastSavedAt || Date.now())) / 1000));
      const decay = (elapsedSec / 3600) * 18;
      save.needs.hunger = Math.max(25, save.needs.hunger - decay);
      save.needs.happiness = Math.max(25, save.needs.happiness - decay * 0.8);
      save.needs.cleanliness = Math.max(25, save.needs.cleanliness - decay * 0.7);
      if (save.sleeping) {
        save.needs.energy = Math.min(100, save.needs.energy + decay * 1.5);
      } else {
        save.needs.energy = Math.max(25, save.needs.energy - decay * 0.6);
      }
      return save;
    } catch {
      return defaults;
    }
  }

  function persistSave(save) {
    try {
      save.lastSavedAt = Date.now();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {}
  }

  global.NeonPetSave = { loadSave, persistSave };
})(window);
