(function (global) {
  'use strict';

  const CHARACTERS = [
    { id: 'nova',   name: 'Nova',   color: '#00f3ff', helmet: '#ffffff', cost: 0 },
    { id: 'blaze',  name: 'Blaze',  color: '#f97316', helmet: '#fef08a', cost: 0 },
    { id: 'volt',   name: 'Volt',   color: '#facc15', helmet: '#0f172a', cost: 100 },
    { id: 'echo',   name: 'Echo',   color: '#a855f7', helmet: '#f5d0fe', cost: 180 },
    { id: 'ryder',  name: 'Ryder',  color: '#22c55e', helmet: '#dcfce7', cost: 260 },
    { id: 'frost',  name: 'Frost',  color: '#38bdf8', helmet: '#e0f2fe', cost: 340 },
    { id: 'axel',   name: 'Axel',   color: '#ff2a85', helmet: '#ffe4e6', cost: 420 },
    { id: 'zenith', name: 'Zenith', color: '#e879f9', helmet: '#ffffff', cost: 520 }
  ];

  const KARTS = [
    { id: 'comet',   name: 'Cyber Comet',   speed: 12600, accel: 7200, handling: 1.55, drift: 1.25, nitroCap: 100, weight: 1.0, color: '#00f3ff', trim: '#38bdf8', cost: 0 },
    { id: 'viper',   name: 'Neon Viper',    speed: 13200, accel: 6900, handling: 1.48, drift: 1.35, nitroCap: 100, weight: 0.9, color: '#ff2a85', trim: '#fb7185', cost: 0 },
    { id: 'titan',   name: 'Titan Rover',   speed: 12400, accel: 6400, handling: 1.35, drift: 1.1,  nitroCap: 120, weight: 1.4, color: '#a855f7', trim: '#e879f9', cost: 140 },
    { id: 'flash',   name: 'Volt Flash',    speed: 13600, accel: 7600, handling: 1.6,  drift: 1.3,  nitroCap: 110, weight: 0.85,color: '#facc15', trim: '#fef08a', cost: 240 },
    { id: 'glacier', name: 'Cryo Drift',    speed: 12900, accel: 7100, handling: 1.72, drift: 1.45, nitroCap: 105, weight: 0.95,color: '#38bdf8', trim: '#e0f2fe', cost: 340 },
    { id: 'inferno', name: 'Inferno GT',    speed: 13900, accel: 7400, handling: 1.45, drift: 1.25, nitroCap: 115, weight: 1.1, color: '#f97316', trim: '#facc15', cost: 460 },
    { id: 'emerald', name: 'Emerald Pulse', speed: 13400, accel: 7900, handling: 1.65, drift: 1.35, nitroCap: 120, weight: 0.95,color: '#22c55e', trim: '#86efac', cost: 580 },
    { id: 'omega',   name: 'Omega Apex',    speed: 14400, accel: 8200, handling: 1.75, drift: 1.5,  nitroCap: 130, weight: 1.0, color: '#e879f9', trim: '#00f3ff', cost: 750 }
  ];

  const PAINT_COLORS = ['#00f3ff', '#ff2a85', '#facc15', '#22c55e', '#a855f7', '#f97316', '#38bdf8', '#ffffff'];

  function createRacer(id, isPlayer, charDef, kartDef, z, x, customColor) {
    return {
      id,
      isPlayer,
      name: isPlayer ? charDef.name : `${charDef.name} AI`,
      charColor: charDef.color,
      helmetColor: charDef.helmet || '#ffffff',
      kartColor: customColor || kartDef.color,
      trimColor: kartDef.trim || '#ffffff',
      kart: kartDef,
      z: z || 0,
      x: x || 0, // normalized lateral [-1..1 on road]
      speed: 0,
      steerVisual: 0,
      drifting: false,
      driftDir: 0,
      driftCharge: 0,
      nitro: kartDef.nitroCap,
      maxNitro: kartDef.nitroCap,
      boostTimer: 0,
      shieldTimer: 0,
      magnetTimer: 0,
      slowTimer: 0,
      durability: 100,
      heldPowerup: null,
      lap: 1,
      checkpointMask: 0,
      totalZ: z || 0,
      finished: false,
      finishTimeMs: 0,
      eliminated: false
    };
  }

  // Detailed 2.5D rear-3/4 racing kart renderer (used in race & Garage preview)
  function drawKart25D(ctx, cx, cy, scale, opts) {
    const s = scale || 1;
    const tilt = (opts.drifting ? (opts.steer || 0) * 0.14 : (opts.steer || 0) * 0.05);
    const bodyCol = opts.kartColor || '#00f3ff';
    const trimCol = opts.trimColor || '#ffffff';
    const charCol = opts.charColor || '#f97316';
    const helmetCol = opts.helmetColor || '#ffffff';

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.rotate(tilt);

    // Ground drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 48, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nitro exhaust flames
    if (opts.boosting) {
      const flick = 0.8 + Math.random() * 0.45;
      ctx.fillStyle = '#00f3ff';
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#00f3ff';
      ctx.beginPath();
      ctx.moveTo(-18, 6); ctx.lineTo(-10, 6); ctx.lineTo(-14, 28 * flick); ctx.closePath();
      ctx.moveTo(10, 6); ctx.lineTo(18, 6); ctx.lineTo(14, 28 * flick); ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // 4 Wheels (rear wider, front visible & angled)
    const wheelTurn = (opts.steer || 0) * 0.25;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    // Front left & right
    ctx.save(); ctx.translate(-32, -14); ctx.rotate(wheelTurn); ctx.fillRect(-7, -10, 14, 18); ctx.strokeRect(-7, -10, 14, 18); ctx.restore();
    ctx.save(); ctx.translate(32, -14); ctx.rotate(wheelTurn); ctx.fillRect(-7, -10, 14, 18); ctx.strokeRect(-7, -10, 14, 18); ctx.restore();
    // Rear left & right
    ctx.fillRect(-42, -6, 16, 22); ctx.strokeRect(-42, -6, 16, 22);
    ctx.fillRect(26, -6, 16, 22); ctx.strokeRect(26, -6, 16, 22);

    // Front bumper / nose cone
    ctx.fillStyle = trimCol;
    ctx.beginPath();
    ctx.moveTo(-24, -22);
    ctx.lineTo(24, -22);
    ctx.lineTo(30, -8);
    ctx.lineTo(-30, -8);
    ctx.closePath();
    ctx.fill();

    // Main Chassis
    ctx.fillStyle = bodyCol;
    ctx.shadowBlur = 12;
    ctx.shadowColor = bodyCol;
    ctx.beginPath();
    ctx.moveTo(-28, -14);
    ctx.lineTo(28, -14);
    ctx.lineTo(34, 8);
    ctx.lineTo(-34, 8);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rear bumper & dual exhaust pipes
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-30, 5, 60, 7);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-17, 7, 7, 7);
    ctx.fillRect(10, 7, 7, 7);

    // Taillights
    ctx.fillStyle = opts.braking ? '#ff0033' : '#ef4444';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#ef4444';
    ctx.fillRect(-27, 4, 9, 4);
    ctx.fillRect(18, 4, 9, 4);
    ctx.shadowBlur = 0;

    // Driver seat & torso
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-13, -18, 26, 20);
    ctx.fillStyle = charCol;
    ctx.beginPath();
    ctx.roundRect(-11, -24, 22, 18, 6);
    ctx.fill();

    // Helmet with visor
    ctx.fillStyle = helmetCol;
    ctx.beginPath();
    ctx.arc(0, -29, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -33, 12, 4);

    // Rear spoiler wing
    ctx.fillStyle = bodyCol;
    ctx.fillRect(-28, -4, 56, 6);
    ctx.fillStyle = trimCol;
    ctx.fillRect(-30, -6, 6, 10);
    ctx.fillRect(24, -6, 6, 10);

    // Energy Shield aura
    if (opts.shield) {
      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#00f3ff';
      ctx.beginPath();
      ctx.ellipse(0, -10, 52, 34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  global.NEON_KART_DEFS = {
    CHARACTERS,
    KARTS,
    PAINT_COLORS,
    createRacer,
    drawKart25D
  };
})(window);
