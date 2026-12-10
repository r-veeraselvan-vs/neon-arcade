(function (global) {
  'use strict';

  const CHARACTERS = [
    {
      id: 'spark',
      name: 'Spark',
      color: '#00f3ff',
      radius: 16,
      mass: 1.0,
      damageMult: 1.0,
      speedMult: 1.0,
      abilityName: 'Pulse Boost',
      desc: 'Balanced speed & damage. Press Space/Ability mid-air for a forward boost.'
    },
    {
      id: 'thunder',
      name: 'Thunder',
      color: '#facc15',
      radius: 15,
      mass: 1.15,
      damageMult: 1.45,
      speedMult: 1.15,
      abilityName: 'Volt Dash',
      desc: 'High-speed electric dash that pierces reinforced wood & glass.'
    },
    {
      id: 'nova',
      name: 'Nova',
      color: '#ec4899',
      radius: 17,
      mass: 1.1,
      damageMult: 1.1,
      speedMult: 0.98,
      abilityName: 'Nova Blast',
      desc: 'Triggers an explosive energy shockwave in mid-air.'
    },
    {
      id: 'frost',
      name: 'Frost',
      color: '#38bdf8',
      radius: 16,
      mass: 1.05,
      damageMult: 1.0,
      speedMult: 1.0,
      abilityName: 'Cryo Wave',
      desc: 'Freezes nearby enemies and weakens structural stability.'
    },
    {
      id: 'plasma',
      name: 'Plasma',
      color: '#a855f7',
      radius: 15,
      mass: 0.85,
      damageMult: 0.85,
      speedMult: 1.05,
      abilityName: 'Tri-Split',
      desc: 'Splits into 3 energy projectiles in mid-air to hit wide targets.'
    },
    {
      id: 'titan',
      name: 'Titan',
      color: '#f97316',
      radius: 22,
      mass: 2.3,
      damageMult: 1.85,
      speedMult: 0.88,
      abilityName: 'Titan Slam',
      desc: 'Heavy slam downward that crushes stone & metal blocks.'
    }
  ];

  global.NEON_SLINGSHOT_CHARS = CHARACTERS;
})(window);
