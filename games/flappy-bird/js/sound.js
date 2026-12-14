(function (global) {
  'use strict';

  function createAudio(settings) {
    let ctx = null;

    function ensureCtx() {
      if (settings.muted) return null;
      if (global.NEON_ARCADE_AUDIO && global.NEON_ARCADE_AUDIO.getSettings().muted) return null;
      if (!ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function tone(freq, endFreq, dur, type, gainVal) {
      const c = ensureCtx();
      if (!c) return;
      const vol = Math.max(0, Math.min(1, settings.volume ?? 0.7));
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      gain.gain.setValueAtTime((gainVal || 0.14) * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    return {
      flap: () => tone(340, 620, 0.09, 'sine', 0.13),
      score: () => {
        tone(660, 880, 0.08, 'triangle', 0.14);
        setTimeout(() => tone(880, 1180, 0.11, 'triangle', 0.13), 55);
      },
      hit: () => tone(180, 55, 0.18, 'sawtooth', 0.2),
      gameOver: () => {
        tone(320, 180, 0.18, 'triangle', 0.16);
        setTimeout(() => tone(180, 85, 0.28, 'sawtooth', 0.16), 120);
      },
      click: () => tone(500, 680, 0.05, 'sine', 0.08),
      stop: () => {
        if (ctx && ctx.state !== 'closed' && typeof ctx.suspend === 'function') {
          ctx.suspend().catch(() => {});
        }
      }
    };
  }

  global.FLAPPY_BIRD_AUDIO = { createAudio };
})(window);
