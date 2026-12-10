(function (global) {
  'use strict';

  const TROOP_TYPES = [
    { id: 'infantry',  name: 'Neon Infantry',   hp: 110, dmg: 18, speed: 64, range: 26,  rate: 0.7,  costGold: 25,  costCrystal: 0,  space: 1, target: 'any',     color: '#00f3ff' },
    { id: 'archer',    name: 'Plasma Archer',   hp: 75,  dmg: 22, speed: 68, range: 110, rate: 0.8,  costGold: 35,  costCrystal: 5,  space: 1, target: 'any',     color: '#a855f7' },
    { id: 'guardian',  name: 'Heavy Guardian',  hp: 260, dmg: 20, speed: 44, range: 28,  rate: 1.0,  costGold: 55,  costCrystal: 10, space: 2, target: 'defense', color: '#22c55e' },
    { id: 'rider',     name: 'Rocket Rider',    hp: 130, dmg: 32, speed: 92, range: 35,  rate: 0.75, costGold: 70,  costCrystal: 15, space: 2, target: 'resource',color: '#f97316' },
    { id: 'mage',      name: 'Electric Mage',   hp: 85,  dmg: 36, speed: 58, range: 120, rate: 1.1,  costGold: 60,  costCrystal: 25, space: 2, target: 'any',     color: '#38bdf8' },
    { id: 'shieldbot', name: 'Shield Bot',      hp: 340, dmg: 16, speed: 40, range: 26,  rate: 1.1,  costGold: 80,  costCrystal: 20, space: 3, target: 'defense', color: '#e2e8f0' },
    { id: 'siege',     name: 'Siege Walker',    hp: 420, dmg: 55, speed: 34, range: 95,  rate: 1.4,  costGold: 110, costCrystal: 40, space: 4, target: 'defense', color: '#ff2a85' },
    { id: 'assassin',  name: 'Shadow Assassin', hp: 105, dmg: 48, speed: 98, range: 26,  rate: 0.55, costGold: 95,  costCrystal: 30, space: 2, target: 'any',     color: '#e879f9' }
  ];

  function getTroopDef(id) {
    return TROOP_TYPES.find((t) => t.id === id) || TROOP_TYPES[0];
  }

  global.NEON_KINGDOMS_TROOPS = { TROOP_TYPES, getTroopDef };
})(window);
