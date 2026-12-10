(function (global) {
  'use strict';

  function calculateMatchScore(result, chainCount, defApi) {
    const poppedCount = result.popped.length;
    const floatingCount = result.floating.length;
    if (poppedCount === 0 && floatingCount === 0) return 0;

    let pts = poppedCount * 15;
    if (poppedCount > 3) pts += (poppedCount - 3) * 25;
    if (chainCount > 1) pts += chainCount * 40;
    pts += floatingCount * 30;

    for (const p of result.popped) {
      if (p.bubble && p.bubble.special === defApi.SPECIALS.BONUS) pts += 50;
      else if (p.bubble && p.bubble.special) pts += 35;
    }
    return pts;
  }

  function calculateStars(score, level) {
    const th = level.starThresholds || [300, 600, 900];
    if (score >= th[2]) return 3;
    if (score >= th[1]) return 2;
    if (score >= th[0]) return 1;
    return 1;
  }

  global.NEON_BUBBLE_SCORING = {
    calculateMatchScore,
    calculateStars
  };
})(window);
