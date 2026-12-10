(function (global) {
  'use strict';

  function bindControls(container, actions) {
    const keys = {};
    const touchState = { accel: false, brake: false, left: false, right: false, drift: false, nitro: false };

    function onKeyDown(e) {
      keys[e.code] = true;
      if (e.code === 'Space') {
        e.preventDefault();
        actions.usePowerup();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        actions.togglePause();
      }
    }

    function onKeyUp(e) {
      keys[e.code] = false;
    }

    function setTouch(act, val) {
      if (act in touchState) touchState[act] = val;
    }

    function onPointerDown(e) {
      const btn = e.target.closest('[data-nkr-ctrl]');
      if (!btn) return;
      e.preventDefault();
      const act = btn.getAttribute('data-nkr-ctrl');
      if (act === 'powerup') actions.usePowerup();
      else setTouch(act, true);
    }

    function onPointerUp(e) {
      const btn = e.target.closest('[data-nkr-ctrl]');
      if (!btn) {
        Object.keys(touchState).forEach((k) => { touchState[k] = false; });
        return;
      }
      setTouch(btn.getAttribute('data-nkr-ctrl'), false);
    }

    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);
    container.addEventListener('pointerdown', onPointerDown);
    global.addEventListener('pointerup', onPointerUp);

    return {
      getInput: () => {
        const accel = Boolean(keys.KeyW || keys.ArrowUp || touchState.accel);
        const brake = Boolean(keys.KeyS || keys.ArrowDown || touchState.brake);
        let steer = 0;
        if (keys.KeyA || keys.ArrowLeft || touchState.left) steer -= 1;
        if (keys.KeyD || keys.ArrowRight || touchState.right) steer += 1;
        const drift = Boolean(keys.ShiftLeft || keys.ShiftRight || touchState.drift);
        const nitro = Boolean(keys.KeyX || touchState.nitro);
        return { accel, brake, steer, drift, nitro };
      },
      unbind: () => {
        global.removeEventListener('keydown', onKeyDown);
        global.removeEventListener('keyup', onKeyUp);
        container.removeEventListener('pointerdown', onPointerDown);
        global.removeEventListener('pointerup', onPointerUp);
      }
    };
  }

  global.NEON_KART_CONTROLS = { bindControls };
})(window);
