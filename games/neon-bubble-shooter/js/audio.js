(function (global) {
  'use strict';

  function createAudio(save) {
    let ctx = null;
    let bgmTimer = null;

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

    function startMusic() {
      if (bgmTimer || save.settings.muted || !save.settings.music) return;
      const notes = [261.6, 329.6, 392.0, 493.9];
      let step = 0;
      bgmTimer = setInterval(() => {
        if (save.settings.muted || !save.settings.music) return;
        tone(notes[step % notes.length], notes[step % notes.length] * 1.01, 0.22, 'sine', 0.025);
        step += 1;
      }, 460);
    }

    function stopMusic() {
      if (bgmTimer) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
    }

    return {
      launch: () => tone(380, 740, 0.08, 'triangle', 0.11),
      collide: () => tone(260, 190, 0.05, 'sine', 0.08),
      pop: (count) => tone(480 + Math.min(count || 1, 8) * 55, 880, 0.13, 'triangle', 0.14),
      chain: (c) => tone(580 + Math.min(c, 6) * 70, 1180, 0.18, 'sine', 0.15),
      special: () => {
        tone(240, 880, 0.22, 'sawtooth', 0.15);
        setTimeout(() => tone(660, 1320, 0.2, 'triangle', 0.12), 70);
      },
      levelComplete: () => {
        tone(523, 659, 0.14, 'triangle', 0.16);
        setTimeout(() => tone(659, 1046, 0.24, 'triangle', 0.16), 100);
      },
      gameOver: () => tone(280, 75, 0.4, 'sawtooth', 0.18),
      click: () => tone(500, 680, 0.05, 'sine', 0.08),
      startMusic,
      stopMusic
    };
  }

  global.NEON_BUBBLE_AUDIO = { createAudio };
})(window);
