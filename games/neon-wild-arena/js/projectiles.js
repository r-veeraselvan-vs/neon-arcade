(function (global) {
  'use strict';

  function fireWeapon(actor, aimAngle, weaponsApi) {
    const w = weaponsApi.getWeapon(actor.weaponId);
    const out = [];
    for (let i = 0; i < (w.pellets || 1); i++) {
      const ang = aimAngle + (Math.random() - 0.5) * (w.spread || 0.04);
      out.push({
        ownerId: actor.id,
        x: actor.x + Math.cos(ang) * (actor.radius + 8),
        y: actor.y + Math.sin(ang) * (actor.radius + 8),
        vx: Math.cos(ang) * w.speed,
        vy: Math.sin(ang) * w.speed,
        damage: Math.round(w.damage * (actor.damageMult || 1)),
        traveled: 0,
        range: w.range,
        splash: w.splash || 0,
        slow: w.slow || 0,
        color: w.color,
        radius: w.splash ? 7 : 4.5
      });
    }
    actor.fireTimer = w.fireRate;
    return out;
  }

  function stepProjectiles(projectiles, dt, map, collisionApi, actors, onHitCallback) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      const stepX = p.vx * dt;
      const stepY = p.vy * dt;
      p.x += stepX;
      p.y += stepY;
      p.traveled += Math.hypot(stepX, stepY);

      if (p.traveled >= p.range || p.x < 0 || p.y < 0 || p.x > map.size || p.y > map.size || collisionApi.pointInWall(p.x, p.y, map)) {
        projectiles.splice(i, 1);
        continue;
      }

      let hitActor = null;
      for (let j = 0; j < actors.length; j++) {
        const a = actors[j];
        if (!a.alive || a.id === p.ownerId) continue;
        if (Math.hypot(a.x - p.x, a.y - p.y) <= a.radius + p.radius) {
          hitActor = a;
          break;
        }
      }

      if (hitActor) {
        if (p.splash > 0) {
          for (const a of actors) {
            if (!a.alive || a.id === p.ownerId) continue;
            if (Math.hypot(a.x - p.x, a.y - p.y) <= p.splash + a.radius) {
              onHitCallback(p, a);
            }
          }
        } else {
          onHitCallback(p, hitActor);
        }
        projectiles.splice(i, 1);
      }
    }
  }

  global.NEON_WILD_PROJECTILES = {
    fireWeapon,
    stepProjectiles
  };
})(window);
