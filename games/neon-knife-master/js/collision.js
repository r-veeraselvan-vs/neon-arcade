(function (global) {
  'use strict';

  function normalizeAngle(a) {
    let x = a % (Math.PI * 2);
    if (x > Math.PI) x -= Math.PI * 2;
    if (x < -Math.PI) x += Math.PI * 2;
    return x;
  }

  function angularDiff(a, b) {
    return Math.abs(normalizeAngle(a - b));
  }

  function checkBladeCollision(worldHitAngle, targetAngle, embeddedBlades, minGap) {
    const gap = minGap || 0.21;
    const incomingLocal = normalizeAngle(worldHitAngle - targetAngle);
    for (let i = 0; i < embeddedBlades.length; i++) {
      if (angularDiff(incomingLocal, embeddedBlades[i].localAngle) < gap) {
        return { hit: true, index: i, localAngle: incomingLocal };
      }
    }
    return { hit: false, index: -1, localAngle: incomingLocal };
  }

  function checkHazardCollision(worldHitAngle, targetAngle, hazards, minGap) {
    if (!hazards || !hazards.length) return false;
    const gap = minGap || 0.24;
    const incomingLocal = normalizeAngle(worldHitAngle - targetAngle);
    for (let i = 0; i < hazards.length; i++) {
      if (angularDiff(incomingLocal, hazards[i]) < gap) return true;
    }
    return false;
  }

  function checkOuterRingBlocked(worldHitAngle, ringAngle, ringGaps) {
    if (!ringGaps || !ringGaps.length) return false;
    const localRing = normalizeAngle(worldHitAngle - ringAngle);
    for (let i = 0; i < ringGaps.length; i++) {
      const g = ringGaps[i];
      if (angularDiff(localRing, g.center) <= g.halfWidth) {
        return false; // Passed cleanly through an open gap
      }
    }
    return true; // Blocked by armored outer ring
  }

  global.NEON_KNIFE_COLLISION = {
    normalizeAngle,
    angularDiff,
    checkBladeCollision,
    checkHazardCollision,
    checkOuterRingBlocked
  };
})(window);
