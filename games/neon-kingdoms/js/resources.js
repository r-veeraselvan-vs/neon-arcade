(function (global) {
  'use strict';

  function getStorageCaps(buildings, buildingsApi, research) {
    let goldCap = 800;
    let crystalCap = 500;
    const capBonus = 1 + (research?.storageCap || 0) * 0.15;

    for (const b of buildings) {
      const def = buildingsApi.getBuildingDef(b.typeId);
      if (b.typeId === 'gold_store') goldCap += (def.cap || 600) * b.level;
      if (b.typeId === 'crystal_store') crystalCap += (def.cap || 400) * b.level;
      if (b.typeId === 'core') {
        goldCap += 300 * b.level;
        crystalCap += 200 * b.level;
      }
    }
    return {
      goldCap: Math.round(goldCap * capBonus),
      crystalCap: Math.round(crystalCap * capBonus)
    };
  }

  function tickProduction(save, buildingsApi, nowMs) {
    const dtSec = Math.max(0, (nowMs - (save.lastResourceTickMs || nowMs)) / 1000);
    save.lastResourceTickMs = nowMs;
    if (dtSec <= 0) return { goldAdded: 0, crystalAdded: 0 };

    const prodMult = 1 + (save.research?.resourceProd || 0) * 0.12;
    let gRate = 0;
    let cRate = 0;
    for (const b of save.buildings) {
      if (b.finishAtMs && b.finishAtMs > nowMs) continue;
      const def = buildingsApi.getBuildingDef(b.typeId);
      if (b.typeId === 'gold_gen') gRate += (def.rate || 12) * b.level;
      if (b.typeId === 'crystal_mine') cRate += (def.rate || 8) * b.level;
    }

    const caps = getStorageCaps(save.buildings, buildingsApi, save.research);
    const prevG = save.resources.gold;
    const prevC = save.resources.crystal;
    save.resources.gold = Math.min(caps.goldCap, Math.floor(prevG + (gRate * prodMult * dtSec) / 10));
    save.resources.crystal = Math.min(caps.crystalCap, Math.floor(prevC + (cRate * prodMult * dtSec) / 10));
    return {
      goldAdded: Math.max(0, save.resources.gold - prevG),
      crystalAdded: Math.max(0, save.resources.crystal - prevC)
    };
  }

  function canAfford(resources, goldCost, crystalCost) {
    return (resources.gold || 0) >= (goldCost || 0) && (resources.crystal || 0) >= (crystalCost || 0);
  }

  function spend(resources, goldCost, crystalCost) {
    if (!canAfford(resources, goldCost, crystalCost)) return false;
    resources.gold -= goldCost || 0;
    resources.crystal -= crystalCost || 0;
    return true;
  }

  global.NEON_KINGDOMS_RESOURCES = {
    getStorageCaps,
    tickProduction,
    canAfford,
    spend
  };
})(window);
