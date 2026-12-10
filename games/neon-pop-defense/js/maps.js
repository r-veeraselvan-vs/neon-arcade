(function (global) {
  'use strict';

  // 10 Original Maps (logical 800x520 coordinates, supporting single & split paths)
  const MAPS = [
    {
      id: 1,
      name: 'Cyber Switchback',
      difficulty: 'Easy',
      paths: [[{ x: 0, y: 120 }, { x: 640, y: 120 }, { x: 640, y: 260 }, { x: 160, y: 260 }, { x: 160, y: 400 }, { x: 800, y: 400 }]]
    },
    {
      id: 2,
      name: 'Twin Reactor Lanes',
      difficulty: 'Easy',
      paths: [
        [{ x: 0, y: 110 }, { x: 380, y: 110 }, { x: 380, y: 250 }, { x: 800, y: 250 }],
        [{ x: 0, y: 410 }, { x: 380, y: 410 }, { x: 380, y: 250 }, { x: 800, y: 250 }]
      ]
    },
    {
      id: 3,
      name: 'Spiral Core',
      difficulty: 'Medium',
      paths: [[{ x: 0, y: 90 }, { x: 700, y: 90 }, { x: 700, y: 430 }, { x: 120, y: 430 }, { x: 120, y: 210 }, { x: 540, y: 210 }, { x: 540, y: 320 }, { x: 800, y: 320 }]]
    },
    {
      id: 4,
      name: 'Diamond Split',
      difficulty: 'Medium',
      paths: [
        [{ x: 0, y: 260 }, { x: 220, y: 260 }, { x: 400, y: 110 }, { x: 580, y: 260 }, { x: 800, y: 260 }],
        [{ x: 0, y: 260 }, { x: 220, y: 260 }, { x: 400, y: 410 }, { x: 580, y: 260 }, { x: 800, y: 260 }]
      ]
    },
    {
      id: 5,
      name: 'Chokepoint Canyon',
      difficulty: 'Medium',
      paths: [[{ x: 0, y: 150 }, { x: 280, y: 150 }, { x: 280, y: 380 }, { x: 440, y: 380 }, { x: 440, y: 140 }, { x: 640, y: 140 }, { x: 640, y: 390 }, { x: 800, y: 390 }]]
    },
    {
      id: 6,
      name: 'Crossfire Nexus',
      difficulty: 'Medium',
      paths: [
        [{ x: 0, y: 120 }, { x: 400, y: 120 }, { x: 400, y: 400 }, { x: 800, y: 400 }],
        [{ x: 0, y: 400 }, { x: 400, y: 400 }, { x: 400, y: 120 }, { x: 800, y: 120 }]
      ]
    },
    {
      id: 7,
      name: 'Quantum Zigzag',
      difficulty: 'Hard',
      paths: [[{ x: 0, y: 440 }, { x: 180, y: 100 }, { x: 360, y: 440 }, { x: 540, y: 100 }, { x: 700, y: 440 }, { x: 800, y: 260 }]]
    },
    {
      id: 8,
      name: 'Dual Helix',
      difficulty: 'Hard',
      paths: [
        [{ x: 0, y: 100 }, { x: 260, y: 100 }, { x: 260, y: 320 }, { x: 540, y: 320 }, { x: 540, y: 120 }, { x: 800, y: 120 }],
        [{ x: 0, y: 420 }, { x: 260, y: 420 }, { x: 260, y: 200 }, { x: 540, y: 200 }, { x: 540, y: 400 }, { x: 800, y: 400 }]
      ]
    },
    {
      id: 9,
      name: 'Hyperion Loop',
      difficulty: 'Hard',
      paths: [[{ x: 0, y: 260 }, { x: 200, y: 260 }, { x: 200, y: 90 }, { x: 600, y: 90 }, { x: 600, y: 430 }, { x: 280, y: 430 }, { x: 280, y: 260 }, { x: 800, y: 260 }]]
    },
    {
      id: 10,
      name: 'Singularity Fortress',
      difficulty: 'Expert',
      paths: [
        [{ x: 0, y: 100 }, { x: 650, y: 100 }, { x: 650, y: 260 }, { x: 800, y: 260 }],
        [{ x: 0, y: 420 }, { x: 650, y: 420 }, { x: 650, y: 260 }, { x: 800, y: 260 }]
      ]
    }
  ];

  function generateWave(waveNum) {
    const groups = [];
    const count = 6 + Math.floor(waveNum * 1.4);
    const hpScale = 1 + (waveNum - 1) * 0.22;

    if (waveNum % 10 === 0) {
      groups.push({ type: 'boss', count: Math.max(1, Math.floor(waveNum / 10)), interval: 2.2, hpScale });
      groups.push({ type: 'armored', count: 5 + waveNum, interval: 0.7, hpScale });
      return groups;
    }

    groups.push({ type: waveNum < 3 ? 'basic' : waveNum % 2 === 0 ? 'fast' : 'basic', count: Math.ceil(count * 0.5), interval: Math.max(0.32, 0.85 - waveNum * 0.015), hpScale });
    if (waveNum >= 3) groups.push({ type: 'armored', count: Math.ceil(count * 0.25), interval: 0.75, hpScale });
    if (waveNum >= 5) groups.push({ type: 'shielded', count: Math.ceil(count * 0.2), interval: 0.8, hpScale });
    if (waveNum >= 7) groups.push({ type: 'regen', count: Math.ceil(count * 0.18), interval: 0.85, hpScale });
    if (waveNum >= 9) groups.push({ type: 'flying', count: Math.ceil(count * 0.2), interval: 0.65, hpScale });
    if (waveNum >= 12) groups.push({ type: 'splitter', count: Math.ceil(count * 0.18), interval: 0.9, hpScale });
    return groups;
  }

  global.NEON_POP_MAPS = MAPS;
  global.generateNeonPopWave = generateWave;
})(window);
