(function (global) {
  'use strict';

  const WEAPONS = [
    { id: 'blaster',   name: 'Energy Blaster',    damage: 18, fireRate: 0.34, speed: 620, range: 430, pellets: 1, spread: 0.04, color: '#00f3ff', rarity: 'Common' },
    { id: 'bow',       name: 'Plasma Bow',        damage: 34, fireRate: 0.62, speed: 780, range: 560, pellets: 1, spread: 0.01, color: '#a855f7', rarity: 'Rare' },
    { id: 'cannon',    name: 'Rapid Fire Cannon', damage: 11, fireRate: 0.14, speed: 660, range: 400, pellets: 1, spread: 0.12, color: '#facc15', rarity: 'Uncommon' },
    { id: 'launcher',  name: 'Shockwave Launcher',damage: 42, fireRate: 0.95, speed: 460, range: 420, pellets: 1, spread: 0.02, splash: 65, color: '#ff2a85', rarity: 'Epic' },
    { id: 'burst',     name: 'Burst Blaster',     damage: 13, fireRate: 0.55, speed: 580, range: 320, pellets: 4, spread: 0.32, color: '#f97316', rarity: 'Rare' },
    { id: 'frost',     name: 'Frost Projector',   damage: 20, fireRate: 0.38, speed: 540, range: 390, pellets: 1, spread: 0.05, slow: 1.6, color: '#38bdf8', rarity: 'Epic' }
  ];

  function getWeapon(id) {
    return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
  }

  global.NEON_WILD_WEAPONS = { WEAPONS, getWeapon };
})(window);
