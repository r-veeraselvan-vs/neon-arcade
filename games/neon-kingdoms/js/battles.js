(function (global) {
  'use strict';

  function createBattle(baseCfg, buildingsApi, cellPx) {
    const buildings = baseCfg.buildings.map((b, idx) => {
      const def = buildingsApi.getBuildingDef(b.typeId);
      const stats = buildingsApi.getBuildingStats(def, b.level, null);
      return {
        uid: idx + 1,
        typeId: b.typeId,
        name: def.name,
        cat: def.cat,
        gx: b.gx,
        gy: b.gy,
        size: def.size || 2,
        level: b.level,
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        dps: stats.dps,
        range: stats.range,
        splash: def.splash || 0,
        color: def.color,
        fireTimer: 0,
        stunTimer: 0,
        alive: true
      };
    });

    return {
      baseCfg,
      cellPx,
      buildings,
      units: [],
      timeLeft: 180,
      destructionPct: 0,
      stars: 0,
      finished: false,
      victory: false,
      heroDeployed: false
    };
  }

  function deployTroop(battle, troopDef, x, y, research) {
    const hpMult = 1 + (research?.troopHp || 0) * 0.1;
    const dmgMult = 1 + (research?.troopDmg || 0) * 0.1;
    battle.units.push({
      isHero: false,
      name: troopDef.name,
      hp: Math.round(troopDef.hp * hpMult),
      maxHp: Math.round(troopDef.hp * hpMult),
      dmg: Math.round(troopDef.dmg * dmgMult),
      speed: troopDef.speed,
      range: troopDef.range,
      rate: troopDef.rate,
      targetPref: troopDef.target,
      color: troopDef.color,
      x,
      y,
      attackTimer: 0,
      alive: true
    });
  }

  function deployHero(battle, heroDef, level, x, y, research, heroesApi) {
    if (battle.heroDeployed) return false;
    battle.heroDeployed = true;
    const stats = heroesApi.getHeroStats(heroDef, level, research);
    battle.units.push({
      isHero: true,
      heroId: heroDef.id,
      name: heroDef.name,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      dmg: stats.dmg,
      speed: heroDef.speed,
      range: heroDef.range,
      rate: heroDef.rate,
      targetPref: 'any',
      color: heroDef.color,
      abilityTimer: 2,
      abilityCooldown: heroDef.cooldown,
      x,
      y,
      attackTimer: 0,
      alive: true
    });
    return true;
  }

  function stepBattle(battle, dt, enemyAiApi, effects, audio) {
    if (battle.finished) return;

    battle.timeLeft -= dt;
    if (battle.timeLeft <= 0) {
      battle.timeLeft = 0;
      battle.finished = true;
      battle.victory = battle.destructionPct >= 50;
      return;
    }

    const cellPx = battle.cellPx;

    // Step player units
    for (const u of battle.units) {
      if (!u.alive) continue;
      u.attackTimer = Math.max(0, u.attackTimer - dt);

      if (u.isHero) {
        u.abilityTimer = Math.max(0, u.abilityTimer - dt);
        if (u.abilityTimer <= 0) {
          u.abilityTimer = u.abilityCooldown;
          effects.addBurst(u.x, u.y, u.color, 16);
          if (u.heroId === 'titan') u.hp = Math.min(u.maxHp, u.hp + 90);
          for (const b of battle.buildings) {
            if (!b.alive) continue;
            const bx = (b.gx + b.size * 0.5) * cellPx;
            const by = (b.gy + b.size * 0.5) * cellPx;
            if (Math.hypot(bx - u.x, by - u.y) <= 130) {
              b.hp -= u.dmg * 1.5;
              if (u.heroId === 'titan') b.stunTimer = 2.5;
              if (b.hp <= 0) { b.hp = 0; b.alive = false; effects.addBurst(bx, by, b.color, 20); }
            }
          }
        }
      }

      // Find target building
      let target = null;
      let bestDist = Infinity;
      const prefMatch = (b) =>
        u.targetPref === 'any' ||
        (u.targetPref === 'defense' && b.cat === 'defense') ||
        (u.targetPref === 'resource' && b.cat === 'resource');

      for (const passPref of [true, false]) {
        for (const b of battle.buildings) {
          if (!b.alive) continue;
          if (passPref && !prefMatch(b)) continue;
          const bx = (b.gx + b.size * 0.5) * cellPx;
          const by = (b.gy + b.size * 0.5) * cellPx;
          const d = Math.hypot(bx - u.x, by - u.y);
          if (d < bestDist) {
            bestDist = d;
            target = { b, bx, by };
          }
        }
        if (target) break;
      }

      if (!target) continue;
      const effDist = Math.max(0, bestDist - (target.b.size * cellPx * 0.45));
      if (effDist > u.range) {
        const ang = Math.atan2(target.by - u.y, target.bx - u.x);
        u.x += Math.cos(ang) * u.speed * dt;
        u.y += Math.sin(ang) * u.speed * dt;
      } else if (u.attackTimer <= 0) {
        u.attackTimer = u.rate;
        target.b.hp -= u.dmg;
        effects.addBeam(u.x, u.y, target.bx, target.by, u.color);
        if (target.b.hp <= 0) {
          target.b.hp = 0;
          target.b.alive = false;
          effects.addBurst(target.bx, target.by, target.b.color, 22);
          if (audio) audio.explode();
        }
      }
    }

    // Step enemy towers
    for (const b of battle.buildings) {
      enemyAiApi.updateTowerAI(b, dt, battle.units, cellPx, effects, audio);
    }

    const total = battle.buildings.length;
    const destroyed = battle.buildings.filter((b) => !b.alive).length;
    battle.destructionPct = Math.round((destroyed / Math.max(1, total)) * 100);
    const coreDead = battle.buildings.some((b) => b.typeId === 'core' && !b.alive);
    battle.stars =
      battle.destructionPct === 100 ? 3 :
      (battle.destructionPct >= 50 && coreDead) ? 2 :
      (battle.destructionPct >= 50 || coreDead) ? 1 : 0;

    if (destroyed === total) {
      battle.finished = true;
      battle.victory = true;
    } else if (battle.units.length > 0 && battle.units.every((u) => !u.alive)) {
      battle.finished = true;
      battle.victory = battle.stars > 0;
    }
  }

  global.NEON_KINGDOMS_BATTLES = {
    createBattle,
    deployTroop,
    deployHero,
    stepBattle
  };
})(window);
