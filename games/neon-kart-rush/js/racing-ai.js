(function (global) {
  'use strict';

  function computeAIInput(racer, track, difficulty, allRacers, powerupsApi, effects) {
    const wps = track.waypoints;
    const targetIdx = (racer.nextCheckpoint) % wps.length;
    const wp = wps[targetIdx];
    const desiredAngle = Math.atan2(wp.y - racer.y, wp.x - racer.x);

    let diff = desiredAngle - racer.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, diff * 2.4));
    const speedFactor = difficulty === 'hard' ? 1.0 : difficulty === 'medium' ? 0.92 : 0.82;
    const shouldNitro = difficulty !== 'easy' && Math.abs(diff) < 0.25 && racer.nitro > 45;

    if (racer.heldPowerup && Math.random() < 0.03) {
      powerupsApi.activatePowerup(racer, allRacers, track, effects, null);
    }

    return {
      accel: Math.random() < speedFactor,
      brake: false,
      steer,
      drift: Math.abs(diff) > 0.65 && racer.speed > 200,
      nitro: shouldNitro
    };
  }

  global.NEON_KART_AI = { computeAIInput };
})(window);
