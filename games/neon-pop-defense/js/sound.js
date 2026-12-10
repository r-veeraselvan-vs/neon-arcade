(function (global) {
  'use strict';

  class PopSound {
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

    tone(f1, f2, dur, type = 'triangle', gainVal = 0.12) {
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
        case 'shoot': this.tone(540, 260, 0.06, 'triangle', 0.08); break;
        case 'frost': this.tone(720, 460, 0.09, 'sine', 0.08); break;
        case 'plasma': this.tone(360, 140, 0.12, 'sawtooth', 0.1); break;
        case 'sniper': this.tone(860, 200, 0.11, 'square', 0.1); break;
        case 'tesla': this.tone(680, 920, 0.08, 'sawtooth', 0.08); break;
        case 'pop': this.tone(620, 940, 0.07, 'sine', 0.1); break;
        case 'upgrade': this.tone(420, 880, 0.16, 'triangle', 0.13); break;
        case 'sell': this.tone(520, 320, 0.12, 'sine', 0.1); break;
        case 'wave': this.tone(340, 680, 0.2, 'triangle', 0.14); break;
        case 'boss': this.tone(180, 70, 0.35, 'sawtooth', 0.16); break;
        case 'victory': this.tone(440, 1080, 0.38, 'triangle', 0.18); break;
        case 'fail': this.tone(260, 85, 0.38, 'sawtooth', 0.16); break;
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
        g.gain.setValueAtTime(Math.max(0.001, 0.02 * this.settings.volume), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      }, 320);
    }

    stopBgm() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }
  }

  global.NeonPopSound = PopSound;
})(window);
