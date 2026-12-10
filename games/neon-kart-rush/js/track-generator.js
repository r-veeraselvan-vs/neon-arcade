(function (global) {
  'use strict';

  function buildTrack(theme) {
    const cx = 1100;
    const cy = 900;
    const pts = [];
    const count = 24;

    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      let rx = 740;
      let ry = 500;
      if (theme.shape === 'kidney') {
        rx = 740 + Math.cos(t * 2) * 120;
        ry = 480 + Math.sin(t * 3) * 80;
      } else if (theme.shape === 'figure') {
        rx = 760 + Math.sin(t * 2) * 140;
        ry = 510 + Math.cos(t * 3) * 110;
      } else if (theme.shape === 'clover') {
        rx = 720 + Math.cos(t * 4) * 110;
        ry = 520 + Math.cos(t * 4) * 90;
      } else if (theme.shape === 'serpent') {
        rx = 750 + Math.sin(t * 3) * 130;
        ry = 500 + Math.cos(t * 2) * 120;
      }
      pts.push({ x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry });
    }

    const boostPads = [pts[3], pts[11], pts[19]].map((p) => ({ x: p.x, y: p.y, r: 30 }));
    const itemBoxes = [pts[5], pts[9], pts[15], pts[21]].map((p, idx) => ({
      id: idx + 1,
      x: p.x,
      y: p.y,
      r: 22,
      respawnTimer: 0
    }));
    const obstacles = [pts[7], pts[17]].map((p, idx) => ({
      x: p.x + (idx === 0 ? 36 : -36),
      y: p.y,
      r: 22
    }));

    return {
      theme,
      width: 2200,
      height: 1800,
      roadHalfWidth: 105,
      waypoints: pts,
      boostPads,
      itemBoxes,
      obstacles,
      mines: []
    };
  }

  function distanceToTrack(x, y, waypoints) {
    let minD = Infinity;
    let nearestIdx = 0;
    for (let i = 0; i < waypoints.length; i++) {
      const d = Math.hypot(x - waypoints[i].x, y - waypoints[i].y);
      if (d < minD) {
        minD = d;
        nearestIdx = i;
      }
    }
    return { dist: minD, nearestIdx };
  }

  global.NEON_KART_TRACK_GEN = {
    buildTrack,
    distanceToTrack
  };
})(window);
