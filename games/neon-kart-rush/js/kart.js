(function (global) {
  'use strict';

  const CHARACTERS = [
    { id: 'nova',   name: 'Nova',   color: '#00f3ff', cost: 0 },
    { id: 'blaze',  name: 'Blaze',  color: '#f97316', cost: 0 },
    { id: 'volt',   name: 'Volt',   color: '#facc15', cost: 100 },
    { id: 'echo',   name: 'Echo',   color: '#a855f7', cost: 180 },
    { id: 'ryder',  name: 'Ryder',  color: '#22c55e', cost: 260 },
    { id: 'frost',  name: 'Frost',  color: '#38bdf8', cost: 340 },
    { id: 'axel',   name: 'Axel',   color: '#ff2a85', cost: 420 },
    { id: 'zenith', name: 'Zenith', color: '#e879f9', cost: 520 }
  ];

  const KARTS = [
    { id: 'comet',    name: 'Cyber Comet',    speed: 440, accel: 360, handling: 3.2, drift: 1.25, nitroCap: 100, weight: 1.0, color: '#00f3ff', cost: 0 },
    { id: 'viper',    name: 'Neon Viper',     speed: 460, accel: 340, handling: 3.0, drift: 1.35, nitroCap: 100, weight: 0.9, color: '#ff2a85', cost: 0 },
    { id: 'titan',    name: 'Titan Rover',    speed: 430, accel: 310, handling: 2.7, drift: 1.05, nitroCap: 120, weight: 1.4, color: '#a855f7', cost: 140 },
    { id: 'flash',    name: 'Volt Flash',     speed: 475, accel: 390, handling: 3.3, drift: 1.3,  nitroCap: 110, weight: 0.85,color: '#facc15', cost: 240 },
    { id: 'glacier',  name: 'Cryo Drift',     speed: 450, accel: 365, handling: 3.5, drift: 1.45, nitroCap: 105, weight: 0.95,color: '#38bdf8', cost: 340 },
    { id: 'inferno',  name: 'Inferno GT',     speed: 485, accel: 375, handling: 3.0, drift: 1.2,  nitroCap: 115, weight: 1.1, color: '#f97316', cost: 460 },
    { id: 'emerald',  name: 'Emerald Pulse',  speed: 465, accel: 400, handling: 3.4, drift: 1.35, nitroCap: 120, weight: 0.95,color: '#22c55e', cost: 580 },
    { id: 'omega',    name: 'Omega Apex',     speed: 500, accel: 410, handling: 3.6, drift: 1.5,  nitroCap: 130, weight: 1.0, color: '#e879f9', cost: 750 }
  ];

  const PAINT_COLORS = ['#00f3ff', '#ff2a85', '#facc15', '#22c55e', '#a855f7', '#f97316', '#38bdf8', '#ffffff'];

  function createRacer(id, isPlayer, charDef, kartDef, x, y, angle, customColor) {
    return {
      id,
      isPlayer,
      name: isPlayer ? charDef.name : `${charDef.name} AI`,
      charColor: charDef.color,
      kartColor: customColor || kartDef.color,
      kart: kartDef,
      x,
      y,
      vx: 0,
      vy: 0,
      speed: 0,
      angle,
      radius: 15,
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
      nextCheckpoint: 1,
      progressScore: 0,
      finished: false,
      finishTimeMs: 0,
      eliminated: false
    };
  }

  global.NEON_KART_DEFS = {
    CHARACTERS,
    KARTS,
    PAINT_COLORS,
    createRacer
  };
})(window);
