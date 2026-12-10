(function (global) {
  'use strict';

  function bindControls(container, canvas, actions) {
    let touchStartX = 0;
    let touchStartY = 0;
    let touchMoved = false;

    function onKeyDown(e) {
      switch (e.code) {
        case 'ArrowLeft':
          e.preventDefault();
          actions.move(-1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          actions.move(1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          actions.softDrop();
          break;
        case 'ArrowUp':
        case 'KeyX':
          e.preventDefault();
          actions.rotate(1);
          break;
        case 'KeyZ':
          e.preventDefault();
          actions.rotate(-1);
          break;
        case 'Space':
          e.preventDefault();
          actions.hardDrop();
          break;
        case 'KeyC':
        case 'ShiftLeft':
        case 'ShiftRight':
          e.preventDefault();
          actions.hold();
          break;
        case 'KeyP':
        case 'Escape':
          e.preventDefault();
          actions.togglePause();
          break;
        case 'Enter':
          if (actions.enterAction) {
            e.preventDefault();
            actions.enterAction();
          }
          break;
      }
    }

    function onTouchStart(e) {
      if (!e.touches || !e.touches[0]) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchMoved = false;
    }

    function onTouchMove(e) {
      if (!e.touches || !e.touches[0]) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      if (Math.abs(dx) > 26) {
        e.preventDefault();
        actions.move(dx > 0 ? 1 : -1);
        touchStartX = e.touches[0].clientX;
        touchMoved = true;
      } else if (dy > 28) {
        e.preventDefault();
        actions.softDrop();
        touchStartY = e.touches[0].clientY;
        touchMoved = true;
      }
    }

    function onTouchEnd(e) {
      if (!touchMoved && e.changedTouches && e.changedTouches[0]) {
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (dy < -36) actions.hardDrop();
        else actions.rotate(1);
      }
    }

    function onTouchButton(e) {
      const btn = e.target.closest('[data-nt-ctrl]');
      if (!btn) return;
      e.preventDefault();
      const act = btn.getAttribute('data-nt-ctrl');
      if (act === 'left') actions.move(-1);
      else if (act === 'right') actions.move(1);
      else if (act === 'down') actions.softDrop();
      else if (act === 'rotcw') actions.rotate(1);
      else if (act === 'rotccw') actions.rotate(-1);
      else if (act === 'drop') actions.hardDrop();
      else if (act === 'hold') actions.hold();
    }

    global.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    container.addEventListener('click', onTouchButton);

    return function unbind() {
      global.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      container.removeEventListener('click', onTouchButton);
    };
  }

  global.NEON_TETRIS_CONTROLS = { bindControls };
})(window);
