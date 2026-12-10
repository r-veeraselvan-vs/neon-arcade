(function (global) {
  'use strict';

  const HEROES = [
    { id: 'fox',    name: 'Blaze Fox',     hp: 110, speed: 245, color: '#f97316', accent: '#facc15', ability: 'Fire Dash',    cooldown: 5.5, cost: 0,   skins: ['Default', 'Solar', 'Cyber'],   desc: 'Fast scout with explosive Fire Dash.' },
    { id: 'rhino',  name: 'Tank Rhino',    hp: 170, speed: 185, color: '#a855f7', accent: '#e879f9', ability: 'Iron Charge',  cooldown: 7.0, cost: 0,   skins: ['Default', 'Titanium', 'Obsidian'], desc: 'Heavy armor and knockback Charge.' },
    { id: 'cat',    name: 'Shadow Cat',    hp: 100, speed: 255, color: '#ec4899', accent: '#00f3ff', ability: 'Stealth Cloak',cooldown: 8.0, cost: 100, skins: ['Default', 'Phantom', 'Neon'],  desc: 'Stealth cloak hides from enemies.' },
    { id: 'eagle',  name: 'Volt Eagle',    hp: 115, speed: 235, color: '#38bdf8', accent: '#facc15', ability: 'Shock Pulse',  cooldown: 6.5, cost: 150, skins: ['Default', 'Storm', 'Golden'],  desc: 'AoE electric shockwave stun.' },
    { id: 'panda',  name: 'Frost Panda',   hp: 145, speed: 200, color: '#00f3ff', accent: '#e0f2fe', ability: 'Cryo Nova',    cooldown: 7.5, cost: 220, skins: ['Default', 'Glacier', 'Aurora'],desc: 'Freezes and slows nearby foes.' },
    { id: 'rabbit', name: 'Rocket Rabbit', hp: 95,  speed: 270, color: '#facc15', accent: '#ff2a85', ability: 'Hyper Leap',   cooldown: 4.5, cost: 280, skins: ['Default', 'Turbo', 'Plasma'],  desc: 'Ultra-agile evasive boost.' },
    { id: 'bear',   name: 'Stone Bear',    hp: 180, speed: 175, color: '#22c55e', accent: '#86efac', ability: 'Aegis Shield', cooldown: 8.5, cost: 350, skins: ['Default', 'Granite', 'Emerald'],desc: 'Temporary damage-absorbing shield.' },
    { id: 'otter',  name: 'Aqua Otter',    hp: 120, speed: 225, color: '#06b6d4', accent: '#38bdf8', ability: 'Hydro Blast',  cooldown: 6.0, cost: 420, skins: ['Default', 'Tidal', 'Abyss'],   desc: 'Fires a piercing water burst.' }
  ];

  global.NEON_WILD_HEROES = { HEROES };
})(window);
