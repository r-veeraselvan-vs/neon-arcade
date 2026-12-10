(function (global) {
  'use strict';

  function createSafeZone(mapSize) {
    const half = mapSize * 0.5;
    return {
      cx: half + (Math.random() - 0.5) * 260,
      cy: half + (Math.random() - 0.5) * 260,
      radius: mapSize * 0.68,
      targetRadius: mapSize * 0.45,
      phase: 1,
      waitTimer: 12,
      shrinking: false,
      shrinkSpeed: 28,
      damagePerSec: 6,
      warning: false
    };
  }

  function updateSafeZone(zone, dt) {
    if (!zone.shrinking) {
      zone.waitTimer -= dt;
      zone.warning = zone.waitTimer <= 4;
      if (zone.waitTimer <= 0 && zone.radius > 140) {
        zone.shrinking = true;
        zone.warning = false;
      }
    } else {
      zone.radius = Math.max(zone.targetRadius, zone.radius - zone.shrinkSpeed * dt);
      if (zone.radius <= zone.targetRadius) {
        zone.shrinking = false;
        zone.phase += 1;
        zone.waitTimer = 10;
        zone.targetRadius = Math.max(120, zone.radius * 0.65);
        zone.damagePerSec = Math.min(28, 6 + zone.phase * 4);
      }
    }
  }

  function isOutsideZone(ent, zone) {
    return Math.hypot(ent.x - zone.cx, ent.y - zone.cy) > zone.radius;
  }

  global.NEON_WILD_SAFEZONE = {
    createSafeZone,
    updateSafeZone,
    isOutsideZone
  };
})(window);
