(function (global) {
  'use strict';

  function resolveRacerCollisions(racers, track, effects, audio) {
    // Kart-to-kart collisions
    for (let i = 0; i < racers.length; i++) {
      const a = racers[i];
      if (a.eliminated) continue;
      for (let j = i + 1; j < racers.length; j++) {
        const b = racers[j];
        if (b.eliminated) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minD = a.radius + b.radius;
        if (dist > 0.001 && dist < minD) {
          const push = (minD - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          a.speed *= 0.92;
          b.speed *= 0.92;
          if (a.isPlayer || b.isPlayer) {
            effects.addBurst((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#facc15', 5);
            if (audio) audio.collide();
          }
        }
      }
    }

    // Track obstacles & mines & boost pads
    for (const r of racers) {
      if (r.eliminated) continue;
      for (const pad of track.boostPads) {
        if (Math.hypot(r.x - pad.x, r.y - pad.y) <= pad.r + r.radius) {
          r.boostTimer = Math.max(r.boostTimer, 1.1);
        }
      }
      for (const obs of track.obstacles) {
        const d = Math.hypot(r.x - obs.x, r.y - obs.y);
        if (d < obs.r + r.radius) {
          const ang = Math.atan2(r.y - obs.y, r.x - obs.x);
          r.x = obs.x + Math.cos(ang) * (obs.r + r.radius + 2);
          r.y = obs.y + Math.sin(ang) * (obs.r + r.radius + 2);
          if (r.shieldTimer > 0) {
            r.shieldTimer = 0;
          } else {
            r.speed *= 0.45;
            r.durability = Math.max(20, r.durability - 10);
          }
          if (r.isPlayer && audio) audio.collide();
        }
      }
      for (let m = track.mines.length - 1; m >= 0; m--) {
        const mine = track.mines[m];
        if (mine.ownerId === r.id && mine.grace > 0) continue;
        if (Math.hypot(r.x - mine.x, r.y - mine.y) <= 22) {
          track.mines.splice(m, 1);
          if (r.shieldTimer > 0) r.shieldTimer = 0;
          else { r.speed *= 0.35; r.slowTimer = 1.5; }
          effects.addBurst(mine.x, mine.y, '#ff2a85', 14);
          if (r.isPlayer && audio) audio.collide();
        }
      }
    }
  }

  global.NEON_KART_COLLISION = { resolveRacerCollisions };
})(window);
