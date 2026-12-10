(function (global) {
  'use strict';

  function createStage(stageNum, data) {
    const isBoss = stageNum % 5 === 0;
    const speedMult = 1 + Math.min(1.4, (stageNum - 1) * 0.065);

    if (isBoss) {
      const bossIdx = (Math.floor(stageNum / 5) - 1) % data.BOSS_TARGETS.length;
      const boss = data.BOSS_TARGETS[bossIdx];
      return {
        stageNum,
        isBoss: true,
        stageType: 'boss',
        target: boss,
        bladesRequired: boss.hits,
        baseSpeed: 2.0 * speedMult,
        pattern: boss.phases[0],
        phases: boss.phases,
        hasRing: Boolean(boss.hasRing),
        ringGaps: boss.hasRing ? [{ center: 0, halfWidth: 0.72 }, { center: Math.PI, halfWidth: 0.72 }] : [],
        moving: stageNum >= 10,
        preEmbedded: [0, Math.PI],
        hazards: [Math.PI * 0.5],
        coins: [Math.PI * 1.5]
      };
    }

    const tIdx = (stageNum - 1) % data.TARGET_TYPES.length;
    const target = data.TARGET_TYPES[tIdx];
    const bladesRequired = Math.min(14, 6 + Math.floor(stageNum * 0.65));

    let stageType = 'standard';
    if (target.hasRing) stageType = 'multiring';
    else if (stageNum % 4 === 3) stageType = 'moving';
    else if (stageNum % 3 === 0) stageType = 'precision';

    const preCount = stageType === 'precision' ? Math.min(4, 1 + Math.floor(stageNum / 4)) : (stageNum > 2 ? 1 : 0);
    const preEmbedded = [];
    for (let i = 0; i < preCount; i++) {
      preEmbedded.push((i * Math.PI * 2) / Math.max(2, preCount + 1));
    }

    const hazards = stageNum >= 4 && stageType !== 'multiring' ? [Math.PI * 0.75] : [];
    const coins = [Math.PI * 1.25];

    return {
      stageNum,
      isBoss: false,
      stageType,
      target,
      bladesRequired,
      baseSpeed: target.baseSpeed * speedMult,
      pattern: target.pattern,
      phases: [target.pattern],
      hasRing: Boolean(target.hasRing),
      ringGaps: target.hasRing ? [{ center: 0, halfWidth: 0.78 }, { center: Math.PI, halfWidth: 0.78 }] : [],
      moving: stageType === 'moving',
      preEmbedded,
      hazards,
      coins
    };
  }

  global.NEON_KNIFE_STAGES = { createStage };
})(window);
