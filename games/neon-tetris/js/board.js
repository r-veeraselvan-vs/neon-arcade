(function (global) {
  'use strict';

  const COLS = 10;
  const ROWS = 20;

  function createGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function isValidPosition(grid, matrix, offsetX, offsetY) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const nx = offsetX + c;
        const ny = offsetY + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return false;
        if (ny >= 0 && grid[ny][nx] !== null) return false;
      }
    }
    return true;
  }

  function getGhostY(grid, piece) {
    let gy = piece.y;
    while (isValidPosition(grid, piece.matrix, piece.x, gy + 1)) {
      gy += 1;
    }
    return gy;
  }

  function lockPiece(grid, piece) {
    let toppedOut = false;
    for (let r = 0; r < piece.matrix.length; r++) {
      for (let c = 0; c < piece.matrix[r].length; c++) {
        if (!piece.matrix[r][c]) continue;
        const nx = piece.x + c;
        const ny = piece.y + r;
        if (ny < 0) {
          toppedOut = true;
        } else if (ny < ROWS && nx >= 0 && nx < COLS) {
          grid[ny][nx] = { color: piece.color, glow: piece.glow, type: piece.type };
        }
      }
    }
    return toppedOut;
  }

  function findFullLines(grid) {
    const lines = [];
    for (let r = 0; r < ROWS; r++) {
      if (grid[r].every((cell) => cell !== null)) {
        lines.push(r);
      }
    }
    return lines;
  }

  function clearLines(grid, lineIndices) {
    if (!lineIndices || !lineIndices.length) return 0;
    const set = new Set(lineIndices);
    const remaining = grid.filter((_, idx) => !set.has(idx));
    while (remaining.length < ROWS) {
      remaining.unshift(Array(COLS).fill(null));
    }
    for (let r = 0; r < ROWS; r++) {
      grid[r] = remaining[r];
    }
    return lineIndices.length;
  }

  global.NEON_TETRIS_BOARD = {
    COLS,
    ROWS,
    createGrid,
    isValidPosition,
    getGhostY,
    lockPiece,
    findFullLines,
    clearLines
  };
})(window);
