(function (global) {
  'use strict';

  const TARGET_TYPES = [
    { id: 'wooden',   name: 'Wooden Core',       color: '#d97706', rim: '#f59e0b', core: '#78350f', radius: 68, pattern: 'cw',       baseSpeed: 1.5 },
    { id: 'crystal',  name: 'Crystal Sphere',    color: '#38bdf8', rim: '#00f3ff', core: '#0369a1', radius: 66, pattern: 'ccw',      baseSpeed: 1.8 },
    { id: 'metal',    name: 'Metal Reactor',     color: '#94a3b8', rim: '#e2e8f0', core: '#334155', radius: 70, pattern: 'stopgo',   baseSpeed: 2.1 },
    { id: 'frozen',   name: 'Frozen Core',       color: '#7dd3fc', rim: '#e0f2fe', core: '#0284c7', radius: 68, pattern: 'decel',    baseSpeed: 2.2 },
    { id: 'lava',     name: 'Lava Wheel',        color: '#f97316', rim: '#ef4444', core: '#7c2d12', radius: 70, pattern: 'reverse',  baseSpeed: 2.3 },
    { id: 'planet',   name: 'Energy Planet',     color: '#a855f7', rim: '#ec4899', core: '#4c1d95', radius: 72, pattern: 'accel',    baseSpeed: 2.4 },
    { id: 'armoured', name: 'Armoured Boss Core',color: '#ef4444', rim: '#facc15', core: '#450a0a', radius: 76, pattern: 'irregular',baseSpeed: 2.6 },
    { id: 'multiring',name: 'Multi-Ring Target', color: '#22c55e', rim: '#00f3ff', core: '#14532d', radius: 68, pattern: 'multiring',baseSpeed: 2.2, hasRing: true }
  ];

  const BOSS_TARGETS = [
    { id: 'boss_guardian', name: 'Cyber Guardian',    color: '#ff2a85', rim: '#00f3ff', core: '#4a044e', radius: 78, hits: 10, phases: ['cw', 'reverse'],           reward: 500 },
    { id: 'boss_cryo',     name: 'Cryo Reactor',      color: '#38bdf8', rim: '#ffffff', core: '#0c4a6e', radius: 80, hits: 12, phases: ['stopgo', 'ccw'],           reward: 700 },
    { id: 'boss_inferno',  name: 'Inferno Turbine',   color: '#f97316', rim: '#facc15', core: '#7c2d12', radius: 80, hits: 14, phases: ['accel', 'irregular'],      reward: 900 },
    { id: 'boss_nebula',   name: 'Nebula Nexus',      color: '#a855f7', rim: '#e879f9', core: '#3b0764', radius: 82, hits: 16, phases: ['multiring', 'reverse'],    reward: 1200, hasRing: true },
    { id: 'boss_omega',    name: 'Omega Overlord',    color: '#ef4444', rim: '#00f3ff', core: '#18181b', radius: 84, hits: 18, phases: ['irregular', 'multiring'],  reward: 1500, hasRing: true }
  ];

  const BLADE_SKINS = [
    { id: 'neon',      name: 'Neon Blade',      color: '#00f3ff', accent: '#ffffff', cost: 0 },
    { id: 'crystal',   name: 'Crystal Blade',   color: '#38bdf8', accent: '#e0f2fe', cost: 60 },
    { id: 'plasma',    name: 'Plasma Blade',    color: '#ff2a85', accent: '#fda4af', cost: 120 },
    { id: 'shadow',    name: 'Shadow Blade',    color: '#a855f7', accent: '#e879f9', cost: 200 },
    { id: 'lightning', name: 'Lightning Blade', color: '#facc15', accent: '#fef08a', cost: 300 },
    { id: 'golden',    name: 'Golden Blade',    color: '#fbbf24', accent: '#ffffff', cost: 450 },
    { id: 'cosmic',    name: 'Cosmic Blade',    color: '#22c55e', accent: '#00f3ff', cost: 650 }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_hit',   name: 'First Strike',    desc: 'Embed your first energy blade.',     check: (s) => s.totalHits >= 1 },
    { id: 'stage_5',     name: 'Boss Challenger', desc: 'Reach Stage 5.',                     check: (s) => s.highestStage >= 5 },
    { id: 'hits_100',    name: 'Precision Master',desc: 'Land 100 total blade hits.',         check: (s) => s.totalHits >= 100 },
    { id: 'score_2500',  name: 'Neon Champion',   desc: 'Reach 2,500+ points in one run.',    check: (s) => s.bestScore >= 2500 }
  ];

  global.NEON_KNIFE_DATA = {
    TARGET_TYPES,
    BOSS_TARGETS,
    BLADE_SKINS,
    ACHIEVEMENTS
  };
})(window);
