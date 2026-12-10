(function (global) {
  'use strict';

  function segmentCircleHit(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) {
      const distSq = (cx - x1) * (cx - x1) + (cy - y1) * (cy - y1);
      return distSq <= r * r;
    }
    let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    const distSq = (cx - px) * (cx - px) + (cy - py) * (cy - py);
    return distSq <= r * r;
  }

  function createSlicer() {
    const state = {
      isDown: false,
      gestureId: 0,
      points: [],
      comboCount: 0,
      comboTimer: 0,
      comboX: 0,
      comboY: 0
    };

    function start(x, y) {
      state.isDown = true;
      state.gestureId += 1;
      state.points = [{ x, y, t: performance.now ? performance.now() : Date.now() }];
      state.comboCount = 0;
    }

    function move(x, y) {
      if (!state.isDown) return null;
      const now = performance.now ? performance.now() : Date.now();
      const prev = state.points[state.points.length - 1];
      state.points.push({ x, y, t: now });
      if (state.points.length > 18) state.points.shift();
      if (!prev) return null;
      const dist = Math.hypot(x - prev.x, y - prev.y);
      if (dist < 2) return null;
      return {
        x1: prev.x,
        y1: prev.y,
        x2: x,
        y2: y,
        speed: dist,
        angle: Math.atan2(y - prev.y, x - prev.x),
        gestureId: state.gestureId
      };
    }

    function end() {
      const finishedCombo = state.comboCount;
      state.isDown = false;
      return finishedCombo;
    }

    function update(dt) {
      const now = performance.now ? performance.now() : Date.now();
      state.points = state.points.filter((p) => now - p.t < 160);
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) state.comboCount = 0;
      }
    }

    function recordHit(x, y) {
      state.comboCount += 1;
      state.comboTimer = 0.28;
      state.comboX = x;
      state.comboY = y;
      return state.comboCount;
    }

    function drawTrail(ctx, blade) {
      if (state.points.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < state.points.length; i++) {
        const p0 = state.points[i - 1];
        const p1 = state.points[i];
        const ratio = i / state.points.length;
        ctx.strokeStyle = blade.color;
        ctx.shadowBlur = 16;
        ctx.shadowColor = blade.glow;
        ctx.lineWidth = Math.max(2, ratio * 12);
        ctx.globalAlpha = ratio * 0.9;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.shadowBlur = 0;
        ctx.lineWidth = Math.max(1, ratio * 4);
        ctx.globalAlpha = ratio;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    return {
      state,
      start,
      move,
      end,
      update,
      recordHit,
      drawTrail,
      segmentCircleHit
    };
  }

  global.NEON_FRUIT_SLICER = {
    segmentCircleHit,
    createSlicer
  };
})(window);
