(function (global) {
  'use strict';

  function createPlayer(hero, map) {
    return {
      id: 'player',
      isPlayer: true,
      name: hero.name,
      heroId: hero.id,
      color: hero.color,
      accent: hero.accent,
      abilityName: hero.ability,
      abilityCooldown: hero.cooldown,
      abilityTimer: 0,
      x: map.size * 0.5,
      y: map.size * 0.5,
      vx: 0,
      vy: 0,
      radius: 18,
      hp: hero.hp,
      maxHp: hero.hp,
      shield: 0,
      speed: hero.speed,
      aimAngle: 0,
      weaponId: 'blaster',
      damageMult: 1,
      fireTimer: 0,
      cloakTimer: 0,
      shieldTimer: 0,
      slowTimer: 0,
      dashTimer: 0,
      kills: 0,
      alive: true
    };
  }

  function triggerAbility(actor, allActors, projectiles, effects) {
    if (!actor.alive || actor.abilityTimer > 0) return false;
    actor.abilityTimer = actor.abilityCooldown;

    switch (actor.heroId) {
      case 'fox':
      case 'rhino':
      case 'rabbit':
        actor.dashTimer = 0.25;
        actor.vx = Math.cos(actor.aimAngle) * 760;
        actor.vy = Math.sin(actor.aimAngle) * 760;
        effects.addBurst(actor.x, actor.y, actor.color, 14);
        break;
      case 'cat':
        actor.cloakTimer = 3.5;
        effects.addBurst(actor.x, actor.y, '#ec4899', 12);
        break;
      case 'bear':
        actor.shieldTimer = 4.0;
        actor.shield = Math.min(60, actor.shield + 35);
        effects.addBurst(actor.x, actor.y, '#22c55e', 14);
        break;
      case 'eagle':
      case 'panda':
        effects.addRing(actor.x, actor.y, actor.color, 150);
        for (const other of allActors) {
          if (!other.alive || other.id === actor.id) continue;
          if (Math.hypot(other.x - actor.x, other.y - actor.y) <= 155) {
            other.hp -= 24;
            other.slowTimer = actor.heroId === 'panda' ? 2.5 : 1.2;
          }
        }
        break;
      case 'otter':
      default:
        for (let i = -1; i <= 1; i++) {
          const ang = actor.aimAngle + i * 0.16;
          projectiles.push({
            ownerId: actor.id,
            x: actor.x + Math.cos(ang) * 24,
            y: actor.y + Math.sin(ang) * 24,
            vx: Math.cos(ang) * 680,
            vy: Math.sin(ang) * 680,
            damage: 28,
            traveled: 0,
            range: 480,
            splash: 0,
            slow: 0.8,
            color: '#00f3ff',
            radius: 7
          });
        }
        effects.addBurst(actor.x, actor.y, '#38bdf8', 12);
        break;
    }
    return true;
  }

  global.NEON_WILD_PLAYER = {
    createPlayer,
    triggerAbility
  };
})(window);
