(function (global) {
  'use strict';

  function buildEnemyBases() {
    const names = [
      'Outpost Alpha', 'Rust Bastion', 'Spark Citadel', 'Copper Keep', 'Neon Garrison',
      'Prism Watch', 'Volt Stronghold', 'Plasma Fortress', 'Cryo Spire', 'Shadow Vault',
      'Iron Nexus', 'Solar Spire', 'Laser Dominion', 'Titan Ridge', 'Aegis Sector',
      'Cyber Sanctuary', 'Nova Core', 'Eclipse Citadel', 'Apex Command', 'Omega Imperium'
    ];
    const bases = [];

    for (let i = 0; i < 20; i++) {
      const num = i + 1;
      const lvl = Math.min(5, 1 + Math.floor(i / 4));
      const buildings = [
        { typeId: 'core', gx: 6, gy: 6, level: lvl },
        { typeId: 'gold_gen', gx: 3, gy: 6, level: lvl },
        { typeId: 'crystal_mine', gx: 10, gy: 6, level: lvl },
        { typeId: 'laser_tower', gx: 6, gy: 3, level: lvl }
      ];

      if (num >= 2) buildings.push({ typeId: 'cannon_tower', gx: 6, gy: 10, level: lvl });
      if (num >= 4) buildings.push({ typeId: 'gold_store', gx: 3, gy: 3, level: lvl });
      if (num >= 6) buildings.push({ typeId: 'missile_turret', gx: 10, gy: 10, level: lvl });
      if (num >= 8) buildings.push({ typeId: 'crystal_store', gx: 10, gy: 3, level: lvl });
      if (num >= 10) buildings.push({ typeId: 'laser_tower', gx: 3, gy: 10, level: lvl });
      if (num >= 12) buildings.push({ typeId: 'shield_gen', gx: 8, gy: 8, level: lvl });
      if (num >= 14) {
        buildings.push({ typeId: 'elec_fence', gx: 5, gy: 5, level: lvl });
        buildings.push({ typeId: 'elec_fence', gx: 9, gy: 5, level: lvl });
      }
      if (num >= 16) buildings.push({ typeId: 'cannon_tower', gx: 4, gy: 8, level: lvl });
      if (num >= 18) buildings.push({ typeId: 'missile_turret', gx: 11, gy: 8, level: lvl });

      bases.push({
        id: num,
        name: `${num}. ${names[i]}`,
        difficulty: lvl,
        rewardGold: 150 + num * 45,
        rewardCrystal: 60 + num * 20,
        rewardResearch: 15 + num * 4,
        buildings
      });
    }
    return bases;
  }

  function updateTowerAI(b, dt, units, cellPx, effects, audio) {
    if (!b.alive || b.dps <= 0) return;
    b.fireTimer = Math.max(0, (b.fireTimer || 0) - dt);
    if (b.stunTimer > 0) {
      b.stunTimer = Math.max(0, b.stunTimer - dt);
      return;
    }
    if (b.fireTimer > 0) return;

    const bx = (b.gx + b.size * 0.5) * cellPx;
    const by = (b.gy + b.size * 0.5) * cellPx;
    let nearest = null;
    let bestD = Infinity;
    for (const u of units) {
      if (!u.alive) continue;
      const d = Math.hypot(u.x - bx, u.y - by);
      if (d <= b.range && d < bestD) {
        bestD = d;
        nearest = u;
      }
    }
    if (nearest) {
      b.fireTimer = 0.8;
      const dmg = Math.round(b.dps * 0.8);
      if (b.splash) {
        for (const u of units) {
          if (u.alive && Math.hypot(u.x - nearest.x, u.y - nearest.y) <= b.splash) {
            u.hp -= dmg;
            if (u.hp <= 0) { u.hp = 0; u.alive = false; }
          }
        }
      } else {
        nearest.hp -= dmg;
        if (nearest.hp <= 0) { nearest.hp = 0; nearest.alive = false; }
      }
      effects.addBeam(bx, by, nearest.x, nearest.y, b.color);
      effects.addBurst(nearest.x, nearest.y, b.color, 5);
      if (audio) audio.hit();
    }
  }

  global.NEON_KINGDOMS_ENEMY_AI = {
    buildEnemyBases,
    updateTowerAI
  };
})(window);
