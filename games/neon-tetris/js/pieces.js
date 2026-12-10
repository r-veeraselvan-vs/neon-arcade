(function (global) {
  'use strict';

  const SHAPES = {
    I: {
      color: '#00f3ff',
      glow: '#38bdf8',
      matrix: [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ]
    },
    O: {
      color: '#facc15',
      glow: '#fef08a',
      matrix: [
        [1, 1],
        [1, 1]
      ]
    },
    T: {
      color: '#a855f7',
      glow: '#e879f9',
      matrix: [
        [0, 1, 0],
        [1, 1, 1],
        [0, 0, 0]
      ]
    },
    S: {
      color: '#22c55e',
      glow: '#4ade80',
      matrix: [
        [0, 1, 1],
        [1, 1, 0],
        [0, 0, 0]
      ]
    },
    Z: {
      color: '#ff2a85',
      glow: '#fb7185',
      matrix: [
        [1, 1, 0],
        [0, 1, 1],
        [0, 0, 0]
      ]
    },
    J: {
      color: '#3b82f6',
      glow: '#60a5fa',
      matrix: [
        [1, 0, 0],
        [1, 1, 1],
        [0, 0, 0]
      ]
    },
    L: {
      color: '#f97316',
      glow: '#fdba74',
      matrix: [
        [0, 0, 1],
        [1, 1, 1],
        [0, 0, 0]
      ]
    }
  };

  const TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

  function cloneMatrix(m) {
    return m.map((row) => row.slice());
  }

  function rotateMatrix(matrix, dir) {
    const n = matrix.length;
    const res = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (dir > 0) res[c][n - 1 - r] = matrix[r][c];
        else res[n - 1 - c][r] = matrix[r][c];
      }
    }
    return res;
  }

  // Standard wall-kick offsets
  function getWallKicks(type, dir) {
    if (type === 'O') return [[0, 0]];
    if (type === 'I') {
      return dir > 0
        ? [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]]
        : [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]];
    }
    return dir > 0
      ? [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]
      : [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]];
  }

  function createBagGenerator() {
    let bag = [];
    function refill() {
      const next = TYPES.slice();
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = next[i];
        next[i] = next[j];
        next[j] = tmp;
      }
      bag.push(...next);
    }
    function nextType() {
      if (bag.length < 7) refill();
      return bag.shift();
    }
    function peek(count) {
      while (bag.length < count) refill();
      return bag.slice(0, count);
    }
    function reset() {
      bag = [];
      refill();
    }
    refill();
    return { nextType, peek, reset };
  }

  function spawnPiece(type) {
    const def = SHAPES[type];
    const matrix = cloneMatrix(def.matrix);
    const x = Math.floor((10 - matrix[0].length) / 2);
    const y = type === 'I' ? -1 : 0;
    return {
      type,
      color: def.color,
      glow: def.glow,
      matrix,
      x,
      y
    };
  }

  global.NEON_TETRIS_PIECES = {
    SHAPES,
    TYPES,
    cloneMatrix,
    rotateMatrix,
    getWallKicks,
    createBagGenerator,
    spawnPiece
  };
})(window);
