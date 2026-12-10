(function (global) {
  'use strict';

  const COLS = 11;
  const ROWS = 14;
  const RADIUS = 20;
  const ROW_HEIGHT = RADIUS * Math.sqrt(3); // ~34.64

  function createGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function isOddRow(r) {
    return r % 2 === 1;
  }

  function maxColsForRow(r) {
    return isOddRow(r) ? COLS - 1 : COLS;
  }

  function cellToWorld(r, c, offsetX, offsetY) {
    const x = (offsetX || 0) + RADIUS + c * RADIUS * 2 + (isOddRow(r) ? RADIUS : 0);
    const y = (offsetY || 0) + RADIUS + r * ROW_HEIGHT;
    return { x, y };
  }

  function getNeighbors(r, c) {
    const odd = isOddRow(r);
    const dirs = odd
      ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
      : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
    const out = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < maxColsForRow(nr)) {
        out.push({ r: nr, c: nc });
      }
    }
    return out;
  }

  function findBestAttachCell(grid, wx, wy, offsetX, offsetY) {
    let best = null;
    let bestDist = Infinity;

    for (let r = 0; r < ROWS; r++) {
      const cols = maxColsForRow(r);
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] !== null) continue;
        // Must be ceiling row or adjacent to an occupied bubble
        const hasSupport = r === 0 || getNeighbors(r, c).some((n) => grid[n.r][n.c] !== null);
        if (!hasSupport) continue;
        const pos = cellToWorld(r, c, offsetX, offsetY);
        const d = Math.hypot(wx - pos.x, wy - pos.y);
        if (d < bestDist) {
          bestDist = d;
          best = { r, c, x: pos.x, y: pos.y };
        }
      }
    }
    return best;
  }

  function getActiveColors(grid) {
    const set = new Set();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxColsForRow(r); c++) {
        const b = grid[r][c];
        if (b && b.color && !b.special) set.add(b.color);
      }
    }
    return Array.from(set);
  }

  function countBubbles(grid) {
    let count = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < maxColsForRow(r); c++) {
        if (grid[r][c]) count += 1;
      }
    }
    return count;
  }

  global.NEON_BUBBLE_GRID = {
    COLS,
    ROWS,
    RADIUS,
    ROW_HEIGHT,
    createGrid,
    isOddRow,
    maxColsForRow,
    cellToWorld,
    getNeighbors,
    findBestAttachCell,
    getActiveColors,
    countBubbles
  };
})(window);
