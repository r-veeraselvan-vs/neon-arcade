(function (global) {
  'use strict';

  const ENVIRONMENTS = [
    { id: 'temple',   name: 'Ancient Jungle Temple',   cost: 0,   skyTop: '#062018', skyBot: '#040914', track: '#0d2b24', rail: '#22c55e', pillar: '#00f3ff' },
    { id: 'caves',    name: 'Underground Crystal Caves',cost: 60,  skyTop: '#160d36', skyBot: '#050614', track: '#1c1542', rail: '#a855f7', pillar: '#38bdf8' },
    { id: 'lava',     name: 'Lava Ruins',              cost: 120, skyTop: '#2a0c0e', skyBot: '#0a0408', track: '#2d1215', rail: '#f97316', pillar: '#ef4444' },
    { id: 'frozen',   name: 'Frozen Mountain Temple',  cost: 180, skyTop: '#0b223d', skyBot: '#050a18', track: '#112a46', rail: '#38bdf8', pillar: '#e2e8f0' },
    { id: 'lostcity', name: 'Futuristic Lost City',    cost: 260, skyTop: '#1a0b38', skyBot: '#050412', track: '#15193d', rail: '#ec4899', pillar: '#facc15' }
  ];

  const CHARACTERS = [
    { id: 'kira',  name: 'Kira',  cost: 0,   color: '#00f3ff', accent: '#22c55e', desc: 'Agile neon scout with cyan energy trail.' },
    { id: 'vex',   name: 'Vex',   cost: 50,  color: '#f97316', accent: '#ef4444', desc: 'Solar ruin runner with ember visor.' },
    { id: 'lyra',  name: 'Lyra',  cost: 100, color: '#a855f7', accent: '#ec4899', desc: 'Crystal tracker with violet plasma aura.' },
    { id: 'orion', name: 'Orion', cost: 160, color: '#facc15', accent: '#38bdf8', desc: 'Golden temple sentinel.' },
    { id: 'zed',   name: 'Zed',   cost: 240, color: '#22c55e', accent: '#00f3ff', desc: 'Emerald cyber-glider.' }
  ];

  // 10 obstacle types with exact dodge rule ('jump', 'slide', 'lane')
  const OBSTACLE_TYPES = [
    { id: 'tree',    name: 'Fallen Tree',       dodge: 'jump',  color: '#d97706', height: 0.45 },
    { id: 'wall',    name: 'Ancient Stone Wall',dodge: 'lane',  color: '#94a3b8', height: 1.0 },
    { id: 'fire',    name: 'Fire Trap',         dodge: 'jump',  color: '#f97316', height: 0.4 },
    { id: 'boulder', name: 'Rolling Boulder',   dodge: 'lane',  color: '#cbd5e1', height: 0.9, movingZ: true },
    { id: 'bridge',  name: 'Broken Bridge',     dodge: 'jump',  color: '#040714', height: 0.25 },
    { id: 'spikes',  name: 'Spiked Barrier',    dodge: 'jump',  color: '#ef4444', height: 0.45 },
    { id: 'gate',    name: 'Moving Gate',       dodge: 'lane',  color: '#a855f7', height: 0.95, movingLane: true },
    { id: 'rocks',   name: 'Falling Rocks',     dodge: 'lane',  color: '#64748b', height: 0.9 },
    { id: 'water',   name: 'Water Hazard',      dodge: 'jump',  color: '#38bdf8', height: 0.25 },
    { id: 'laser',   name: 'Laser Barrier',     dodge: 'slide', color: '#ec4899', height: 0.7, high: true }
  ];

  const POWERUP_META = {
    magnet:      { label: 'MAGNET',  color: '#ec4899', duration: 9 },
    shield:      { label: 'SHIELD',  color: '#00f3ff', duration: 14 },
    speed:       { label: 'SPEED',   color: '#facc15', duration: 7 },
    doubleCoins: { label: '2X COIN', color: '#22c55e', duration: 10 },
    invincible:  { label: 'INVINC',  color: '#a855f7', duration: 6 },
    dash:        { label: 'DASH',    color: '#f97316', duration: 4 }
  };

  const MISSIONS = [
    { id: 'dist300',  name: 'Temple Sprinter', desc: 'Reach 300m in a single run.', target: 300, type: 'distance', reward: 40 },
    { id: 'coins30',  name: 'Relic Hunter',    desc: 'Collect 30 coins in one run.', target: 30,  type: 'coins',    reward: 50 },
    { id: 'near5',    name: 'Daredevil',       desc: 'Trigger 5 near-miss dodges.',  target: 5,   type: 'nearmiss', reward: 60 },
    { id: 'dist1000', name: 'Lost City Legend',desc: 'Reach 1,000m in a single run.',target: 1000,type: 'distance', reward: 120 }
  ];

  global.NEON_JUNGLE_ENVS = ENVIRONMENTS;
  global.NEON_JUNGLE_CHARS = CHARACTERS;
  global.NEON_JUNGLE_OBSTACLES = OBSTACLE_TYPES;
  global.NEON_JUNGLE_POWERUPS = POWERUP_META;
  global.NEON_JUNGLE_MISSIONS = MISSIONS;
})(window);
