(function (global) {
  'use strict';

  const WORLDS = [
    { id: 0, name: 'Cyber Forest', bgTop: '#061a24', bgBot: '#040914', accent: '#22c55e', platform: '#00f3ff', bossName: 'Mecha-Stag Sentinel' },
    { id: 1, name: 'Lava Reactor', bgTop: '#2a0b0e', bgBot: '#0c0508', accent: '#f97316', platform: '#ef4444', bossName: 'Pyro-Core Titan' },
    { id: 2, name: 'Frozen Neon City', bgTop: '#0b1838', bgBot: '#050816', accent: '#38bdf8', platform: '#a855f7', bossName: 'Cryo-Drone Overlord' },
    { id: 3, name: 'Alien Core', bgTop: '#240836', bgBot: '#070412', accent: '#ec4899', platform: '#a3e635', bossName: 'Xeno-Singularity' }
  ];

  const POWERUP_TYPES = ['speed', 'doubleCoins', 'shield', 'heal', 'invincible', 'powerAttack'];

  function makeSeededRng(seed) {
    let h = seed >>> 0;
    return function () {
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildLevels() {
    const levels = [];
    for (let w = 0; w < 4; w++) {
      for (let s = 0; s < 5; s++) {
        const id = w * 5 + s + 1;
        const isBoss = s === 4;
        const rng = makeSeededRng(id * 9973 + 1337);
        const width = isBoss ? 1500 : 2400 + s * 280;
        const groundY = 440;

        const platforms = [];
        const movingPlatforms = [];
        const breakables = [];
        const hazards = [];
        const coins = [];
        const powerups = [];
        const enemies = [];

        // Starting safe platform
        platforms.push({ x: 0, y: groundY, w: 360, h: 60 });

        if (isBoss) {
          // Boss arena layout
          platforms.push({ x: 360, y: groundY, w: width - 360, h: 60 });
          platforms.push({ x: 220, y: 340, w: 180, h: 18 });
          platforms.push({ x: 640, y: 290, w: 220, h: 18 });
          platforms.push({ x: 1080, y: 340, w: 180, h: 18 });
          powerups.push({ x: 750, y: 255, type: 'heal' });
          powerups.push({ x: 310, y: 305, type: 'powerAttack' });
          coins.push({ x: 690, y: 255 }, { x: 810, y: 255 }, { x: 260, y: 305 }, { x: 1150, y: 305 });
        } else {
          let cursorX = 380;
          let prevY = groundY;
          const segments = 9 + s * 2;

          for (let k = 0; k < segments; k++) {
            const gap = 75 + Math.floor(rng() * (55 + w * 10));
            const segX = cursorX + gap;
            const segW = 170 + Math.floor(rng() * 140);
            const deltaY = Math.floor((rng() - 0.5) * 110);
            const segY = Math.max(220, Math.min(440, prevY + deltaY));

            if (k % 4 === 2) {
              movingPlatforms.push({
                x: segX,
                y: segY,
                w: 130,
                h: 18,
                minX: segX - 35,
                maxX: segX + 65,
                vx: (70 + w * 20) * (rng() < 0.5 ? 1 : -1)
              });
            } else {
              platforms.push({ x: segX, y: segY, w: segW, h: 24 });
            }

            // Coins on segment
            for (let c = 0; c < 3; c++) {
              coins.push({ x: segX + 35 + c * 40, y: segY - 32 });
            }

            // Breakable blocks & hidden bonus cache
            if (k % 3 === 1) {
              const bx = segX + 40;
              const by = segY - 95;
              breakables.push({ x: bx, y: by, w: 36, h: 36, hp: 1 });
              breakables.push({ x: bx + 40, y: by, w: 36, h: 36, hp: 1 });
              // Secret high coins above breakables
              coins.push({ x: bx + 18, y: by - 40, secret: true });
              coins.push({ x: bx + 58, y: by - 40, secret: true });
            }

            // Hazards (spikes)
            if (segW > 220 && rng() < 0.45 + w * 0.1) {
              hazards.push({ x: segX + Math.floor(segW * 0.45), y: segY - 14, w: 36, h: 14 });
            }

            // Enemies
            if (k >= 1 && rng() < 0.65 + w * 0.08) {
              const eType = k % 3 === 0 ? 'drone' : k % 2 === 0 ? 'chaser' : 'patrol';
              enemies.push({
                type: eType,
                x: segX + segW * 0.5,
                y: eType === 'drone' ? segY - 75 : segY - 28,
                minX: segX + 12,
                maxX: segX + segW - 12,
                hp: 1 + Math.floor(w / 2),
                speed: 70 + w * 22 + s * 6
              });
            }

            // Power-up
            if (k === 3 || k === 7) {
              const pType = POWERUP_TYPES[(id + k) % POWERUP_TYPES.length];
              powerups.push({ x: segX + segW * 0.5, y: segY - 42, type: pType });
            }

            cursorX = segX + segW;
            prevY = segY;
          }

          // Final exit platform
          platforms.push({ x: cursorX + 70, y: 420, w: 280, h: 80 });
        }

        const totalW = isBoss ? 1500 : (platforms[platforms.length - 1].x + platforms[platforms.length - 1].w);
        const checkpointX = Math.floor(totalW * 0.48);
        const exitX = isBoss ? 1380 : totalW - 110;

        levels.push({
          id,
          worldIdx: w,
          stage: s + 1,
          name: isBoss ? `${WORLDS[w].name} Boss` : `${WORLDS[w].name} ${s + 1}`,
          width: totalW,
          height: 520,
          isBoss,
          boss: isBoss ? {
            name: WORLDS[w].bossName,
            x: 1120,
            y: 340,
            hp: 10 + w * 5,
            maxHp: 10 + w * 5,
            speed: 95 + w * 25
          } : null,
          checkpoint: { x: checkpointX, y: 370 },
          exit: { x: exitX, y: isBoss ? 360 : 340 },
          platforms,
          movingPlatforms,
          breakables,
          hazards,
          coins,
          powerups,
          enemies
        });
      }
    }
    return levels;
  }

  global.NEON_ADVENTURE_WORLDS = WORLDS;
  global.NEON_ADVENTURE_LEVELS = buildLevels();
})(window);
