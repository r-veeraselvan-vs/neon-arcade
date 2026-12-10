(function (global) {
  'use strict';

  function createEffects() {
    const particles = [];
    const rings = [];
    const popups = [];
    let shake = 0;

    function addBurst(x, y, color, count) {
      const n = count || 12;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 200;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 2.5 + Math.random() * 3.5,
          color: color || '#00f3ff',
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6
        });
      }
    }

    function addRing(x, y, color, maxRadius) {
      rings.push({ x, y, color: color || '#00f3ff', r: 16, maxR: maxRadius || 140, life: 0.35, maxLife: 0.35 });
    }

    function addPopup(x, y, text, color) {
      popups.push({ x, y, text, color: color || '#facc15', life: 0.85, maxLife: 0.85 });
    }

    function addShake(val) {
      shake = Math.min(18, Math.max(shake, val));
    }

    function update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        r.r = r.maxR * (1 - r.life / r.maxLife);
        if (r.life <= 0) rings.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 36 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }
      if (shake > 0) shake = Math.max(0, shake - 40 * dt);
    }

    function render(ctx) {
      ctx.save();
      for (const r of rings) {
        ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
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
        ctx.font = 'bold 14px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    return {
      addBurst,
      addRing,
      addPopup,
      addShake,
      update,
      render,
      getShake: () => (shake > 0 ? { x: (Math.random() - 0.5) * shake, y: (Math.random() - 0.5) * shake } : { x: 0, y: 0 })
    };
  }

  global.NEON_WILD_EFFECTS = { createEffects };
})(window);
