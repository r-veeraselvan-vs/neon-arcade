(function (global) {
  'use strict';

  function constructBuilding(save, typeId, gx, gy, buildingsApi, placementApi, resourcesApi) {
    if (!placementApi.canPlace(save.buildings, buildingsApi, typeId, gx, gy)) {
      return { ok: false, reason: 'Invalid or overlapping tile!' };
    }
    const def = buildingsApi.getBuildingDef(typeId);
    if (!resourcesApi.spend(save.resources, def.goldCost, def.crystalCost)) {
      return { ok: false, reason: 'Not enough Gold or Crystals!' };
    }
    const now = Date.now();
    const uid = save.nextUid++;
    save.buildings.push({
      uid,
      typeId,
      gx,
      gy,
      level: 1,
      rot: 0,
      finishAtMs: now + def.buildSec * 1000
    });
    save.stats.buildingsBuilt = (save.stats.buildingsBuilt || 0) + 1;
    return { ok: true, uid };
  }

  function upgradeBuilding(save, uid, buildingsApi, resourcesApi) {
    const b = save.buildings.find((x) => x.uid === uid);
    if (!b) return { ok: false, reason: 'Building not found' };
    const def = buildingsApi.getBuildingDef(b.typeId);
    if (b.level >= def.maxLevel) return { ok: false, reason: 'Max level reached!' };
    const now = Date.now();
    if (b.finishAtMs && b.finishAtMs > now) return { ok: false, reason: 'Still under construction!' };

    const cost = buildingsApi.getUpgradeCost(def, b.level + 1);
    if (!resourcesApi.spend(save.resources, cost.gold, cost.crystal)) {
      return { ok: false, reason: 'Not enough resources!' };
    }
    b.level += 1;
    b.finishAtMs = now + cost.buildSec * 1000;
    save.stats.buildingsBuilt = (save.stats.buildingsBuilt || 0) + 1;
    return { ok: true, level: b.level };
  }

  global.NEON_KINGDOMS_KINGDOM = {
    constructBuilding,
    upgradeBuilding
  };
})(window);
