(function (global) {
  'use strict';

  function updateRotation(rotState, dt) {
    rotState.t += dt;
    const t = rotState.t;
    const base = rotState.baseSpeed;
    let speed = base;

    switch (rotState.pattern) {
      case 'cw':
        speed = Math.abs(base);
        break;
      case 'ccw':
        speed = -Math.abs(base);
        break;
      case 'reverse':
        speed = Math.sin(t * 1.1) >= 0 ? base : -base;
        break;
      case 'stopgo': {
        const phase = t % 2.4;
        speed = phase < 1.65 ? base * 1.15 : 0;
        break;
      }
      case 'accel':
        speed = base * (0.55 + 0.9 * ((Math.sin(t * 1.4) + 1) * 0.5));
        break;
      case 'decel':
        speed = -base * (0.55 + 0.9 * ((Math.cos(t * 1.3) + 1) * 0.5));
        break;
      case 'irregular':
        speed = base * (Math.sin(t * 1.7) * 1.25 + Math.cos(t * 0.75) * 0.45);
        break;
      case 'multiring':
        speed = base * (Math.sin(t * 0.9) >= -0.2 ? 1 : -0.85);
        break;
      default:
        speed = base;
    }

    rotState.currentSpeed = speed;
    rotState.angle += speed * dt;
    if (rotState.hasRing) {
      rotState.ringAngle += (rotState.ringSpeed || -base * 0.75) * dt;
    }
    return rotState;
  }

  global.NEON_KNIFE_ROTATION = { updateRotation };
})(window);
