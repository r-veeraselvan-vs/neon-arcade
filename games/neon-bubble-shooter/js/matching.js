(function (global) {
  'use strict';

  function key(r, c) {
    return `${r},${c}`;
  }

  function findColorCluster(grid, gridApi, startR, startC, targetColor, specials) {
    const visited = new Set([key(startR, startC)]);
    const queue = [{ r: startR, c: startC }];
    const cluster = [{ r: startR, c: startC }];

    while (queue.length > 0) {
      const cur = queue.shift();
      const neighbors = gridApi.getNeighbors(cur.r, cur.c);
      for (const n of neighbors) {
        const k = key(n.r, n.c);
        if (visited.has(k)) continue;
        const b = grid[n.r][n.c];
        if (!b) continue;
        if (b.special === specials.BOMB) continue;
        const matchesColor =
          b.color === targetColor ||
          b.special === specials.RAINBOW ||
          b.special === specials.WILD;
        if (matchesColor) {
          visited.add(k);
          queue.push(n);
          cluster.push(n);
        }
      }
    }
    return cluster;
  }

  function findFloatingBubbles(grid, gridApi) {
    const anchored = new Set();
    const queue = [];

    for (let c = 0; c < gridApi.maxColsForRow(0); c++) {
      if (grid[0][c]) {
        anchored.add(key(0, c));
        queue.push({ r: 0, c });
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const n of gridApi.getNeighbors(cur.r, cur.c)) {
        const k = key(n.r, n.c);
        if (!anchored.has(k) && grid[n.r][n.c]) {
          anchored.add(k);
          queue.push(n);
        }
      }
    }

    const floating = [];
    for (let r = 0; r < gridApi.ROWS; r++) {
      for (let c = 0; c < gridApi.maxColsForRow(r); c++) {
        if (grid[r][c] && !anchored.has(key(r, c))) {
          floating.push({ r, c, bubble: grid[r][c] });
        }
      }
    }
    return floating;
  }

  function resolveShotAttachment(grid, gridApi, defApi, r, c, bubble) {
    const S = defApi.SPECIALS;
    const popped = [];
    const cracked = [];
    let specialTriggered = null;

    if (bubble.special === S.BOMB) {
      specialTriggered = S.BOMB;
      const targets = [{ r, c }, ...gridApi.getNeighbors(r, c)];
      for (const t of targets) {
        if (grid[t.r][t.c]) {
          popped.push({ r: t.r, c: t.c, bubble: grid[t.r][t.c] });
          grid[t.r][t.c] = null;
        }
      }
    } else if (bubble.special === S.LIGHTNING) {
      specialTriggered = S.LIGHTNING;
      for (let col = 0; col < gridApi.maxColsForRow(r); col++) {
        if (grid[r][col]) {
          popped.push({ r, c: col, bubble: grid[r][col] });
          grid[r][col] = null;
        }
      }
    } else {
      let matchColor = bubble.color;
      if (bubble.special === S.RAINBOW || bubble.special === S.WILD) {
        specialTriggered = bubble.special;
        let bestCluster = [{ r, c }];
        for (const n of gridApi.getNeighbors(r, c)) {
          const nb = grid[n.r][n.c];
          if (nb && nb.color) {
            const cl = findColorCluster(grid, gridApi, r, c, nb.color, S);
            if (cl.length > bestCluster.length) bestCluster = cl;
          }
        }
        if (bestCluster.length >= 3) {
          for (const cell of bestCluster) {
            const b = grid[cell.r][cell.c];
            if (b) {
              popped.push({ r: cell.r, c: cell.c, bubble: b });
              grid[cell.r][cell.c] = null;
            }
          }
        }
      } else {
        const cluster = findColorCluster(grid, gridApi, r, c, matchColor, S);
        if (cluster.length >= 3) {
          for (const cell of cluster) {
            const b = grid[cell.r][cell.c];
            if (!b) continue;
            if (b.special === S.FROZEN && b.hp > 1) {
              b.hp -= 1;
              cracked.push({ r: cell.r, c: cell.c, bubble: b });
            } else {
              if (b.special === S.BONUS) specialTriggered = S.BONUS;
              popped.push({ r: cell.r, c: cell.c, bubble: b });
              grid[cell.r][cell.c] = null;
            }
          }
        }
      }
    }

    const floating = popped.length > 0 ? findFloatingBubbles(grid, gridApi) : [];
    for (const f of floating) {
      grid[f.r][f.c] = null;
    }

    return {
      popped,
      cracked,
      floating,
      specialTriggered
    };
  }

  global.NEON_BUBBLE_MATCHING = {
    findColorCluster,
    findFloatingBubbles,
    resolveShotAttachment
  };
})(window);
