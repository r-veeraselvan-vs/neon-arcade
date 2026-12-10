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
      shoot: () => tone(520, 220, 0.07, 'triangle', 0.09),
      hit: () => tone(240, 140, 0.06, 'square', 0.08),
      ability: () => tone(380, 920, 0.18, 'sine', 0.14),
      loot: () => tone(620, 980, 0.1, 'triangle', 0.11),
      elim: () => tone(440, 880, 0.18, 'sawtooth', 0.13),
      zoneWarn: () => tone(310, 260, 0.2, 'sawtooth', 0.1),
      victory: () => {
        tone(523, 659, 0.14, 'triangle', 0.16);
        setTimeout(() => tone(784, 1046, 0.24, 'triangle', 0.16), 100);
      },
      defeat: () => tone(260, 75, 0.38, 'sawtooth', 0.17),
      click: () => tone(480, 660, 0.05, 'sine', 0.08)
    };
  }

  global.NEON_WILD_AUDIO = { createAudio };
})(window);
