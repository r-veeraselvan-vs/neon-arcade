(function (global) {
  'use strict';

  function updateAI(ai, dt, allActors, lootItems, zone, map, safeZoneApi, collisionApi, weaponsApi, projectilesApi, playerApi, effects, projectiles) {
    if (!ai.alive) return;

    ai.fireTimer = Math.max(0, ai.fireTimer - dt);
    ai.abilityTimer = Math.max(0, ai.abilityTimer - dt);
    ai.cloakTimer = Math.max(0, ai.cloakTimer - dt);
    ai.shieldTimer = Math.max(0, ai.shieldTimer - dt);
    ai.slowTimer = Math.max(0, ai.slowTimer - dt);

    if (ai.dashTimer > 0) {
      ai.dashTimer -= dt;
      ai.x += ai.vx * dt;
      ai.y += ai.vy * dt;
      collisionApi.resolveEntityWalls(ai, map);
      return;
    }

    const spd = ai.speed * (ai.slowTimer > 0 ? 0.55 : 1);

    // Find nearest visible opponent
    let nearestEnemy = null;
    let nearestEnemyDist = Infinity;
    for (let i = 0; i < allActors.length; i++) {
      const other = allActors[i];
      if (!other.alive || other.id === ai.id) continue;
      if (other.cloakTimer > 0) continue;
      const d = Math.hypot(other.x - ai.x, other.y - ai.y);
      const hiddenInBush = collisionApi.isInBush(other, map) && d > 110;
      if (!hiddenInBush && d < nearestEnemyDist) {
        nearestEnemyDist = d;
        nearestEnemy = other;
      }
    }

    // State machine decision
    if (safeZoneApi.isOutsideZone(ai, zone)) {
      ai.aiState = 'ZONE';
    } else if (ai.hp < ai.maxHp * 0.34 && nearestEnemy && nearestEnemyDist < 360) {
      ai.aiState = 'RETREAT';
    } else if (nearestEnemy && nearestEnemyDist < 420) {
      ai.aiState = 'COMBAT';
    } else {
      ai.aiState = 'ROAM';
    }

    let moveX = 0;
    let moveY = 0;

    if (ai.aiState === 'ZONE') {
      const ang = Math.atan2(zone.cy - ai.y, zone.cx - ai.x);
      moveX = Math.cos(ang);
      moveY = Math.sin(ang);
      ai.aimAngle = ang;
    } else if (ai.aiState === 'RETREAT') {
      const healthLoot = lootItems.find((l) => l.kind === 'health' && Math.hypot(l.x - ai.x, l.y - ai.y) < 350);
      const ang = healthLoot
        ? Math.atan2(healthLoot.y - ai.y, healthLoot.x - ai.x)
        : Math.atan2(ai.y - nearestEnemy.y, ai.x - nearestEnemy.x);
      moveX = Math.cos(ang);
      moveY = Math.sin(ang);
      ai.aimAngle = Math.atan2(nearestEnemy.y - ai.y, nearestEnemy.x - ai.x);
      if (ai.abilityTimer <= 0) playerApi.triggerAbility(ai, allActors, projectiles, effects);
    } else if (ai.aiState === 'COMBAT') {
      const targetAng = Math.atan2(nearestEnemy.y - ai.y, nearestEnemy.x - ai.x);
      ai.aimAngle = targetAng;
      const strafeAng = targetAng + (nearestEnemyDist < 190 ? Math.PI * 0.65 : Math.PI * 0.35);
      moveX = Math.cos(strafeAng);
      moveY = Math.sin(strafeAng);
      if (ai.fireTimer <= 0 && nearestEnemyDist <= 420) {
        projectiles.push(...projectilesApi.fireWeapon(ai, targetAng + (Math.random() - 0.5) * 0.14, weaponsApi));
      }
      if (ai.abilityTimer <= 0 && nearestEnemyDist < 220) {
        playerApi.triggerAbility(ai, allActors, projectiles, effects);
      }
    } else {
      // ROAM or seek nearby loot
      const nearLoot = lootItems.find((l) => Math.hypot(l.x - ai.x, l.y - ai.y) < 220);
      if (nearLoot) {
        const ang = Math.atan2(nearLoot.y - ai.y, nearLoot.x - ai.x);
        moveX = Math.cos(ang);
        moveY = Math.sin(ang);
        ai.aimAngle = ang;
      } else {
        ai.roamTimer -= dt;
        if (ai.roamTimer <= 0) {
          ai.roamTimer = 1.5 + Math.random() * 2;
          const toCenter = Math.atan2(zone.cy - ai.y, zone.cx - ai.x);
          ai.roamAngle = toCenter + (Math.random() - 0.5) * 2.2;
        }
        moveX = Math.cos(ai.roamAngle);
        moveY = Math.sin(ai.roamAngle);
        ai.aimAngle = ai.roamAngle;
      }
    }

    ai.x += moveX * spd * dt;
    ai.y += moveY * spd * dt;
    collisionApi.resolveEntityWalls(ai, map);
  }

  global.NEON_WILD_AI = { updateAI };
})(window);
