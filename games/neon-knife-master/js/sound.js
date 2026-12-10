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
      gain.gain.setValueAtTime((gainVal || 0.14) * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    return {
      launch: () => tone(420, 780, 0.08, 'triangle', 0.1),
      impact: (combo) => tone(260 + Math.min(combo || 0, 8) * 35, 140, 0.1, 'square', 0.14),
      combo: (c) => tone(520 + Math.min(c, 8) * 55, 880, 0.16, 'sine', 0.14),
      bossHit: () => tone(190, 90, 0.15, 'sawtooth', 0.18),
      stageComplete: () => {
        tone(523, 659, 0.12, 'triangle', 0.16);
        setTimeout(() => tone(659, 1046, 0.2, 'triangle', 0.16), 90);
      },
      bossDefeat: () => {
        tone(392, 784, 0.18, 'sine', 0.2);
        setTimeout(() => tone(523, 1046, 0.28, 'triangle', 0.2), 110);
      },
      fail: () => {
        tone(240, 65, 0.32, 'sawtooth', 0.22);
        tone(160, 45, 0.35, 'square', 0.16);
      },
      click: () => tone(500, 680, 0.05, 'sine', 0.08)
    };
  }

  global.NEON_KNIFE_AUDIO = { createAudio };
})(window);
