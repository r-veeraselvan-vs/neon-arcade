(function (global) {
  'use strict';

  function createEffects() {
    const particles = [];
    const beams = [];
    const popups = [];

    function addBurst(x, y, color, count) {
      const n = count || 10;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 140;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2 + Math.random() * 3,
          color: color || '#00f3ff',
          life: 0.35 + Math.random() * 0.2,
          maxLife: 0.55
        });
      }
    }

    function addBeam(x1, y1, x2, y2, color) {
      beams.push({ x1, y1, x2, y2, color: color || '#00f3ff', life: 0.14, maxLife: 0.14 });
    }

    function addPopup(x, y, text, color) {
      popups.push({ x, y, text, color: color || '#facc15', life: 0.85, maxLife: 0.85 });
    }

    function update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = beams.length - 1; i >= 0; i--) {
        beams[i].life -= dt;
        if (beams[i].life <= 0) beams.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 30 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }
    }

    function render(ctx) {
      ctx.save();
      for (const b of beams) {
        ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      }
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const pop of popups) {
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = 'bold 13px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    return { addBurst, addBeam, addPopup, update, render };
  }

  global.NEON_KINGDOMS_EFFECTS = { createEffects };
})(window);
