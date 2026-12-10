(function (global) {
  'use strict';

  function spawnEnemies(count, heroesApi, map, collisionApi) {
    const enemies = [];
    for (let i = 0; i < count; i++) {
      const hero = heroesApi.HEROES[i % heroesApi.HEROES.length];
      let x = 140 + Math.random() * (map.size - 280);
      let y = 140 + Math.random() * (map.size - 280);
      // Keep initial spawn away from exact center player spawn
      if (Math.hypot(x - map.size * 0.5, y - map.size * 0.5) < 280 || collisionApi.pointInWall(x, y, map)) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2;
        x = map.size * 0.5 + Math.cos(ang) * 620;
        y = map.size * 0.5 + Math.sin(ang) * 620;
      }
      enemies.push({
        id: `ai_${i + 1}`,
        isPlayer: false,
        name: `${hero.name} #${i + 1}`,
        heroId: hero.id,
        color: hero.color,
        accent: hero.accent,
        abilityName: hero.ability,
        abilityCooldown: hero.cooldown,
        abilityTimer: Math.random() * 3,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 18,
        hp: hero.hp,
        maxHp: hero.hp,
        shield: 0,
        speed: hero.speed * 0.88,
        aimAngle: Math.random() * Math.PI * 2,
        weaponId: 'blaster',
        damageMult: 1,
        fireTimer: Math.random() * 0.6,
        cloakTimer: 0,
        shieldTimer: 0,
        slowTimer: 0,
        dashTimer: 0,
        roamAngle: Math.random() * Math.PI * 2,
        roamTimer: 1 + Math.random() * 2,
        aiState: 'ROAM',
        kills: 0,
        alive: true
      });
    }
    return enemies;
  }

  global.NEON_WILD_ENEMIES = { spawnEnemies };
})(window);
