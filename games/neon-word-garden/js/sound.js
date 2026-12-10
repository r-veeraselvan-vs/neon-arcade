(function (global) {
  'use strict';

  class WordSound {
    constructor(settings) {
      this.settings = settings;
      this.ctx = null;
    }

    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    tone(f1, f2, dur, type = 'sine', gainVal = 0.12) {
      if (!this.settings.sfx || this.settings.volume <= 0) return;
      this.ensure();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      g.gain.setValueAtTime(Math.max(0.001, gainVal * this.settings.volume), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    play(name) {
      switch (name) {
        case 'select': this.tone(480, 620, 0.05, 'sine', 0.09); break;
        case 'word': this.tone(440, 880, 0.16, 'triangle', 0.15); break;
        case 'bonus': this.tone(560, 1120, 0.18, 'sine', 0.14); break;
        case 'bad': this.tone(240, 140, 0.12, 'sawtooth', 0.11); break;
        case 'hint': this.tone(620, 960, 0.14, 'sine', 0.12); break;
        case 'shuffle': this.tone(360, 520, 0.08, 'triangle', 0.1); break;
        case 'complete': this.tone(440, 1180, 0.38, 'triangle', 0.18); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }
  }

  global.NeonWordSound = WordSound;
})(window);
