(function (global) {
  'use strict';

  function project(worldX, worldY, worldZ, camX, camY, camZ, camDepth, w, h, roadW) {
    const dz = Math.max(1, worldZ - camZ);
    const scale = camDepth / dz;
    return {
      x: Math.round(w * 0.5 + scale * (worldX - camX) * w * 0.5),
      y: Math.round(h * 0.5 - scale * (worldY - camY) * h * 0.5),
      w: Math.round(scale * roadW * w * 0.5),
      scale
    };
  }

  function drawPoly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  function drawSceneryProp(ctx, kind, x, y, scale, theme) {
    const h = Math.max(10, Math.round(180 * scale));
    const w = Math.max(6, Math.round(70 * scale));
    if (h < 8 || y < -100) return;

    ctx.save();
    if (kind === 'city' || kind === 'station') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - w * 0.5, y - h * 1.4, w, h * 1.4);
      ctx.strokeStyle = theme.horizon;
      ctx.lineWidth = Math.max(1, 2 * scale * 2);
      ctx.strokeRect(x - w * 0.5, y - h * 1.4, w, h * 1.4);
      ctx.fillStyle = theme.kerbA;
      for (let r = 1; r < 5; r++) {
        ctx.fillRect(x - w * 0.3, y - h * 1.3 + r * (h * 0.25), w * 0.6, Math.max(2, h * 0.08));
      }
    } else if (kind === 'billboard') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x - w * 0.08, y - h * 0.7, w * 0.16, h * 0.7);
      ctx.fillStyle = '#090d24';
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2;
      ctx.fillRect(x - w * 0.75, y - h * 1.15, w * 1.5, h * 0.55);
      ctx.strokeRect(x - w * 0.75, y - h * 1.15, w * 1.5, h * 0.55);
    } else if (kind === 'stand') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x - w * 0.9, y - h * 0.85, w * 1.8, h * 0.85);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - w * 0.8, y - h * 0.72, w * 1.6, h * 0.12);
    } else {
      // Palm / Pine / Cactus / Jungle tree
      ctx.fillStyle = kind === 'pine' ? '#1e3a5f' : '#78350f';
      ctx.fillRect(x - w * 0.12, y - h * 0.55, w * 0.24, h * 0.55);
      ctx.fillStyle = kind === 'pine' ? '#38bdf8' : kind === 'cactus' ? '#22c55e' : kind === 'volcano' ? '#ef4444' : '#10b981';
      ctx.beginPath();
      ctx.arc(x, y - h * 0.7, w * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function render25D(ctx, w, h, track, racers, player, kartsApi, timeSec) {
    const theme = track.theme;
    const segLen = track.segLength;
    const roadW = track.roadWidth;
    const camDepth = 0.84;
    const drawDist = 140;

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(1, theme.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.58);

    // Sun / Horizon glow
    ctx.fillStyle = theme.horizon;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.44, Math.min(w, h) * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Parallax mountain / skyline silhouette
    ctx.fillStyle = 'rgba(8, 12, 30, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.56);
    const shift = (player.x * 45) % w;
    for (let px = -w; px <= w * 2; px += 90) {
      const peak = Math.sin((px + shift) * 0.012) * 38 + Math.cos((px + shift) * 0.027) * 22;
      ctx.lineTo(px, h * 0.47 - Math.abs(peak));
    }
    ctx.lineTo(w, h * 0.56);
    ctx.closePath();
    ctx.fill();

    // Ground base below horizon
    ctx.fillStyle = theme.grassA;
    ctx.fillRect(0, h * 0.5, w, h * 0.5);

    const camZ = player.z - 520;
    const wrappedCamZ = ((camZ % track.trackLength) + track.trackLength) % track.trackLength;
    const baseIdx = Math.floor(wrappedCamZ / segLen) % track.segments.length;
    const baseSeg = track.segments[baseIdx];
    const camX = player.x * roadW * 0.88;
    const camY = 1080 + baseSeg.y;

    let xCurve = 0;
    let dxCurve = -(baseSeg.curve * ((wrappedCamZ % segLen) / segLen));
    let maxY = h;
    const projectedSegs = [];

    for (let n = 0; n < drawDist; n++) {
      const segIdx = (baseIdx + n) % track.segments.length;
      const seg = track.segments[segIdx];
      const loopOffset = segIdx < baseIdx ? track.trackLength : 0;
      const z1 = seg.z + loopOffset;
      const z2 = z1 + segLen;

      const p1 = project(xCurve, seg.y, z1, camX, camY, wrappedCamZ, camDepth, w, h, roadW);
      xCurve += dxCurve;
      dxCurve += seg.curve * 0.9;
      const p2 = project(xCurve, seg.y, z2, camX, camY, wrappedCamZ, camDepth, w, h, roadW);

      projectedSegs.push({ seg, p1, p2, segIdx });

      if (p1.y <= p2.y || p2.y >= maxY) continue;

      const alt = Math.floor(segIdx / 3) % 2 === 0;
      // Grass
      ctx.fillStyle = alt ? theme.grassA : theme.grassB;
      ctx.fillRect(0, p2.y, w, p1.y - p2.y + 1);

      // Kerbs
      const kw1 = p1.w * 1.16;
      const kw2 = p2.w * 1.16;
      drawPoly(ctx, p1.x - kw1, p1.y, p1.x + kw1, p1.y, p2.x + kw2, p2.y, p2.x - kw2, p2.y, alt ? theme.kerbA : theme.kerbB);

      // Road asphalt
      drawPoly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, alt ? theme.roadA : theme.roadB);

      // Lane dashes
      if (alt) {
        const lw1 = p1.w * 0.035;
        const lw2 = p2.w * 0.035;
        drawPoly(ctx, p1.x - lw1, p1.y, p1.x + lw1, p1.y, p2.x + lw2, p2.y, p2.x - lw2, p2.y, theme.lane);
      }

      // Start/finish checkered strip at segment 0-2
      if (segIdx <= 2) {
        drawPoly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, segIdx % 2 === 0 ? '#ffffff' : '#0f172a');
      }

      // Boost pad & obstacle
      if (seg.boostPad) {
        const bx = p2.x + p2.w * seg.boostPad.x;
        ctx.fillStyle = '#00f3ff';
        ctx.fillRect(bx - p2.w * 0.14, p2.y - 2, p2.w * 0.28, Math.max(3, (p1.y - p2.y) * 0.8));
      }
      if (seg.itemBox && seg.itemBox.cooldown <= 0) {
        const ix = p2.x + p2.w * seg.itemBox.x;
        const sz = Math.max(6, p2.w * 0.14);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(ix - sz * 0.5, p2.y - sz, sz, sz);
      }
      if (seg.obstacle) {
        const ox = p2.x + p2.w * seg.obstacle.x;
        const sz = Math.max(6, p2.w * 0.15);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ox, p2.y - sz * 0.5, sz * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      maxY = p2.y;
    }

    // Back-to-front scenery & AI karts
    for (let i = projectedSegs.length - 1; i >= 1; i--) {
      const item = projectedSegs[i];
      const { seg, p2, segIdx } = item;

      for (const sp of seg.sprites) {
        const sx = p2.x + p2.w * sp.offset;
        drawSceneryProp(ctx, sp.kind, sx, p2.y, p2.scale * 950 * sp.scale, theme);
      }

      // AI racers in this segment
      for (const r of racers) {
        if (r.isPlayer || r.eliminated) continue;
        const rIdx = Math.floor((((r.z % track.trackLength) + track.trackLength) % track.trackLength) / segLen);
        if (rIdx === segIdx) {
          const kx = p2.x + p2.w * r.x;
          const kScale = Math.max(0.22, Math.min(1.3, p2.scale * 880));
          kartsApi.drawKart25D(ctx, kx, p2.y - 10 * kScale, kScale, {
            kartColor: r.kartColor,
            trimColor: r.trimColor,
            charColor: r.charColor,
            helmetColor: r.helmetColor,
            steer: r.steerVisual,
            drifting: r.drifting,
            boosting: r.boostTimer > 0,
            shield: r.shieldTimer > 0
          });
        }
      }
    }

    // Player kart in lower-middle foreground
    const playerScreenX = w * 0.5 + (player.x * 26);
    const playerScreenY = h * 0.81 + (player.drifting ? Math.sin(timeSec * 30) * 1.5 : 0);
    const isBoost = player.boostTimer > 0;

    // Speed lines during nitro/boost
    if (isBoost) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + timeSec * 3;
        const r1 = Math.min(w, h) * 0.34;
        const r2 = Math.max(w, h) * 0.65;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + Math.cos(ang) * r1, h * 0.5 + Math.sin(ang) * r1);
        ctx.lineTo(w * 0.5 + Math.cos(ang) * r2, h * 0.5 + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.restore();
    }

    kartsApi.drawKart25D(ctx, playerScreenX, playerScreenY, 1.32, {
      kartColor: player.kartColor,
      trimColor: player.trimColor,
      charColor: player.charColor,
      helmetColor: player.helmetColor,
      steer: player.steerVisual,
      drifting: player.drifting,
      boosting: isBoost,
      shield: player.shieldTimer > 0
    });
  }

  global.NEON_KART_RENDERER_25D = { render25D };
})(window);
