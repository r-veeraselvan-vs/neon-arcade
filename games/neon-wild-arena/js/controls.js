(function (global) {
  'use strict';

  function bindControls(container, canvas, actions) {
    const keys = {};
    let mouseDown = false;
    let joyVec = { x: 0, y: 0 };

    function onKeyDown(e) {
      keys[e.code] = true;
      if (e.code === 'Space') {
        e.preventDefault();
        actions.ability();
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        actions.pickup();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        actions.togglePause();
      }
    }

    function onKeyUp(e) {
      keys[e.code] = false;
    }

    function onMouseMove(e) {
      const rect = canvas.getBoundingClientRect();
      actions.setAimScreen(e.clientX - rect.left, e.clientY - rect.top);
    }

    function onMouseDown(e) {
      if (e.button === 0) mouseDown = true;
    }

    function onMouseUp(e) {
      if (e.button === 0) mouseDown = false;
    }

    function onTouchJoystick(e) {
      const joy = e.target.closest('[data-nwa-joy]');
      if (!joy) return;
      e.preventDefault();
      const t = e.touches[0];
      if (!t) return;
      const r = joy.getBoundingClientRect();
      const dx = t.clientX - (r.left + r.width * 0.5);
      const dy = t.clientY - (r.top + r.height * 0.5);
      const dist = Math.hypot(dx, dy);
      const maxR = r.width * 0.45;
      joyVec.x = dist > 4 ? (dx / Math.max(dist, maxR)) : 0;
      joyVec.y = dist > 4 ? (dy / Math.max(dist, maxR)) : 0;
    }

    function onTouchEnd(e) {
      if (e.target.closest('[data-nwa-joy]')) {
        joyVec.x = 0;
        joyVec.y = 0;
      }
    }

    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    global.addEventListener('mouseup', onMouseUp);
    container.addEventListener('touchstart', onTouchJoystick, { passive: false });
    container.addEventListener('touchmove', onTouchJoystick, { passive: false });
    container.addEventListener('touchend', onTouchEnd);

    return {
      getMoveVec: () => {
        let x = joyVec.x;
        let y = joyVec.y;
        if (keys.KeyA || keys.ArrowLeft) x -= 1;
        if (keys.KeyD || keys.ArrowRight) x += 1;
        if (keys.KeyW || keys.ArrowUp) y -= 1;
        if (keys.KeyS || keys.ArrowDown) y += 1;
        const len = Math.hypot(x, y);
        return len > 1 ? { x: x / len, y: y / len } : { x, y };
      },
      isFiring: () => mouseDown,
      unbind: () => {
        global.removeEventListener('keydown', onKeyDown);
        global.removeEventListener('keyup', onKeyUp);
        canvas.removeEventListener('mousemove', onMouseMove);
        canvas.removeEventListener('mousedown', onMouseDown);
        global.removeEventListener('mouseup', onMouseUp);
        container.removeEventListener('touchstart', onTouchJoystick);
        container.removeEventListener('touchmove', onTouchJoystick);
        container.removeEventListener('touchend', onTouchEnd);
      }
    };
  }

  global.NEON_WILD_CONTROLS = { bindControls };
})(window);
