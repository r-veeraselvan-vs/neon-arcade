(function (global) {
  'use strict';

  function createEffects() {
    const particles = [];
    const falling = [];
    const popups = [];
    let shake = 0;

    function addPop(x, y, color, count) {
      const n = count || 10;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 200;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          r: 2.5 + Math.random() * 3.5,
          color: color || '#00f3ff',
          life: 0.4 + Math.random() * 0.25,
          maxLife: 0.65
        });
      }
    }

    function addFallingBubble(x, y, bubble) {
      falling.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: -80 - Math.random() * 60,
        bubble,
        alpha: 1
      });
    }

    function addPopup(x, y, text, color) {
      popups.push({ x, y, text, color: color || '#00f3ff', life: 0.85, maxLife: 0.85 });
    }

    function addShake(val) {
      shake = Math.min(20, Math.max(shake, val));
    }

    function update(dt, boardHeight) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 450 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i];
        f.vy += 880 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.alpha -= dt * 0.7;
        if (f.y > (boardHeight || 660) + 40 || f.alpha <= 0) falling.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 42 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }
      if (shake > 0) shake = Math.max(0, shake - 40 * dt);
    }

    function render(ctx, defApi, radius, time) {
      ctx.save();
      for (const f of falling) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.alpha);
        defApi.drawBubble(ctx, f.x, f.y, radius, f.bubble, time);
        ctx.restore();
      }
      for (const p of particles) {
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
      addPop,
      addFallingBubble,
      addPopup,
      addShake,
      update,
      render,
      getShake: () => (shake > 0 ? { x: (Math.random() - 0.5) * shake, y: (Math.random() - 0.5) * shake } : { x: 0, y: 0 })
    };
  }

  global.NEON_BUBBLE_EFFECTS = { createEffects };
})(window);
