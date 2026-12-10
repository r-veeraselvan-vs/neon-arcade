(function (global) {
  'use strict';

  function stepKartPhysics(racer, input, dt, track, trackGenApi, sensitivity) {
    if (racer.eliminated || racer.finished) return;

    racer.boostTimer = Math.max(0, racer.boostTimer - dt);
    racer.shieldTimer = Math.max(0, racer.shieldTimer - dt);
    racer.magnetTimer = Math.max(0, racer.magnetTimer - dt);
    racer.slowTimer = Math.max(0, racer.slowTimer - dt);

    const k = racer.kart;
    const sens = sensitivity || 1.0;
    const isBoosting = racer.boostTimer > 0 || (input.nitro && racer.nitro > 4);

    if (input.nitro && racer.nitro > 4 && !racer.boostTimer) {
      racer.nitro = Math.max(0, racer.nitro - 38 * dt);
    } else {
      racer.nitro = Math.min(racer.maxNitro, racer.nitro + 8 * dt);
    }

    const trackInfo = trackGenApi.distanceToTrack(racer.x, racer.y, track.waypoints);
    const offRoad = trackInfo.dist > track.roadHalfWidth + 15;
    const topSpeed = k.speed * (isBoosting ? 1.38 : 1.0) * (racer.slowTimer > 0 ? 0.6 : 1.0) * (offRoad ? 0.65 : 1.0);

    if (input.accel) {
      racer.speed = Math.min(topSpeed, racer.speed + k.accel * (isBoosting ? 1.5 : 1.0) * dt);
    } else if (input.brake) {
      racer.speed = Math.max(-k.speed * 0.4, racer.speed - k.accel * 1.4 * dt);
    } else {
      racer.speed *= Math.pow(0.25, dt);
      if (Math.abs(racer.speed) < 4) racer.speed = 0;
    }

    // Drift & drift charge
    const steerInput = input.steer || 0;
    if (input.drift && Math.abs(racer.speed) > 140 && Math.abs(steerInput) > 0.1) {
      racer.drifting = true;
      racer.driftCharge += dt * k.drift;
      racer.angle += steerInput * k.handling * 1.3 * sens * dt;
    } else {
      if (racer.drifting && racer.driftCharge >= 0.65) {
        racer.boostTimer = Math.max(racer.boostTimer, 0.85);
      }
      racer.drifting = false;
      racer.driftCharge = 0;
      const turnFactor = Math.min(1, Math.abs(racer.speed) / 160);
      const dirSign = racer.speed >= 0 ? 1 : -1;
      racer.angle += steerInput * k.handling * turnFactor * dirSign * sens * dt;
    }

    racer.vx = Math.cos(racer.angle) * racer.speed;
    racer.vy = Math.sin(racer.angle) * racer.speed;
    racer.x = Math.max(40, Math.min(track.width - 40, racer.x + racer.vx * dt));
    racer.y = Math.max(40, Math.min(track.height - 40, racer.y + racer.vy * dt));
  }

  global.NEON_KART_PHYSICS = { stepKartPhysics };
})(window);
