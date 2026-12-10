(function (global) {
  'use strict';

  function createEffects() {
    const particles = [];
    const lineFlashes = [];
    const popups = [];
    let shake = 0;

    function addLineBurst(rowIndices, cellSize, cols) {
      for (const r of rowIndices) {
        lineFlashes.push({ row: r, life: 0.22, maxLife: 0.22 });
        const y = (r + 0.5) * cellSize;
        for (let c = 0; c < cols; c++) {
          const x = (c + 0.5) * cellSize;
          for (let k = 0; k < 3; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 180;
            particles.push({
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 40,
              r: 2 + Math.random() * 3,
              color: ['#00f3ff', '#a855f7', '#ff2a85', '#facc15'][Math.floor(Math.random() * 4)],
              life: 0.4 + Math.random() * 0.25,
              maxLife: 0.65
            });
          }
        }
      }
      if (rowIndices.length >= 2) {
        shake = Math.min(18, rowIndices.length * 4);
      }
    }

    function addPopup(x, y, text, color) {
      popups.push({ x, y, text, color: color || '#00f3ff', life: 0.9, maxLife: 0.9 });
    }

    function addShake(val) {
      shake = Math.min(18, Math.max(shake, val));
    }

    function update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = lineFlashes.length - 1; i >= 0; i--) {
        lineFlashes[i].life -= dt;
        if (lineFlashes[i].life <= 0) lineFlashes.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 36 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }
      if (shake > 0) shake = Math.max(0, shake - 42 * dt);
    }

    function render(ctx, boardWidth, cellSize) {
      ctx.save();
      for (const f of lineFlashes) {
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife) * 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, f.row * cellSize, boardWidth, cellSize);
      }
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const pop of popups) {
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = 'bold 16px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    return {
      addLineBurst,
      addPopup,
      addShake,
      update,
      render,
      getShake: () => (shake > 0 ? { x: (Math.random() - 0.5) * shake, y: (Math.random() - 0.5) * shake } : { x: 0, y: 0 })
    };
  }

  global.NEON_TETRIS_EFFECTS = { createEffects };
})(window);
