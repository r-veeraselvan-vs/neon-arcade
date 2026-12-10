(function (global) {
  'use strict';

  const TRACK_THEMES = [
    { id: 'neon_city',    name: 'Neon City',     difficulty: 'Easy',   cost: 0,   bg: '#060a1e', road: '#131b3a', border: '#00f3ff', laps: 3, shape: 'oval' },
    { id: 'cyber_desert', name: 'Cyber Desert',  difficulty: 'Easy',   cost: 0,   bg: '#1b1107', road: '#2b1e10', border: '#f97316', laps: 3, shape: 'kidney' },
    { id: 'crystal',      name: 'Crystal Valley',difficulty: 'Easy',   cost: 80,  bg: '#0c1029', road: '#1b224f', border: '#a855f7', laps: 3, shape: 'figure' },
    { id: 'space',        name: 'Space Station', difficulty: 'Medium', cost: 140, bg: '#040612', road: '#11162b', border: '#38bdf8', laps: 3, shape: 'clover' },
    { id: 'lava',         name: 'Lava Circuit',  difficulty: 'Medium', cost: 200, bg: '#1c080a', road: '#2d1114', border: '#ef4444', laps: 3, shape: 'serpent' },
    { id: 'jungle',       name: 'Jungle Runway', difficulty: 'Medium', cost: 260, bg: '#061a14', road: '#102e24', border: '#22c55e', laps: 3, shape: 'kidney' },
    { id: 'ice',          name: 'Ice Speedway',  difficulty: 'Medium', cost: 320, bg: '#071a2b', road: '#12324f', border: '#7dd3fc', laps: 3, shape: 'oval' },
    { id: 'sky',          name: 'Sky Highway',   difficulty: 'Hard',   cost: 380, bg: '#0a122e', road: '#172352', border: '#facc15', laps: 3, shape: 'clover' },
    { id: 'factory',      name: 'Robot Factory', difficulty: 'Hard',   cost: 440, bg: '#14141c', road: '#242433', border: '#fb7185', laps: 3, shape: 'serpent' },
    { id: 'carnival',     name: 'Night Carnival',difficulty: 'Hard',   cost: 520, bg: '#190826', road: '#2b1240', border: '#ff2a85', laps: 3, shape: 'figure' }
  ];

  global.NEON_KART_TRACKS = { TRACK_THEMES };
})(window);
