(function (global) {
  'use strict';

  const WORLDS = [
    { id: 0, name: 'Neon Valley', bgTop: '#07162a', bgBot: '#040714', accent: '#22c55e', ground: '#0f2d38' },
    { id: 1, name: 'Crystal Factory', bgTop: '#161138', bgBot: '#050714', accent: '#38bdf8', ground: '#1a1b46' },
    { id: 2, name: 'Frozen Reactor', bgTop: '#0b223d', bgBot: '#050a18', accent: '#00f3ff', ground: '#133152' },
    { id: 3, name: 'Metal Fortress', bgTop: '#240b1e', bgBot: '#07040d', accent: '#ef4444', ground: '#2a1628' }
  ];

  const MATERIALS = {
    wood:   { hp: 55,  mass: 1.0, color: '#d97706', points: 50,  friction: 0.82 },
    glass:  { hp: 30,  mass: 0.7, color: '#38bdf8', points: 75,  friction: 0.65 },
    stone:  { hp: 115, mass: 2.2, color: '#94a3b8', points: 100, friction: 0.90 },
    metal:  { hp: 170, mass: 3.0, color: '#64748b', points: 150, friction: 0.88 },
    energy: { hp: 35,  mass: 1.1, color: '#ec4899', points: 120, explosive: true, friction: 0.8 },
    ice:    { hp: 40,  mass: 0.9, color: '#7dd3fc', points: 80,  friction: 0.35 }
  };

  function makeTower(baseX, groundY, cols, floors, matA, matB, enemyList, barrelCount = 0) {
    const blocks = [];
    const colGap = 64;
    const pillarH = 68;
    const beamH = 18;

    for (let f = 0; f < floors; f++) {
      const floorY = groundY - f * (pillarH + beamH);
      for (let c = 0; c < cols; c++) {
        const px = baseX + c * colGap;
        blocks.push({ x: px, y: floorY - pillarH / 2, w: 18, h: pillarH, material: f % 2 === 0 ? matA : matB });
        if (c < cols - 1) {
          blocks.push({
            x: px + colGap / 2,
            y: floorY - pillarH - beamH / 2,
            w: colGap + 18,
            h: beamH,
            material: f % 2 === 0 ? matB : matA
          });
        }
      }
    }

    for (let b = 0; b < barrelCount; b++) {
      blocks.push({
        x: baseX + 32 + b * colGap,
        y: groundY - 20,
        w: 28,
        h: 36,
        material: 'energy'
      });
    }

    return { blocks, enemies: enemyList };
  }

  function build40Levels() {
    const levels = [];
    const charPool = ['spark', 'thunder', 'nova', 'frost', 'plasma', 'titan'];

    for (let w = 0; w < 4; w++) {
      for (let s = 0; s < 10; s++) {
        const id = w * 10 + s + 1;
        const isBoss = s === 9;
        const groundY = 500;
        const cols = isBoss ? 4 : Math.min(4, 2 + Math.floor(s / 3));
        const floors = isBoss ? 2 : 1 + (s % 3);
        const matA = w === 0 ? 'wood' : w === 1 ? 'glass' : w === 2 ? 'ice' : 'stone';
        const matB = w === 0 ? 'glass' : w === 1 ? 'wood' : w === 2 ? 'stone' : 'metal';
        const baseX = 690 + (s % 2) * 35;

        const enemies = [];
        if (isBoss) {
          enemies.push({ x: baseX + 95, y: groundY - 34, type: 'boss', hp: 160 + w * 50, r: 30 });
          enemies.push({ x: baseX + 32, y: groundY - 108, type: 'shield', hp: 70, r: 18 });
        } else {
          const eCount = Math.min(4, 1 + Math.floor(s / 3) + (w > 1 ? 1 : 0));
          for (let e = 0; e < eCount; e++) {
            const eTypes = ['basic', 'shield', 'heavy', 'flying', 'explosive'];
            const eType = eTypes[(id + e) % (w >= 2 ? 5 : 4)];
            const ex = baseX + 32 + (e % Math.max(1, cols - 1)) * 64;
            const ey = eType === 'flying' ? 250 + (e % 2) * 50 : groundY - 22 - (e >= cols - 1 ? 86 : 0);
            enemies.push({
              x: ex,
              y: ey,
              type: eType,
              hp: eType === 'heavy' ? 95 : eType === 'shield' ? 75 : 45,
              r: eType === 'heavy' ? 22 : 18
            });
          }
        }

        const tower = makeTower(baseX, groundY, cols, floors, matA, matB, enemies, w >= 1 && s % 2 === 1 ? 1 : 0);

        const zones = [];
        if (w === 2 && s >= 3) zones.push({ type: 'wind', x: 460, y: 120, w: 180, h: 320, forceX: -95 });
        if (w === 3 && s >= 4) zones.push({ type: 'gravity', x: 520, y: 80, w: 220, h: 240, mult: 0.6 });

        const platforms = [];
        if (w === 1 && s >= 2) {
          platforms.push({ x: 520, y: 360, w: 110, h: 16, minX: 480, maxX: 600, vx: 65, bouncy: s % 2 === 0 });
        }

        const bonusTargets = [{ x: baseX + 32, y: 175, r: 16 }];
        const projectiles = [];
        const projCount = isBoss ? 5 : 4;
        for (let p = 0; p < projCount; p++) {
          projectiles.push(charPool[(id + p) % charPool.length]);
        }

        levels.push({
          id,
          worldIdx: w,
          stage: s + 1,
          name: `${WORLDS[w].name} ${s + 1}`,
          isBoss,
          groundY,
          projectiles,
          blocks: tower.blocks,
          enemies: tower.enemies,
          zones,
          platforms,
          bonusTargets,
          starThresholds: [1200, 2200, 3200]
        });
      }
    }
    return levels;
  }

  global.NEON_SLINGSHOT_WORLDS = WORLDS;
  global.NEON_SLINGSHOT_MATERIALS = MATERIALS;
  global.NEON_SLINGSHOT_LEVELS = build40Levels();
})(window);
