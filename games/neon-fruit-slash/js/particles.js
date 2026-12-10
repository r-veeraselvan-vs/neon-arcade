(function (global) {
  'use strict';

  function createParticleSystem() {
    const particles = [];
    const slashes = [];
    const popups = [];
    let shake = 0;

    function addJuice(x, y, color, count) {
      const n = count || 16;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 280;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          r: 3 + Math.random() * 5,
          color,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8
        });
      }
    }

    function addSlashFlash(x, y, angle, color) {
      slashes.push({
        x,
        y,
        angle,
        color: color || '#ffffff',
        life: 0.18,
        maxLife: 0.18
      });
    }

    function addPopup(x, y, text, color) {
      popups.push({
        x,
        y,
        text,
        color: color || '#00f3ff',
        life: 0.85,
        maxLife: 0.85
      });
    }

    function addShake(amount) {
      shake = Math.min(24, Math.max(shake, amount));
    }

    function update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 650 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = slashes.length - 1; i >= 0; i--) {
        slashes[i].life -= dt;
        if (slashes[i].life <= 0) slashes.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 48 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }
      if (shake > 0) shake = Math.max(0, shake - 42 * dt);
    }

    function render(ctx) {
      ctx.save();
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const s of slashes) {
        const ratio = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.globalAlpha = ratio;
        ctx.strokeStyle = s.color;
        ctx.shadowBlur = 18;
        ctx.shadowColor = s.color;
        ctx.lineWidth = 4 * ratio;
        ctx.beginPath();
        ctx.moveTo(-65, 0);
        ctx.lineTo(65, 0);
        ctx.stroke();
        ctx.restore();
      }
      for (const pop of popups) {
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.font = 'bold 20px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    return {
      addJuice,
      addSlashFlash,
      addPopup,
      addShake,
      update,
      render,
      getShakeOffset: () => (shake > 0 ? { x: (Math.random() - 0.5) * shake, y: (Math.random() - 0.5) * shake } : { x: 0, y: 0 })
    };
  }

  global.NEON_FRUIT_PARTICLES = { createParticleSystem };
})(window);
