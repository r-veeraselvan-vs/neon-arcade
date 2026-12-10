(function (global) {
  'use strict';

  const FRUITS = [
    { id: 'apple',       name: 'Neon Apple',          color: '#ff2a5f', inner: '#ff9eb5', rind: '#ff5c8a', points: 10, radius: 34, shape: 'apple' },
    { id: 'orange',      name: 'Plasma Orange',       color: '#ff8c00', inner: '#ffd166', rind: '#ffaa33', points: 12, radius: 33, shape: 'orange' },
    { id: 'watermelon',  name: 'Crystal Watermelon',  color: '#00e676', inner: '#ff2a85', rind: '#00f3ff', points: 18, radius: 42, shape: 'watermelon' },
    { id: 'banana',      name: 'Electric Banana',     color: '#facc15', inner: '#fef08a', rind: '#eab308', points: 14, radius: 32, shape: 'banana' },
    { id: 'pineapple',   name: 'Cosmic Pineapple',    color: '#a855f7', inner: '#fde047', rind: '#c084fc', points: 20, radius: 38, shape: 'pineapple' },
    { id: 'strawberry',  name: 'Ruby Strawberry',     color: '#ef4444', inner: '#fda4af', rind: '#f43f5e', points: 15, radius: 29, shape: 'strawberry' },
    { id: 'kiwi',        name: 'Energy Kiwi',         color: '#22c55e', inner: '#bef264', rind: '#84cc16', points: 16, radius: 30, shape: 'kiwi' },
    { id: 'dragonfruit', name: 'Galaxy Dragon Fruit', color: '#ec4899', inner: '#f8fafc', rind: '#38bdf8', points: 25, radius: 36, shape: 'dragonfruit' }
  ];

  const SPECIALS = [
    { id: 'bomb',    name: 'Cyber Bomb',    color: '#1e293b', inner: '#ef4444', rind: '#ff3355', points: 0,   radius: 34, isBomb: true },
    { id: 'golden',  name: 'Golden Fruit',  color: '#fbbf24', inner: '#fef08a', rind: '#ffffff', points: 75,  radius: 35, special: 'golden' },
    { id: 'frozen',  name: 'Frozen Fruit',  color: '#38bdf8', inner: '#e0f2fe', rind: '#7dd3fc', points: 45,  radius: 37, special: 'frozen', hp: 2 },
    { id: 'energy',  name: 'Energy Fruit',  color: '#00f3ff', inner: '#a5f3fc', rind: '#22d3ee', points: 35,  radius: 34, special: 'energy' },
    { id: 'rainbow', name: 'Rainbow Fruit', color: '#e879f9', inner: '#fdf4ff', rind: '#facc15', points: 100, radius: 36, special: 'rainbow' }
  ];

  const GAME_MODES = [
    { id: 'classic',   name: 'Classic',   desc: '3 lives. Bombs end the run!', lives: 3,  duration: 0,  bombs: true },
    { id: 'arcade',    name: 'Arcade',    desc: '60s timed rush. Bombs -20 pts.', lives: 0,  duration: 60, bombs: true },
    { id: 'zen',       name: 'Zen',       desc: '90s relaxed slicing. No bombs.', lives: 0,  duration: 90, bombs: false },
    { id: 'survival',  name: 'Survival',  desc: '1 life. Accelerating waves!',   lives: 1,  duration: 0,  bombs: true },
    { id: 'challenge', name: 'Challenge', desc: 'Hit target score in 45s.',      lives: 3,  duration: 45, bombs: true, targetScore: 500 }
  ];

  const BLADES = [
    { id: 'cyan',    name: 'Cyan Plasma',    color: '#00f3ff', glow: '#38bdf8', cost: 0 },
    { id: 'crimson', name: 'Crimson Laser',  color: '#ff2a85', glow: '#fb7185', cost: 150 },
    { id: 'solar',   name: 'Solar Flare',    color: '#facc15', glow: '#f97316', cost: 350 },
    { id: 'emerald', name: 'Emerald Pulse',  color: '#22c55e', glow: '#4ade80', cost: 600 },
    { id: 'galaxy',  name: 'Galaxy Edge',    color: '#a855f7', glow: '#e879f9', cost: 1000 }
  ];

  const THEMES = [
    { id: 'cyber',   name: 'Cyber Grid',     bgTop: '#060919', bgBot: '#0f1636', grid: 'rgba(0, 243, 255, 0.08)' },
    { id: 'synth',   name: 'Synthwave Dusk', bgTop: '#190624', bgBot: '#2b0b3f', grid: 'rgba(255, 42, 133, 0.09)' },
    { id: 'emerald', name: 'Matrix Core',    bgTop: '#041712', bgBot: '#092b20', grid: 'rgba(34, 197, 94, 0.08)' }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_slice', name: 'First Blood',     desc: 'Slice your first neon fruit.',       check: (s) => s.totalSliced >= 1 },
    { id: 'combo_5',     name: 'Blade Master',    desc: 'Land a 5x combo in one slash.',      check: (s) => s.highestCombo >= 5 },
    { id: 'slice_100',   name: 'Juice Factory',   desc: 'Slice 100 total fruits.',            check: (s) => s.totalSliced >= 100 },
    { id: 'score_500',   name: 'Neon Legend',     desc: 'Score 500+ points in a single run.', check: (s) => Object.values(s.bestScores).some((v) => v >= 500) }
  ];

  global.NEON_FRUIT_DATA = {
    FRUITS,
    SPECIALS,
    GAME_MODES,
    BLADES,
    THEMES,
    ACHIEVEMENTS
  };
})(window);
