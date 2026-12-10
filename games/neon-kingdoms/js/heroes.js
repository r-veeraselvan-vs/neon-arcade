(function (global) {
  'use strict';

  const HEROES = [
    { id: 'knight',   name: 'Solaris Knight', hp: 520, dmg: 44, speed: 66, range: 36,  rate: 0.75, ability: 'Solar Nova',     cooldown: 8,  color: '#facc15', desc: 'Deals AoE solar burst around self.' },
    { id: 'valkyrie', name: 'Cyber Valkyrie', hp: 410, dmg: 52, speed: 82, range: 115, rate: 0.65, ability: 'Plasma Volley',  cooldown: 7,  color: '#ff2a85', desc: 'Boosts nearby allied troop damage.' },
    { id: 'titan',    name: 'Volt Titan',     hp: 760, dmg: 48, speed: 46, range: 40,  rate: 0.95, ability: 'Aegis Pulse',    cooldown: 10, color: '#00f3ff', desc: 'Heals self and stuns nearby towers.' }
  ];

  function getHeroDef(id) {
    return HEROES.find((h) => h.id === id) || HEROES[0];
  }

  function getHeroStats(def, level, research) {
    const mult = 1 + (level - 1) * 0.22 + ((research?.heroPower || 0) * 0.12);
    return {
      maxHp: Math.round(def.hp * mult),
      dmg: Math.round(def.dmg * mult)
    };
  }

  global.NEON_KINGDOMS_HEROES = { HEROES, getHeroDef, getHeroStats };
})(window);
