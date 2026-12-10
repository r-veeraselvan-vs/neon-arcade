(function (global) {
  'use strict';

  const GRAVITY = 560;

  class PhysicsWorld {
    constructor(groundY = 500) {
      this.groundY = groundY;
      this.bodies = [];
      this.zones = [];
      this.platforms = [];
      this.onImpact = null;
    }

    addBody(body) {
      const b = {
        vx: 0,
        vy: 0,
        angle: 0,
        angVel: 0,
        mass: 1,
        restitution: 0.35,
        friction: 0.85,
        static: false,
        frozen: 0,
        dead: false,
        ...body
      };
      this.bodies.push(b);
      return b;
    }

    step(dt) {
      const subSteps = 2;
      const sdt = dt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        // Update moving platforms
        for (const pl of this.platforms) {
          if (pl.vx) {
            pl.x += pl.vx * sdt;
            if (pl.x < pl.minX) { pl.x = pl.minX; pl.vx = Math.abs(pl.vx); }
            if (pl.x > pl.maxX) { pl.x = pl.maxX; pl.vx = -Math.abs(pl.vx); }
          }
          if (pl.rotateSpeed) {
            pl.angle = (pl.angle || 0) + pl.rotateSpeed * sdt;
          }
        }

        // Integrate dynamic bodies
        for (const b of this.bodies) {
          if (b.dead || b.static) continue;
          if (b.frozen > 0) b.frozen = Math.max(0, b.frozen - sdt);

          let grav = GRAVITY;
          let windX = 0;
          for (const z of this.zones) {
            if (b.x >= z.x && b.x <= z.x + z.w && b.y >= z.y && b.y <= z.y + z.h) {
              if (z.type === 'wind') windX += z.forceX;
              if (z.type === 'gravity') grav *= z.mult;
            }
          }

          if (b.flying) {
            b.x += b.vx * sdt;
            if (b.x < b.minX) { b.x = b.minX; b.vx = Math.abs(b.vx); }
            if (b.x > b.maxX) { b.x = b.maxX; b.vx = -Math.abs(b.vx); }
            b.y += Math.sin(performance.now() * 0.004 + b.x * 0.02) * 35 * sdt;
            continue;
          }

          b.vx += (windX / b.mass) * sdt;
          b.vy += grav * sdt;
          b.x += b.vx * sdt;
          b.y += b.vy * sdt;
          b.angle += b.angVel * sdt;
          b.angVel *= 0.96;

          const hw = b.shape === 'circle' ? b.r : b.w / 2;
          const hh = b.shape === 'circle' ? b.r : b.h / 2;

          // Ground collision
          if (b.y + hh >= this.groundY) {
            const impact = Math.abs(b.vy);
            b.y = this.groundY - hh;
            b.vy = -b.vy * b.restitution;
            if (Math.abs(b.vy) < 18) b.vy = 0;
            b.vx *= b.friction;
            b.angVel *= 0.8;
            if (impact > 110 && this.onImpact) this.onImpact(b, null, impact);
          }

          // Moving/bounce platforms collision
          for (const pl of this.platforms) {
            if (
              b.x + hw > pl.x && b.x - hw < pl.x + pl.w &&
              b.y + hh >= pl.y && b.y - hh <= pl.y + pl.h &&
              b.vy > 0
            ) {
              b.y = pl.y - hh;
              b.vy = pl.bouncy ? -Math.max(380, Math.abs(b.vy) * 1.15) : -b.vy * b.restitution;
              b.vx += (pl.vx || 0) * 0.3;
            }
          }
        }

        // Body-vs-Body collisions
        for (let i = 0; i < this.bodies.length; i++) {
          const a = this.bodies[i];
          if (a.dead) continue;
          for (let j = i + 1; j < this.bodies.length; j++) {
            const b = this.bodies[j];
            if (b.dead || (a.static && b.static)) continue;
            this._resolvePair(a, b);
          }
        }
      }

      this.bodies = this.bodies.filter((b) => !b.dead);
    }

    _resolvePair(a, b) {
      const aw = a.shape === 'circle' ? a.r : a.w / 2;
      const ah = a.shape === 'circle' ? a.r : a.h / 2;
      const bw = b.shape === 'circle' ? b.r : b.w / 2;
      const bh = b.shape === 'circle' ? b.r : b.h / 2;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const overlapX = aw + bw - Math.abs(dx);
      const overlapY = ah + bh - Math.abs(dy);

      if (overlapX <= 0 || overlapY <= 0) return;

      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const invA = a.static ? 0 : 1 / a.mass;
      const invB = b.static ? 0 : 1 / b.mass;
      const totalInv = invA + invB;
      if (totalInv === 0) return;

      let nx = 0, ny = 0, pen = 0;
      if (overlapX < overlapY) {
        nx = dx >= 0 ? 1 : -1;
        pen = overlapX;
      } else {
        ny = dy >= 0 ? 1 : -1;
        pen = overlapY;
      }

      // Separate overlap
      a.x -= nx * pen * (invA / totalInv);
      a.y -= ny * pen * (invA / totalInv);
      b.x += nx * pen * (invB / totalInv);
      b.y += ny * pen * (invB / totalInv);

      const velAlongNormal = relVx * nx + relVy * ny;
      if (velAlongNormal > 0) return;

      const e = Math.min(a.restitution, b.restitution);
      const jImpulse = (-(1 + e) * velAlongNormal) / totalInv;
      const impX = jImpulse * nx;
      const impY = jImpulse * ny;

      if (!a.static) {
        a.vx -= impX * invA;
        a.vy -= impY * invA;
        a.angVel += (nx * relVy - ny * relVx) * 0.008;
      }
      if (!b.static) {
        b.vx += impX * invB;
        b.vy += impY * invB;
        b.angVel -= (nx * relVy - ny * relVx) * 0.008;
      }

      const impactSpeed = Math.abs(velAlongNormal);
      if (impactSpeed > 65 && this.onImpact) {
        this.onImpact(a, b, impactSpeed * Math.max(a.mass, b.mass));
      }
    }

    explode(x, y, radius, force, damage, onHitBody) {
      for (const b of this.bodies) {
        if (b.dead || b.static) continue;
        const dx = b.x - x;
        const dy = b.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist <= radius) {
          const factor = 1 - dist / radius;
          const nx = dist > 1 ? dx / dist : 0;
          const ny = dist > 1 ? dy / dist : -1;
          b.vx += nx * force * factor / b.mass;
          b.vy += (ny * force - 120) * factor / b.mass;
          if (onHitBody) onHitBody(b, damage * factor);
        }
      }
    }
  }

  global.NeonPhysicsWorld = PhysicsWorld;
})(window);
