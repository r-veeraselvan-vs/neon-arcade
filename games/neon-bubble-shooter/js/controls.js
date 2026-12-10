(function (global) {
  'use strict';

  function bindControls(canvas, actions) {
    let dragging = false;

    function updateAim(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / Math.max(1, rect.width);
      const scaleY = canvas.height / Math.max(1, rect.height);
      const x = (clientX - rect.left) * scaleX;
      const y = (clientY - rect.top) * scaleY;
      actions.aimAt(x, y);
    }

    function onMouseMove(e) {
      updateAim(e.clientX, e.clientY);
    }

    function onMouseDown(e) {
      if (e.button === 2) {
        e.preventDefault();
        actions.swap();
        return;
      }
      if (e.button !== 0) return;
      updateAim(e.clientX, e.clientY);
      actions.shoot();
    }

    function onContextMenu(e) {
      e.preventDefault();
    }

    function onTouchStart(e) {
      if (!e.touches || !e.touches[0]) return;
      e.preventDefault();
      dragging = true;
      updateAim(e.touches[0].clientX, e.touches[0].clientY);
    }

    function onTouchMove(e) {
      if (!dragging || !e.touches || !e.touches[0]) return;
      e.preventDefault();
      updateAim(e.touches[0].clientX, e.touches[0].clientY);
    }

    function onTouchEnd(e) {
      if (!dragging) return;
      e.preventDefault();
      dragging = false;
      actions.shoot();
    }

    function onKeyDown(e) {
      if (e.code === 'Space') {
        e.preventDefault();
        actions.shoot();
      } else if (e.code === 'KeyS') {
        e.preventDefault();
        actions.swap();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        actions.togglePause();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        actions.restart();
      }
    }

    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    global.addEventListener('keydown', onKeyDown);

    return function unbind() {
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      global.removeEventListener('keydown', onKeyDown);
    };
  }

  global.NEON_BUBBLE_CONTROLS = { bindControls };
})(window);
