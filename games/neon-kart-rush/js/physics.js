(function (global) {
  'use strict';

  function stepKartPhysics(racer, input, dt, track, trackGenApi, sensitivity, effects) {
    if (racer.eliminated || racer.finished) return;

    racer.boostTimer = Math.max(0, racer.boostTimer - dt);
    racer.shieldTimer = Math.max(0, racer.shieldTimer - dt);
    racer.magnetTimer = Math.max(0, racer.magnetTimer - dt);
    racer.slowTimer = Math.max(0, racer.slowTimer - dt);

    const k = racer.kart;
    const sens = sensitivity || 1.0;
    const isNitro = input.nitro && racer.nitro > 4;
    const isBoosting = racer.boostTimer > 0 || isNitro;

    if (isNitro && racer.boostTimer <= 0) {
      racer.nitro = Math.max(0, racer.nitro - 36 * dt);
    } else {
      racer.nitro = Math.min(racer.maxNitro, racer.nitro + 9 * dt);
    }

    const offRoad = Math.abs(racer.x) > 1.02;
    const topSpeed = k.speed * (isBoosting ? 1.36 : 1.0) * (racer.slowTimer > 0 ? 0.62 : 1.0) * (offRoad ? 0.64 : 1.0);

    if (input.accel) {
      racer.speed = Math.min(topSpeed, racer.speed + k.accel * (isBoosting ? 1.55 : 1.0) * dt);
    } else if (input.brake) {
      racer.speed = Math.max(-k.speed * 0.28, racer.speed - k.accel * 1.45 * dt);
    } else {
      racer.speed *= Math.pow(0.28, dt);
      if (Math.abs(racer.speed) < 60) racer.speed = 0;
    }

    const seg = trackGenApi.getSegmentAt(track, racer.z);
    const speedRatio = racer.speed / Math.max(1, k.speed);
    const steerInput = input.steer || 0;
    racer.steerVisual = steerInput;

    // Lateral steering + drift charge
    if (input.drift && racer.speed > k.speed * 0.35 && Math.abs(steerInput) > 0.1) {
      racer.drifting = true;
      racer.driftCharge += dt * k.drift;
      racer.x += steerInput * k.handling * 1.38 * speedRatio * sens * dt;
      if (racer.isPlayer && effects && Math.random() < 0.5) {
        effects.addBurst(0, 0, racer.driftCharge > 0.55 ? '#facc15' : '#cbd5e1', 1);
      }
    } else {
      if (racer.drifting && racer.driftCharge >= 0.55) {
        racer.boostTimer = Math.max(racer.boostTimer, 0.95);
      }
      racer.drifting = false;
      racer.driftCharge = 0;
      racer.x += steerInput * k.handling * speedRatio * sens * dt;
    }

    // Centrifugal curve pull
    racer.x -= speedRatio * speedRatio * seg.curve * 0.38 * dt;
    racer.x = Math.max(-1.55, Math.min(1.55, racer.x));

    // Forward advance
    racer.z += racer.speed * dt;
  }

  global.NEON_KART_PHYSICS = { stepKartPhysics };
})(window);
