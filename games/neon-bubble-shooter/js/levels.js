(function (global) {
  'use strict';

  const GAME_MODES = [
    { id: 'classic',   name: 'Classic',   desc: 'Clear all bubbles across 100 handcrafted levels.' },
    { id: 'endless',   name: 'Endless',   desc: 'Survive rising waves as long as possible.' },
    { id: 'timed',     name: 'Timed',     desc: 'Clear the formation before the 90s clock expires.' },
    { id: 'challenge', name: 'Challenge', desc: 'Hit target score & clear special cores.' },
    { id: 'precision', name: 'Precision', desc: 'Clear the board with strict limited shots.' }
  ];

  // Deterministic pseudo-random helper for reproducible 100-level layouts
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildLevels(defApi, gridApi) {
    const levels = [];
    const patterns = ['arch', 'diamond', 'chevron', 'pillars', 'wave', 'fortress', 'checker', 'crown'];

    for (let num = 1; num <= 100; num++) {
      const rng = mulberry32(num * 9973 + 17);
      const colorCount = Math.min(6, 3 + Math.floor((num - 1) / 20));
      const palette = defApi.COLORS.slice(0, colorCount).map((c) => c.id);
      const rowsUsed = Math.min(7, 4 + Math.floor((num - 1) / 25));
      const pattern = patterns[(num - 1) % patterns.length];
      const shots = Math.max(18, 42 - Math.floor(num / 6));
      const cells = [];

      for (let r = 0; r < rowsUsed; r++) {
        const cols = gridApi.maxColsForRow(r);
        for (let c = 0; c < cols; c++) {
          let include = true;
          if (pattern === 'arch' && r >= 2 && c >= 3 && c <= cols - 4) include = false;
          else if (pattern === 'diamond' && Math.abs(c - Math.floor(cols / 2)) > r + 1 && r > 0) include = false;
          else if (pattern === 'chevron' && r >= 2 && Math.abs(c - Math.floor(cols / 2)) === 1) include = false;
          else if (pattern === 'pillars' && r > 0 && c % 3 === 1) include = false;
          else if (pattern === 'checker' && r > 0 && (r + c) % 4 === 3) include = false;

          if (!include) continue;

          // Group adjacent colors slightly so every level has clear 3-match openings
          const colorIdx = Math.floor((c / 2 + r + Math.floor(rng() * 1.6)) % colorCount);
          const color = palette[colorIdx];
          let special = null;

          if (num >= 5 && r === rowsUsed - 1 && c === Math.floor(cols / 2)) {
            special = defApi.SPECIALS.BONUS;
          } else if (num >= 12 && r === 1 && c === 2) {
            special = defApi.SPECIALS.FROZEN;
          } else if (num >= 20 && r === 2 && c === cols - 3) {
            special = defApi.SPECIALS.BOMB;
          } else if (num >= 35 && r === 1 && c === Math.floor(cols / 2)) {
            special = defApi.SPECIALS.LIGHTNING;
          }

          cells.push({ r, c, color, special });
        }
      }

      levels.push({
        id: num,
        name: `Sector ${num}`,
        pattern,
        colorCount,
        palette,
        shots,
        starThresholds: [cells.length * 15, cells.length * 24, cells.length * 34],
        cells
      });
    }
    return levels;
  }

  global.NEON_BUBBLE_LEVELS = {
    GAME_MODES,
    buildLevels
  };
})(window);
