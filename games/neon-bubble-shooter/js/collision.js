(function (global) {
  'use strict';

  function checkProjectileCollision(proj, grid, gridApi, boardWidth, offsetX, offsetY) {
    const r = gridApi.RADIUS;
    // Ceiling collision
    if (proj.y - r <= (offsetY || 0) + 2) {
      return { hit: true, hitType: 'ceiling', target: null };
    }

    for (let row = 0; row < gridApi.ROWS; row++) {
      const cols = gridApi.maxColsForRow(row);
      for (let col = 0; col < cols; col++) {
        if (!grid[row][col]) continue;
        const pos = gridApi.cellToWorld(row, col, offsetX, offsetY);
        const dist = Math.hypot(proj.x - pos.x, proj.y - pos.y);
        if (dist <= r * 1.82) {
          return { hit: true, hitType: 'bubble', target: { r: row, c: col, x: pos.x, y: pos.y } };
        }
      }
    }
    return { hit: false };
  }

  function stepProjectile(proj, dt, boardWidth, radius) {
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    let bounced = false;
    if (proj.x - radius <= 0) {
      proj.x = radius;
      proj.vx = Math.abs(proj.vx);
      bounced = true;
    } else if (proj.x + radius >= boardWidth) {
      proj.x = boardWidth - radius;
      proj.vx = -Math.abs(proj.vx);
      bounced = true;
    }
    return bounced;
  }

  function traceTrajectory(startX, startY, angle, grid, gridApi, boardWidth, offsetX, offsetY, maxSteps) {
    const r = gridApi.RADIUS;
    const stepLen = 10;
    let x = startX;
    let y = startY;
    let dx = Math.cos(angle) * stepLen;
    let dy = Math.sin(angle) * stepLen;
    const points = [{ x, y }];
    const limit = maxSteps || 90;

    for (let i = 0; i < limit; i++) {
      x += dx;
      y += dy;
      if (x - r <= 0) {
        x = r;
        dx = Math.abs(dx);
        points.push({ x, y });
      } else if (x + r >= boardWidth) {
        x = boardWidth - r;
        dx = -Math.abs(dx);
        points.push({ x, y });
      }
      const colRes = checkProjectileCollision({ x, y }, grid, gridApi, boardWidth, offsetX, offsetY);
      if (colRes.hit) {
        points.push({ x, y });
        break;
      }
      if (i % 3 === 0) points.push({ x, y });
    }
    return points;
  }

  global.NEON_BUBBLE_COLLISION = {
    checkProjectileCollision,
    stepProjectile,
    traceTrajectory
  };
})(window);
