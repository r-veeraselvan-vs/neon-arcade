(function (global) {
  'use strict';

  let nextLootId = 1;

  function spawnInitialLoot(map, weaponsApi, collisionApi, count) {
    const items = [];
    const n = count || 26;
    for (let i = 0; i < n; i++) {
      let x = 140 + Math.random() * (map.size - 280);
      let y = 140 + Math.random() * (map.size - 280);
      if (collisionApi.pointInWall(x, y, map)) {
        x = map.size * 0.5 + (Math.random() - 0.5) * 300;
        y = map.size * 0.5 + (Math.random() - 0.5) * 300;
      }
      const roll = Math.random();
      if (roll < 0.35) {
        items.push({ id: nextLootId++, kind: 'health', x, y, value: 35, color: '#22c55e', label: '+HP' });
      } else if (roll < 0.62) {
        items.push({ id: nextLootId++, kind: 'shield', x, y, value: 30, color: '#38bdf8', label: '+SHD' });
      } else if (roll < 0.88) {
        const w = weaponsApi.WEAPONS[1 + Math.floor(Math.random() * (weaponsApi.WEAPONS.length - 1))];
        items.push({ id: nextLootId++, kind: 'weapon', x, y, weaponId: w.id, color: w.color, label: w.name });
      } else {
        items.push({ id: nextLootId++, kind: 'upgrade', x, y, value: 0.15, color: '#facc15', label: 'UPG' });
      }
    }
    return items;
  }

  function applyLootToActor(actor, item) {
    if (item.kind === 'health') {
      if (actor.hp >= actor.maxHp) return false;
      actor.hp = Math.min(actor.maxHp, actor.hp + item.value);
      return true;
    }
    if (item.kind === 'shield') {
      if (actor.shield >= 60) return false;
      actor.shield = Math.min(60, actor.shield + item.value);
      return true;
    }
    if (item.kind === 'weapon') {
      actor.weaponId = item.weaponId;
      return true;
    }
    if (item.kind === 'upgrade') {
      actor.damageMult = Math.min(1.6, (actor.damageMult || 1) + item.value);
      return true;
    }
    return false;
  }

  global.NEON_WILD_LOOT = {
    spawnInitialLoot,
    applyLootToActor
  };
})(window);
