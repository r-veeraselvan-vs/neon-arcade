(function (global) {
  'use strict';

  const GLOBAL_AUDIO_KEY = 'neon_arcade_global_audio_v1';
  const trackedContexts = [];

  function loadGlobalAudio() {
    try {
      const raw = global.localStorage.getItem(GLOBAL_AUDIO_KEY);
      if (!raw) return { muted: false, volume: 0.8 };
      const parsed = JSON.parse(raw);
      return {
        muted: Boolean(parsed.muted),
        volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.8
      };
    } catch (_) {
      return { muted: false, volume: 0.8 };
    }
  }

  function saveGlobalAudio(cfg) {
    try {
      global.localStorage.setItem(GLOBAL_AUDIO_KEY, JSON.stringify(cfg));
    } catch (_) {}
  }

  const audioCfg = loadGlobalAudio();

  function applyGlobalGain(ctx) {
    if (!ctx || !ctx._neonMasterGain) return;
    const target = audioCfg.muted ? 0 : audioCfg.volume;
    try {
      ctx._neonMasterGain.gain.setValueAtTime(target, ctx.currentTime);
    } catch (_) {
      ctx._neonMasterGain.gain.value = target;
    }
  }

  function wrapAudioContext(OrigCtx) {
    if (!OrigCtx || OrigCtx._neonWrapped) return OrigCtx;
    function WrappedAudioContext() {
      const ctx = new OrigCtx(...arguments);
      try {
        const master = ctx.createGain();
        master.gain.value = audioCfg.muted ? 0 : audioCfg.volume;
        const origDest = ctx.destination;
        master.connect(origDest);
        ctx._neonMasterGain = master;
        // Route future connections to ctx.destination through master when possible
        Object.defineProperty(ctx, 'destination', {
          configurable: true,
          get: () => master
        });
      } catch (_) {}
      trackedContexts.push(ctx);
      return ctx;
    }
    WrappedAudioContext.prototype = OrigCtx.prototype;
    WrappedAudioContext._neonWrapped = true;
    return WrappedAudioContext;
  }

  if (global.AudioContext) global.AudioContext = wrapAudioContext(global.AudioContext);
  if (global.webkitAudioContext) global.webkitAudioContext = wrapAudioContext(global.webkitAudioContext);

  function stopAllAudio() {
    for (const ctx of trackedContexts) {
      try {
        if (ctx && ctx.state !== 'closed' && typeof ctx.suspend === 'function') {
          ctx.suspend().catch(() => {});
        }
      } catch (_) {}
    }
  }

  global.addEventListener('pagehide', stopAllAudio);
  global.addEventListener('beforeunload', stopAllAudio);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopAllAudio();
    });
    // Ensure overscroll-behavior: none & crisp rendering on game pages
    document.addEventListener('DOMContentLoaded', () => {
      if (document.documentElement) {
        document.documentElement.style.overscrollBehavior = 'none';
      }
    });
  }

  global.NEON_ARCADE_AUDIO = {
    getSettings: () => ({ ...audioCfg }),
    setMuted: (m) => {
      audioCfg.muted = Boolean(m);
      saveGlobalAudio(audioCfg);
      trackedContexts.forEach(applyGlobalGain);
    },
    setVolume: (v) => {
      audioCfg.volume = Math.max(0, Math.min(1, Number(v) || 0));
      saveGlobalAudio(audioCfg);
      trackedContexts.forEach(applyGlobalGain);
    },
    stopAll: stopAllAudio
  };
})(window);
