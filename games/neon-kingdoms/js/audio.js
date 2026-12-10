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
      gain.gain.setValueAtTime((gainVal || 0.1) * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    return {
      build: () => tone(420, 680, 0.12, 'triangle', 0.12),
      collect: () => tone(660, 990, 0.1, 'sine', 0.11),
      deploy: () => tone(340, 520, 0.08, 'triangle', 0.1),
      hit: () => tone(220, 130, 0.05, 'square', 0.06),
      explode: () => tone(150, 45, 0.25, 'sawtooth', 0.15),
      victory: () => {
        tone(523, 659, 0.14, 'triangle', 0.16);
        setTimeout(() => tone(784, 1046, 0.24, 'triangle', 0.16), 100);
      },
      defeat: () => tone(280, 80, 0.35, 'sawtooth', 0.16),
      click: () => tone(480, 640, 0.05, 'sine', 0.08)
    };
  }

  global.NEON_KINGDOMS_AUDIO = { createAudio };
})(window);
