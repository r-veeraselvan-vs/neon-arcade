(function (global) {
  'use strict';

  function bindControls(canvas, actions) {
    function toCanvas(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((clientX - r.left) / Math.max(1, r.width)) * canvas.width,
        y: ((clientY - r.top) / Math.max(1, r.height)) * canvas.height
      };
    }

    function onClick(e) {
      const pt = toCanvas(e.clientX, e.clientY);
      actions.onCanvasTap(pt.x, pt.y);
    }

    function onWheel(e) {
      e.preventDefault();
      actions.onZoom(e.deltaY < 0 ? 0.08 : -0.08);
    }

    function onKeyDown(e) {
      if (e.code === 'Escape') actions.onEscape();
    }

    canvas.addEventListener('click', onClick);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    global.addEventListener('keydown', onKeyDown);

    return function unbind() {
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('wheel', onWheel);
      global.removeEventListener('keydown', onKeyDown);
    };
  }

  global.NEON_KINGDOMS_CONTROLS = { bindControls };
})(window);
