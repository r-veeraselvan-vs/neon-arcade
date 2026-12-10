(function (global) {
  'use strict';

  const GRID_SIZE = 16;

  function canPlace(buildings, buildingsApi, typeId, gx, gy, ignoreUid) {
    const def = buildingsApi.getBuildingDef(typeId);
    const size = def.size || 2;
    if (gx < 0 || gy < 0 || gx + size > GRID_SIZE || gy + size > GRID_SIZE) {
      return false;
    }
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (ignoreUid && b.uid === ignoreUid) continue;
      const bDef = buildingsApi.getBuildingDef(b.typeId);
      const bSize = bDef.size || 2;
      const overlap =
        gx < b.gx + bSize &&
        gx + size > b.gx &&
        gy < b.gy + bSize &&
        gy + size > b.gy;
      if (overlap) return false;
    }
    return true;
  }

  function snapToGrid(worldX, worldY, cellPx) {
    return {
      gx: Math.floor(worldX / cellPx),
      gy: Math.floor(worldY / cellPx)
    };
  }

  global.NEON_KINGDOMS_PLACEMENT = {
    GRID_SIZE,
    canPlace,
    snapToGrid
  };
})(window);
