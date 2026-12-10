(function (global) {
  'use strict';

  const RESEARCH_ITEMS = [
    { id: 'troopDmg',     name: 'Plasma Weapons',    max: 5, baseCost: 20, desc: '+10% troop attack damage per level.' },
    { id: 'troopHp',      name: 'Nano Armor',        max: 5, baseCost: 20, desc: '+10% troop health per level.' },
    { id: 'resourceProd', name: 'Overclocked Cores', max: 5, baseCost: 15, desc: '+12% Gold & Crystal production.' },
    { id: 'storageCap',   name: 'Vault Compression', max: 5, baseCost: 15, desc: '+15% Gold & Crystal capacity.' },
    { id: 'defenseDmg',   name: 'Turret Calibration',max: 5, baseCost: 20, desc: '+10% defensive tower damage.' },
    { id: 'buildingHp',   name: 'Reinforced Alloys', max: 5, baseCost: 20, desc: '+8% building health.' },
    { id: 'heroPower',    name: 'Heroic Resonance',  max: 5, baseCost: 25, desc: '+12% Hero HP & ability power.' }
  ];

  function getCost(item, currentLevel) {
    return item.baseCost * (currentLevel + 1);
  }

  function upgradeResearch(save, id) {
    const item = RESEARCH_ITEMS.find((r) => r.id === id);
    if (!item) return { ok: false, reason: 'Unknown research' };
    const lvl = save.research[id] || 0;
    if (lvl >= item.max) return { ok: false, reason: 'Max level reached' };
    const cost = getCost(item, lvl);
    if ((save.resources.research || 0) < cost) return { ok: false, reason: 'Need more Research Points!' };
    save.resources.research -= cost;
    save.research[id] = lvl + 1;
    return { ok: true, level: lvl + 1 };
  }

  global.NEON_KINGDOMS_RESEARCH = {
    RESEARCH_ITEMS,
    getCost,
    upgradeResearch
  };
})(window);
