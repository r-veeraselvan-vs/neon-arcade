(function (global) {
  'use strict';

  function getArmyCapacity(buildings, buildingsApi) {
    let cap = 15;
    for (const b of buildings) {
      if (b.typeId === 'camp') {
        const def = buildingsApi.getBuildingDef('camp');
        cap += (def.armyCap || 15) * b.level;
      }
    }
    return cap;
  }

  function getUsedArmySpace(army, troopsApi) {
    let used = 0;
    for (const t of troopsApi.TROOP_TYPES) {
      used += (army[t.id] || 0) * t.space;
    }
    return used;
  }

  function trainTroop(save, troopId, troopsApi, buildingsApi, resourcesApi) {
    const def = troopsApi.getTroopDef(troopId);
    const cap = getArmyCapacity(save.buildings, buildingsApi);
    const used = getUsedArmySpace(save.army, troopsApi);
    if (used + def.space > cap) return { ok: false, reason: 'Army capacity full!' };
    if (!resourcesApi.spend(save.resources, def.costGold, def.costCrystal)) {
      return { ok: false, reason: 'Not enough resources!' };
    }
    save.army[troopId] = (save.army[troopId] || 0) + 1;
    save.stats.troopsTrained = (save.stats.troopsTrained || 0) + 1;
    return { ok: true };
  }

  global.NEON_KINGDOMS_TRAINING = {
    getArmyCapacity,
    getUsedArmySpace,
    trainTroop
  };
})(window);
