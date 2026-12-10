(function (global) {
  'use strict';

  const GRAVITY = 880;
  let nextEntityId = 1;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function createEntity(template, width, height, speedScale) {
    const margin = Math.min(80, width * 0.14);
    const x = rand(margin, Math.max(margin + 10, width - margin));
    const y = height + (template.radius || 34) + 12;
    const peakH = rand(height * 0.52, height * 0.82);
    const vy = -Math.sqrt(2 * GRAVITY * peakH) * (0.95 + (speedScale - 1) * 0.12);
    const centerBias = (width * 0.5 - x) * rand(0.25, 0.55);
    const vx = centerBias + rand(-70, 70);

    return {
      uid: nextEntityId++,
      ...template,
      x,
      y,
      vx,
      vy,
      angle: rand(0, Math.PI * 2),
      vr: rand(-3.4, 3.4),
      hp: template.hp || 1,
      maxHp: template.hp || 1,
      slicedByGesture: null,
      enteredScreen: false,
      hitCooldown: 0
    };
  }

  function spawnWave(width, height, mode, elapsed, data) {
    const speedScale = mode.id === 'survival' ? 1 + Math.min(1.2, elapsed * 0.02) : 1 + Math.min(0.6, elapsed * 0.008);
    const maxCount = mode.id === 'survival' ? 5 : 4;
    const count = Math.min(maxCount, 1 + Math.floor(rand(0, 2.2 + Math.min(2, elapsed / 20))));
    const spawned = [];

    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      if (mode.bombs && roll < (mode.id === 'survival' ? 0.22 : 0.15)) {
        const bomb = data.SPECIALS.find((s) => s.isBomb);
        spawned.push(createEntity(bomb, width, height, speedScale));
      } else if (roll > 0.88) {
        const specials = data.SPECIALS.filter((s) => !s.isBomb);
        const pick = specials[Math.floor(Math.random() * specials.length)];
        spawned.push(createEntity(pick, width, height, speedScale));
      } else {
        const pick = data.FRUITS[Math.floor(Math.random() * data.FRUITS.length)];
        spawned.push(createEntity(pick, width, height, speedScale));
      }
    }
    return spawned;
  }

  function updateEntity(e, dt) {
    e.vy += GRAVITY * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.angle += e.vr * dt;
    if (e.hitCooldown > 0) e.hitCooldown = Math.max(0, e.hitCooldown - dt);
    if (e.y < 2000 && e.vy < 0) e.enteredScreen = true;
  }

  function splitFruit(entity, sliceAngle) {
    const nx = -Math.sin(sliceAngle);
    const ny = Math.cos(sliceAngle);
    const sepSpeed = 120;

    return [-1, 1].map((side) => ({
      ...entity,
      side,
      sliceAngle,
      vx: entity.vx + nx * sepSpeed * side,
      vy: entity.vy + ny * sepSpeed * side - 60,
      vr: entity.vr + side * 2.8,
      alpha: 1
    }));
  }

  function drawEntity(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);

    const r = e.radius;
    if (e.isBomb) {
      const pulse = 0.85 + 0.15 * Math.sin(time * 12);
      ctx.shadowBlur = 18 * pulse;
      ctx.shadowColor = '#ff3355';
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ff3355';
      ctx.stroke();

      // Hazard X
      ctx.strokeStyle = '#ff3355';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-11, -11); ctx.lineTo(11, 11);
      ctx.moveTo(11, -11); ctx.lineTo(-11, 11);
      ctx.stroke();

      // Fuse spark
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(r * 0.62, -r * 0.72, 5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.shadowBlur = e.special ? 24 : 16;
    ctx.shadowColor = e.special === 'rainbow'
      ? `hsl(${(time * 180) % 360}, 95%, 60%)`
      : e.color;

    // Outer rind
    ctx.fillStyle = e.color;
    ctx.beginPath();
    if (e.shape === 'banana') {
      ctx.ellipse(0, 0, r * 1.15, r * 0.55, 0, 0, Math.PI * 2);
    } else if (e.shape === 'strawberry') {
      ctx.moveTo(0, r);
      ctx.quadraticCurveTo(r * 1.05, 0, r * 0.75, -r * 0.75);
      ctx.quadraticCurveTo(0, -r * 1.05, -r * 0.75, -r * 0.75);
      ctx.quadraticCurveTo(-r * 1.05, 0, 0, r);
    } else {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    ctx.fill();

    // Inner glow ring
    ctx.lineWidth = 3;
    ctx.strokeStyle = e.rind || '#ffffff';
    ctx.stroke();

    // Inner core
    ctx.fillStyle = e.inner || '#ffffff';
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Frozen armor ring if hp > 1
    if (e.special === 'frozen' && e.hp > 1) {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  function drawHalf(ctx, h) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, h.alpha);
    ctx.translate(h.x, h.y);
    ctx.rotate(h.sliceAngle + (h.angle * 0.25));
    ctx.shadowBlur = 14;
    ctx.shadowColor = h.color;

    ctx.beginPath();
    if (h.side < 0) {
      ctx.arc(0, 0, h.radius, Math.PI * 0.5, Math.PI * 1.5);
    } else {
      ctx.arc(0, 0, h.radius, -Math.PI * 0.5, Math.PI * 0.5);
    }
    ctx.closePath();
    ctx.fillStyle = h.color;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = h.inner || '#fff';
    ctx.stroke();

    ctx.restore();
  }

  global.NEON_FRUIT_PHYSICS = {
    GRAVITY,
    createEntity,
    spawnWave,
    updateEntity,
    splitFruit,
    drawEntity,
    drawHalf
  };
})(window);
