(function (global) {
  'use strict';

  function resolveRacerCollisions(racers, track, trackGenApi, audio) {
    // Kart-to-kart collisions in (z, x) space
    for (let i = 0; i < racers.length; i++) {
      const a = racers[i];
      if (a.eliminated) continue;
      for (let j = i + 1; j < racers.length; j++) {
        const b = racers[j];
        if (b.eliminated) continue;
        const dz = Math.abs(a.z - b.z);
        const dx = a.x - b.x;
        if (dz < 140 && Math.abs(dx) < 0.24) {
          const push = (0.25 - Math.abs(dx)) * 0.55 * (dx >= 0 ? 1 : -1);
          a.x = Math.max(-1.5, Math.min(1.5, a.x + push));
          b.x = Math.max(-1.5, Math.min(1.5, b.x - push));
          a.speed *= 0.94;
          b.speed *= 0.94;
          if ((a.isPlayer || b.isPlayer) && audio) audio.collide();
        }
      }
    }

    // Boost pads, item boxes, obstacles, mines on current segment
    for (const r of racers) {
      if (r.eliminated) continue;
      const seg = trackGenApi.getSegmentAt(track, r.z);
      if (seg.boostPad && Math.abs(r.x - seg.boostPad.x) < 0.28) {
        r.boostTimer = Math.max(r.boostTimer, 1.2);
      }
      if (seg.obstacle && Math.abs(r.x - seg.obstacle.x) < 0.22) {
        if (r.shieldTimer > 0) {
          r.shieldTimer = 0;
        } else {
          r.speed *= 0.5;
          r.x += r.x > seg.obstacle.x ? 0.25 : -0.25;
          if (r.isPlayer && audio) audio.collide();
        }
      }
    }
  }

  global.NEON_KART_COLLISION = { resolveRacerCollisions };
})(window);
