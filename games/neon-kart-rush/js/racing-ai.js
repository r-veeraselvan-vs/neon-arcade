(function (global) {
  'use strict';

  function computeAIInput(racer, track, trackGenApi, difficulty, allRacers, powerupsApi, effects) {
    const lookAhead = trackGenApi.getSegmentAt(track, racer.z + 900);
    let targetX = Math.sin(racer.z * 0.0005 + racer.id.length) * 0.42;

    if (lookAhead.obstacle && Math.abs(racer.x - lookAhead.obstacle.x) < 0.35) {
      targetX = lookAhead.obstacle.x > 0 ? -0.55 : 0.55;
    } else if (lookAhead.boostPad) {
      targetX = lookAhead.boostPad.x;
    }

    const dx = targetX - racer.x;
    const steer = Math.max(-1, Math.min(1, dx * 2.5));
    const speedFactor = difficulty === 'hard' ? 1.0 : difficulty === 'medium' ? 0.92 : 0.84;

    if (racer.heldPowerup && Math.random() < 0.025) {
      powerupsApi.activatePowerup(racer, allRacers, track, effects, null);
    }

    return {
      accel: Math.random() < speedFactor,
      brake: false,
      steer,
      drift: Math.abs(lookAhead.curve) > 2.0 && racer.speed > racer.kart.speed * 0.5,
      nitro: difficulty !== 'easy' && Math.abs(lookAhead.curve) < 1.2 && racer.nitro > 55
    };
  }

  global.NEON_KART_AI = { computeAIInput };
})(window);
