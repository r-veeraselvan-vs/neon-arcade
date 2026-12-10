(function (global) {
  'use strict';

  function createEffects() {
    const sparks = [];
    const popups = [];
    let shake = 0;

    function addSparks(x, y, color, count) {
      const n = count || 14;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 70 + Math.random() * 240;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: 2.5 + Math.random() * 3.5,
          color: color || '#00f3ff',
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65
        });
      }
    }

    function addPopup(x, y, text, color) {
      popups.push({
        x,
        y,
        text,
        color: color || '#00f3ff',
        life: 0.8,
        maxLife: 0.8
      });
    }

    function addShake(val) {
      shake = Math.min(20, Math.max(shake, val));
    }

    function update(dt) {
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) sparks.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 42 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }
      if (shake > 0) shake = Math.max(0, shake - 40 * dt);
    }

    function render(ctx) {
      ctx.save();
      for (const p of sparks) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const pop of popups) {
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = 'bold 18px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    return {
      addSparks,
      addPopup,
      addShake,
      update,
      render,
      getShake: () => (shake > 0 ? { x: (Math.random() - 0.5) * shake, y: (Math.random() - 0.5) * shake } : { x: 0, y: 0 })
    };
  }

  global.NEON_KNIFE_EFFECTS = { createEffects };
})(window);
