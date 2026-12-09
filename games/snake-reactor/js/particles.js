/* ==========================================================================
   SNAKE REACTOR — Object-Pooled Particle & Floating Score System
   ========================================================================== */

const POOL_SIZE = 180;

export class ParticleSystem {
  constructor() {
    this.pool = Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0,
      size: 2,
      color: "#00f3ff"
    }));
    this.popups = [];
  }

  reset() {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
    this.popups.length = 0;
  }

  burst(x, y, color = "#00f3ff", count = 14, speed = 120) {
    let spawned = 0;
    for (let i = 0; i < this.pool.length && spawned < count; i++) {
      const p = this.pool[i];
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const mag = speed * (0.35 + Math.random() * 0.65);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * mag;
      p.vy = Math.sin(angle) * mag;
      p.maxLife = 0.35 + Math.random() * 0.3;
      p.life = p.maxLife;
      p.size = 2 + Math.random() * 2.5;
      p.color = color;
      spawned += 1;
    }
  }

  addPopup(x, y, text, color = "#00ff88") {
    this.popups.push({
      x,
      y,
      text,
      color,
      life: 0.9,
      maxLife: 0.9
    });
  }

  update(dt) {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y -= 28 * dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
  }
}
