(function (global) {
  'use strict';

  const GEMS = ['ruby', 'sapphire', 'emerald', 'amber', 'amethyst', 'diamond'];

  function build30Levels() {
    const levels = [];
    for (let i = 1; i <= 30; i++) {
      const moves = Math.max(16, 26 - Math.floor(i / 4));
      const targetScore = 900 + i * 320;
      const obstacles = [];
      let obj = { type: 'score', label: `Reach ${targetScore} pts`, target: targetScore };

      if (i % 5 === 2) {
        const gem = GEMS[i % GEMS.length];
        const count = 14 + Math.floor(i * 0.7);
        obj = { type: 'collect', gem, count, label: `Collect ${count} ${gem}` };
      } else if (i % 5 === 3) {
        for (let c = 2; c <= 5; c++) {
          obstacles.push({ r: 3, c, kind: 'ice', hp: 1 });
          obstacles.push({ r: 4, c, kind: 'ice', hp: 1 });
        }
        obj = { type: 'ice', count: obstacles.length, label: `Clear ${obstacles.length} Ice tiles` };
      } else if (i % 5 === 4) {
        obstacles.push({ r: 2, c: 2, kind: 'stone', hp: 2 });
        obstacles.push({ r: 2, c: 5, kind: 'stone', hp: 2 });
        obstacles.push({ r: 5, c: 2, kind: 'stone', hp: 2 });
        obstacles.push({ r: 5, c: 5, kind: 'stone', hp: 2 });
        obj = { type: 'stone', count: obstacles.length, label: `Break ${obstacles.length} Stone blocks` };
      } else if (i % 5 === 0) {
        const keyCount = i >= 20 ? 3 : 2;
        obj = { type: 'keys', count: keyCount, label: `Drop ${keyCount} Key(s) to bottom` };
        obstacles.push({ r: 4, c: 3, kind: 'locked', hp: 1 });
        obstacles.push({ r: 4, c: 4, kind: 'locked', hp: 1 });
      }

      if (i >= 12 && i % 5 === 1) {
        obstacles.push({ r: 3, c: 1, kind: 'sticky', hp: 1 });
        obstacles.push({ r: 3, c: 6, kind: 'sticky', hp: 1 });
      }

      levels.push({
        id: i,
        name: `Crystal Stage ${i}`,
        moves,
        targetScore,
        objective: obj,
        obstacles
      });
    }
    return levels;
  }

  global.NEON_MATCH3_GEMS = GEMS;
  global.NEON_MATCH3_LEVELS = build30Levels();
})(window);
