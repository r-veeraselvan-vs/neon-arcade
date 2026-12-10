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
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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
      gain.gain.setValueAtTime((gainVal || 0.12) * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    return {
      move: () => tone(320, 360, 0.04, 'triangle', 0.06),
      rotate: () => tone(480, 620, 0.06, 'sine', 0.08),
      softDrop: () => tone(240, 210, 0.03, 'triangle', 0.05),
      hardDrop: () => tone(190, 90, 0.1, 'square', 0.14),
      lineClear: (count) => {
        const base = 440 + count * 80;
        tone(base, base * 1.4, 0.18, 'triangle', 0.16);
      },
      combo: (c) => tone(560 + Math.min(c, 6) * 60, 960, 0.16, 'sine', 0.14),
      levelUp: () => {
        tone(523, 659, 0.12, 'triangle', 0.15);
        setTimeout(() => tone(784, 1046, 0.2, 'triangle', 0.15), 90);
      },
      gameOver: () => tone(300, 80, 0.4, 'sawtooth', 0.18),
      click: () => tone(500, 680, 0.05, 'sine', 0.08)
    };
  }

  global.NEON_TETRIS_AUDIO = { createAudio };
})(window);
