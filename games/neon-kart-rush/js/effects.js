(function (global) {
  'use strict';

  function createEffects() {
    const particles = [];
    const popups = [];

    function addBurst(x, y, color, count) {
      const n = count || 8;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 40 + Math.random() * 140;
        particles.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: 2 + Math.random() * 3,
          color: color || '#00f3ff',
          life: 0.3 + Math.random() * 0.25,
          maxLife: 0.55
        });
      }
    }

    function addPopup(x, y, text, color) {
      popups.push({ x, y, text, color: color || '#facc15', life: 0.9, maxLife: 0.9 });
    }

    function update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 28 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }
    }

    function render(ctx) {
      ctx.save();
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const pop of popups) {
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = 'bold 14px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    return { addBurst, addPopup, update, render };
  }

  global.NEON_KART_EFFECTS = { createEffects };
})(window);
