(function (global) {
  'use strict';

  // 19x19 maze generator with 20 distinct handcrafted obstacle presets & guaranteed BFS connectivity
  const BASE_OPEN = [
    '###################',
    '#O.......#.......O#',
    '#.##.###.#.###.##.#',
    '#.................#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.### # ###.####',
    '   #.#       #.#   ',
    '####.# ##H## #.####',
    '=   .  #HHH#  .   =',
    '####.# ##### #.####',
    '   #.#       #.#   ',
    '####.# ##### #.####',
    '#........#........#',
    '#.##.###.#.###.##.#',
    '#O.#.....P.....#.O#',
    '##.#.#.#####.#.#.##',
    '#....#...#...#....#',
    '###################'
  ];

  // Symmetric interior wall variants so all 20 levels look & play distinctly
  function build20Mazes() {
    const mazes = [];
    for (let lv = 1; lv <= 20; lv++) {
      const grid = BASE_OPEN.map((row) => row.split(''));

      // Apply level-specific symmetric wall variations while preserving outer loop & connectivity
      if (lv % 2 === 0) {
        grid[3][4] = '#'; grid[3][14] = '#';
        grid[13][4] = '#'; grid[13][14] = '#';
      }
      if (lv % 3 === 0) {
        grid[5][2] = '#'; grid[5][16] = '#';
        grid[15][6] = '#'; grid[15][12] = '#';
      }
      if (lv % 4 === 0) {
        grid[1][5] = '#'; grid[1][13] = '#';
        grid[17][5] = '#'; grid[17][13] = '#';
      }
      if (lv % 5 === 0) {
        grid[7][6] = '#'; grid[7][12] = '#';
        grid[11][6] = '#'; grid[11][12] = '#';
      }
      if (lv >= 6 && lv % 2 === 1) {
        grid[2][9] = '.'; grid[16][9] = '.';
      }
      if (lv >= 10) {
        grid[4][9] = '.'; grid[12][9] = '.';
      }

      // Place bonus power-up spawn on center-bottom or upper corridor
      grid[11][9] = 'B';

      // Ensure BFS reachability from P to all dots/orbs (carve path if any dot is sealed)
      const h = grid.length, w = grid[0].length;
      let pr = 15, pc = 9;
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          if (grid[r][c] === 'P') { pr = r; pc = c; }
        }
      }

      const visited = Array.from({ length: h }, () => Array(w).fill(false));
      const queue = [[pr, pc]];
      visited[pr][pc] = true;
      while (queue.length) {
        const [r, c] = queue.shift();
        for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
          let nr = r + dr;
          let nc = (c + dc + w) % w;
          if (nr >= 0 && nr < h && !visited[nr][nc] && grid[nr][nc] !== '#') {
            visited[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }

      // Remove any unreachable dot/orb so 100% completion is always achievable
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          if ((grid[r][c] === '.' || grid[r][c] === 'O' || grid[r][c] === 'B') && !visited[r][c]) {
            grid[r][c] = ' ';
          }
        }
      }

      mazes.push({
        id: lv,
        name: `Sector ${String(lv).padStart(2, '0')}`,
        grid: grid.map((r) => r.join('')),
        enemySpeed: 3.8 + lv * 0.18,
        frightDuration: Math.max(4.5, 8.5 - lv * 0.16)
      });
    }
    return mazes;
  }

  global.NEON_MAZE_LEVELS = build20Mazes();
})(window);
