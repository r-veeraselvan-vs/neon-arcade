(function (global) {
  'use strict';

  class SlingshotSound {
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

    tone(f1, f2, dur, type = 'triangle', gainVal = 0.14) {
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
        case 'stretch': this.tone(180, 260, 0.06, 'sine', 0.06); break;
        case 'launch': this.tone(240, 620, 0.16, 'triangle', 0.16); break;
        case 'wood': this.tone(220, 110, 0.09, 'square', 0.11); break;
        case 'glass': this.tone(920, 1420, 0.11, 'sine', 0.13); break;
        case 'stone': this.tone(140, 70, 0.12, 'triangle', 0.14); break;
        case 'metal': this.tone(480, 320, 0.12, 'square', 0.12); break;
        case 'explosion': this.tone(160, 45, 0.32, 'sawtooth', 0.2); break;
        case 'ability': this.tone(440, 1180, 0.2, 'sine', 0.16); break;
        case 'enemyDefeat': this.tone(360, 780, 0.18, 'triangle', 0.15); break;
        case 'victory': this.tone(440, 1080, 0.38, 'triangle', 0.18); break;
        case 'fail': this.tone(280, 85, 0.38, 'sawtooth', 0.16); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }

    startBgm() {
      this.stopBgm();
      if (!this.settings.music || this.settings.volume <= 0) return;
      const notes = [220, 261.63, 329.63, 392, 329.63, 293.66];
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
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      }, 300);
    }

    stopBgm() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }
  }

  global.NeonSlingshotSound = SlingshotSound;
})(window);
