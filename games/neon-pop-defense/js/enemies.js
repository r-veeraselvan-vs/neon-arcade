(function (global) {
  'use strict';

  const ENEMY_TYPES = {
    basic:    { id: 'basic',    name: 'Neon Orb',      hp: 42,  speed: 68,  reward: 12, color: '#ec4899', radius: 11, armor: 0,   shield: 0,  regen: 0, flying: false, split: false },
    fast:     { id: 'fast',     name: 'Volt Runner',   hp: 30,  speed: 120, reward: 14, color: '#facc15', radius: 9,  armor: 0,   shield: 0,  regen: 0, flying: false, split: false },
    armored:  { id: 'armored',  name: 'Iron Core',     hp: 95,  speed: 50,  reward: 22, color: '#94a3b8', radius: 13, armor: 0.35,shield: 0,  regen: 0, flying: false, split: false },
    shielded: { id: 'shielded', name: 'Aegis Spark',   hp: 60,  speed: 64,  reward: 24, color: '#38bdf8', radius: 12, armor: 0,   shield: 45, regen: 0, flying: false, split: false },
    regen:    { id: 'regen',    name: 'Bio Pulse',     hp: 75,  speed: 60,  reward: 25, color: '#22c55e', radius: 12, armor: 0,   shield: 0,  regen: 6, flying: false, split: false },
    flying:   { id: 'flying',   name: 'Aero Drone',    hp: 58,  speed: 95,  reward: 24, color: '#a855f7', radius: 11, armor: 0,   shield: 0,  regen: 0, flying: true,  split: false },
    splitter: { id: 'splitter', name: 'Prism Cluster', hp: 85,  speed: 56,  reward: 26, color: '#f97316', radius: 14, armor: 0,   shield: 0,  regen: 0, flying: false, split: true },
    boss:     { id: 'boss',     name: 'Omega Core',    hp: 680, speed: 36,  reward: 200,color: '#ef4444', radius: 22, armor: 0.25,shield: 180,regen: 4, flying: false, split: false }
  };

  global.NEON_POP_ENEMIES = ENEMY_TYPES;
})(window);
