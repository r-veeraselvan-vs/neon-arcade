(function (global) {
  'use strict';

  const MAPS = [
    {
      id: 'cyber_jungle',
      name: 'Cyber Jungle',
      bg: '#071a16',
      grid: 'rgba(34, 197, 94, 0.08)',
      wallColor: '#1e3a34',
      wallStroke: '#22c55e',
      bushColor: 'rgba(16, 185, 129, 0.38)',
      hazardColor: 'rgba(6, 182, 212, 0.3)',
      size: 2000,
      walls: [
        { x: 420, y: 420, w: 180, h: 48 }, { x: 1400, y: 420, w: 180, h: 48 },
        { x: 420, y: 1520, w: 180, h: 48 }, { x: 1400, y: 1520, w: 180, h: 48 },
        { x: 930, y: 720, w: 140, h: 44 }, { x: 930, y: 1240, w: 140, h: 44 },
        { x: 640, y: 940, w: 48, h: 140 }, { x: 1310, y: 940, w: 48, h: 140 }
      ],
      bushes: [
        { x: 760, y: 520, r: 62 }, { x: 1240, y: 520, r: 62 },
        { x: 760, y: 1480, r: 62 }, { x: 1240, y: 1480, r: 62 },
        { x: 1000, y: 1000, r: 72 }
      ],
      hazards: [{ x: 320, y: 1000, r: 75 }, { x: 1680, y: 1000, r: 75 }]
    },
    {
      id: 'neon_ruins',
      name: 'Neon Ruins',
      bg: '#100c24',
      grid: 'rgba(168, 85, 247, 0.09)',
      wallColor: '#251a4a',
      wallStroke: '#a855f7',
      bushColor: 'rgba(139, 92, 246, 0.35)',
      hazardColor: 'rgba(236, 72, 153, 0.28)',
      size: 2000,
      walls: [
        { x: 520, y: 520, w: 160, h: 54 }, { x: 1320, y: 520, w: 160, h: 54 },
        { x: 520, y: 1420, w: 160, h: 54 }, { x: 1320, y: 1420, w: 160, h: 54 },
        { x: 920, y: 920, w: 160, h: 160 }
      ],
      bushes: [
        { x: 1000, y: 420, r: 65 }, { x: 1000, y: 1580, r: 65 },
        { x: 420, y: 1000, r: 65 }, { x: 1580, y: 1000, r: 65 }
      ],
      hazards: [{ x: 740, y: 740, r: 58 }, { x: 1260, y: 1260, r: 58 }]
    },
    {
      id: 'lava_crater',
      name: 'Lava Crater',
      bg: '#1f0b0e',
      grid: 'rgba(249, 115, 22, 0.08)',
      wallColor: '#3b1518',
      wallStroke: '#f97316',
      bushColor: 'rgba(245, 158, 11, 0.3)',
      hazardColor: 'rgba(239, 68, 68, 0.35)',
      size: 2000,
      walls: [
        { x: 600, y: 600, w: 150, h: 48 }, { x: 1250, y: 600, w: 150, h: 48 },
        { x: 600, y: 1350, w: 150, h: 48 }, { x: 1250, y: 1350, w: 150, h: 48 }
      ],
      bushes: [{ x: 1000, y: 700, r: 60 }, { x: 1000, y: 1300, r: 60 }],
      hazards: [{ x: 1000, y: 1000, r: 90 }, { x: 400, y: 400, r: 65 }, { x: 1600, y: 1600, r: 65 }]
    },
    {
      id: 'frost_basin',
      name: 'Frost Basin',
      bg: '#07172b',
      grid: 'rgba(56, 189, 248, 0.08)',
      wallColor: '#123152',
      wallStroke: '#38bdf8',
      bushColor: 'rgba(125, 211, 252, 0.32)',
      hazardColor: 'rgba(0, 243, 255, 0.25)',
      size: 2000,
      walls: [
        { x: 460, y: 920, w: 60, h: 180 }, { x: 1480, y: 920, w: 60, h: 180 },
        { x: 910, y: 460, w: 180, h: 60 }, { x: 910, y: 1480, w: 180, h: 60 }
      ],
      bushes: [
        { x: 650, y: 650, r: 60 }, { x: 1350, y: 650, r: 60 },
        { x: 650, y: 1350, r: 60 }, { x: 1350, y: 1350, r: 60 }
      ],
      hazards: [{ x: 1000, y: 1000, r: 75 }]
    },
    {
      id: 'omega_dome',
      name: 'Omega Dome',
      bg: '#080c21',
      grid: 'rgba(0, 243, 255, 0.09)',
      wallColor: '#17234d',
      wallStroke: '#00f3ff',
      bushColor: 'rgba(236, 72, 153, 0.32)',
      hazardColor: 'rgba(250, 204, 21, 0.25)',
      size: 2000,
      walls: [
        { x: 700, y: 700, w: 120, h: 44 }, { x: 1180, y: 700, w: 120, h: 44 },
        { x: 700, y: 1256, w: 120, h: 44 }, { x: 1180, y: 1256, w: 120, h: 44 },
        { x: 420, y: 420, w: 80, h: 80 }, { x: 1500, y: 1500, w: 80, h: 80 }
      ],
      bushes: [
        { x: 1000, y: 1000, r: 68 },
        { x: 520, y: 1000, r: 58 }, { x: 1480, y: 1000, r: 58 }
      ],
      hazards: [{ x: 1000, y: 500, r: 60 }, { x: 1000, y: 1500, r: 60 }]
    }
  ];

  global.NEON_WILD_ARENA_MAPS = { MAPS };
})(window);
