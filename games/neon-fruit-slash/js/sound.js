(function (global) {
  'use strict';

  function createAudio(save) {
    let ctx = null;

    function ensureCtx() {
      if (save.settings.muted) return null;
      if (!ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function tone(freq, endFreq, dur, type, gainVal) {
      const c = ensureCtx();
      if (!c) return;
      const vol = Math.max(0, Math.min(1, save.settings.volume ?? 0.7));
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      gain.gain.setValueAtTime((gainVal || 0.16) * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    return {
      slash: () => tone(520, 180, 0.08, 'triangle', 0.08),
      slice: (critical) => {
        tone(critical ? 880 : 620, critical ? 1320 : 280, 0.14, 'sawtooth', 0.15);
        if (critical) tone(1100, 1760, 0.18, 'sine', 0.14);
      },
      combo: (count) => {
        const base = 440 + Math.min(count, 8) * 65;
        tone(base, base * 1.35, 0.2, 'triangle', 0.16);
      },
      freeze: () => tone(920, 420, 0.16, 'sine', 0.14),
      special: () => {
        tone(523, 1046, 0.22, 'sine', 0.16);
        setTimeout(() => tone(784, 1568, 0.22, 'triangle', 0.14), 70);
      },
      bomb: () => {
        tone(160, 32, 0.45, 'sawtooth', 0.28);
        tone(95, 25, 0.5, 'square', 0.2);
      },
      click: () => tone(480, 640, 0.06, 'sine', 0.08),
      gameOver: () => tone(320, 110, 0.4, 'triangle', 0.18)
    };
  }

  global.NEON_FRUIT_AUDIO = { createAudio };
})(window);
