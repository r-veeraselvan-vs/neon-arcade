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

  function injectSharedGamePolish() {
    if (typeof document === 'undefined') return;
    if (!document.getElementById('neon-arcade-enhance-css')) {
      const style = document.createElement('style');
      style.id = 'neon-arcade-enhance-css';
      style.textContent = `
        html, body { height: auto !important; min-height: 100%; overflow-y: auto !important; overflow-x: hidden !important; overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }
        body > div:first-of-type, body > main:first-of-type { height: calc(100dvh - 34px); min-height: 520px; }
        canvas { touch-action: none; }
        button, a, [role="button"] { touch-action: manipulation; }
        :focus-visible { outline: 2px solid #00f3ff !important; outline-offset: 2px !important; }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `;
      document.head.appendChild(style);
    }

    // Ensure icon-only buttons have accessible labels
    const iconLabels = {
      '🔊': 'Toggle Sound',
      '🔇': 'Toggle Sound',
      '⏸': 'Pause Game',
      '✕': 'Exit Game',
      '◀': 'Move Left',
      '▶': 'Move Right',
      '▼': 'Move Down',
      '↺': 'Rotate Counter-Clockwise',
      '↻': 'Rotate Clockwise',
      '⇄': 'Swap'
    };
    document.querySelectorAll('button').forEach((btn) => {
      if (!btn.getAttribute('aria-label')) {
        const txt = (btn.textContent || '').trim();
        if (iconLabels[txt]) btn.setAttribute('aria-label', iconLabels[txt]);
        else if (btn.title) btn.setAttribute('aria-label', btn.title);
      }
    });

    // Add compact 5-link footer bar on game pages if no footer exists
    if (!document.querySelector('footer')) {
      const f = document.createElement('footer');
      f.className = 'neon-arcade-game-footer';
      f.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;gap:12px;padding:4px 10px;background:rgba(5,8,22,0.94);border-top:1px solid rgba(0,243,255,0.2);font:600 11px/1.4 Inter,system-ui,sans-serif;color:#94a3b8;z-index:20;flex-shrink:0;';
      const links = [
        ['About Us', '../../about/index.html'],
        ['Contact Us', '../../contact/index.html'],
        ['Privacy Policy', '../../privacy-policy/index.html'],
        ['Terms & Conditions', '../../terms/index.html'],
        ['Disclaimer', '../../disclaimer/index.html']
      ];
      links.forEach(([label, href], idx) => {
        const a = document.createElement('a');
        a.href = href;
        a.textContent = label;
        a.style.cssText = 'color:#94a3b8;text-decoration:none;';
        f.appendChild(a);
        if (idx < links.length - 1) {
          const sep = document.createElement('span');
          sep.textContent = '|';
          sep.style.opacity = '0.45';
          f.appendChild(sep);
        }
      });
      document.body.appendChild(f);
    }
  }

  global.addEventListener('pagehide', stopAllAudio);
  global.addEventListener('beforeunload', stopAllAudio);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopAllAudio();
    });
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', injectSharedGamePolish);
    } else {
      injectSharedGamePolish();
    }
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
