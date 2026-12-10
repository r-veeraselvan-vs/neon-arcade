(function (global) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function resolveCircleRect(ent, rect) {
    const cx = clamp(ent.x, rect.x, rect.x + rect.w);
    const cy = clamp(ent.y, rect.y, rect.y + rect.h);
    const dx = ent.x - cx;
    const dy = ent.y - cy;
    const distSq = dx * dx + dy * dy;
    const r = ent.radius;
    if (distSq >= r * r) return false;

    const dist = Math.sqrt(distSq);
    if (dist > 0.0001) {
      const push = r - dist;
      ent.x += (dx / dist) * push;
      ent.y += (dy / dist) * push;
    } else {
      ent.y = rect.y - r;
    }
    return true;
  }

  function resolveEntityWalls(ent, map) {
    const r = ent.radius;
    ent.x = clamp(ent.x, r, map.size - r);
    ent.y = clamp(ent.y, r, map.size - r);
    for (let i = 0; i < map.walls.length; i++) {
      resolveCircleRect(ent, map.walls[i]);
    }
  }

  function pointInWall(x, y, map) {
    for (let i = 0; i < map.walls.length; i++) {
      const w = map.walls[i];
      if (x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h) return true;
    }
    return false;
  }

  function isInBush(ent, map) {
    for (let i = 0; i < map.bushes.length; i++) {
      const b = map.bushes[i];
      if (Math.hypot(ent.x - b.x, ent.y - b.y) <= b.r) return true;
    }
    return false;
  }

  function isInHazard(ent, map) {
    for (let i = 0; i < map.hazards.length; i++) {
      const h = map.hazards[i];
      if (Math.hypot(ent.x - h.x, ent.y - h.y) <= h.r) return true;
    }
    return false;
  }

  global.NEON_WILD_COLLISION = {
    resolveCircleRect,
    resolveEntityWalls,
    pointInWall,
    isInBush,
    isInHazard
  };
})(window);
