(function (global) {
  'use strict';

  class JungleSound {
    constructor(settings) {
      this.settings = settings;
      this.ctx = null;
      this.bgmTimer = null;
      this.step = 0;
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

    tone(f1, f2, dur, type = 'triangle', gainVal = 0.13) {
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
        case 'lane': this.tone(320, 440, 0.06, 'sine', 0.1); break;
        case 'jump': this.tone(280, 620, 0.14, 'triangle', 0.14); break;
        case 'slide': this.tone(420, 180, 0.12, 'sine', 0.11); break;
        case 'coin': this.tone(760, 1180, 0.08, 'sine', 0.12); break;
        case 'crystal': this.tone(540, 1340, 0.16, 'triangle', 0.14); break;
        case 'powerup': this.tone(440, 1280, 0.22, 'sine', 0.16); break;
        case 'nearmiss': this.tone(660, 880, 0.09, 'triangle', 0.1); break;
        case 'hit': this.tone(200, 75, 0.28, 'sawtooth', 0.16); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }

    startBgm() {
      this.stopBgm();
      if (!this.settings.music || this.settings.volume <= 0) return;
      const notes = [196, 246.94, 293.66, 392, 329.63, 246.94];
      this.bgmTimer = window.setInterval(() => {
        if (!this.settings.music || !this.ctx || this.ctx.state !== 'running') return;
        const n = notes[this.step % notes.length];
        this.step++;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n, now);
        g.gain.setValueAtTime(Math.max(0.001, 0.022 * this.settings.volume), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.22);
      }, 240);
    }

    stopBgm() {
      if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
    }
  }

  global.NeonJungleSound = JungleSound;
})(window);
