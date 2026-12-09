/* ==========================================================================
   SNAKE REACTOR — Web Audio API Sound Synthesizer
   ========================================================================== */

export class AudioManager {
  constructor(initialEnabled = true) {
    this.enabled = Boolean(initialEnabled);
    this.ctx = null;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled && this.ctx && this.ctx.state === "running") {
      this.ctx.suspend().catch(() => {});
    } else if (this.enabled && this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  playTone({ freq = 440, endFreq = null, duration = 0.12, type = "sine", gain = 0.12, delay = 0 }) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== "running") return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const vol = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    vol.gain.setValueAtTime(0.001, now);
    vol.gain.linearRampToValueAtTime(gain, now + 0.012);
    vol.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(vol);
    vol.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playClick() {
    this.playTone({ freq: 620, endFreq: 860, duration: 0.055, type: "triangle", gain: 0.07 });
  }

  playStart() {
    this.playTone({ freq: 320, endFreq: 640, duration: 0.14, type: "sine", gain: 0.1 });
    this.playTone({ freq: 480, endFreq: 960, duration: 0.16, type: "triangle", gain: 0.09, delay: 0.09 });
  }

  playOrb() {
    this.playTone({ freq: 540, endFreq: 880, duration: 0.09, type: "sine", gain: 0.11 });
  }

  playBonus() {
    this.playTone({ freq: 660, endFreq: 990, duration: 0.1, type: "triangle", gain: 0.11 });
    this.playTone({ freq: 990, endFreq: 1320, duration: 0.14, type: "sine", gain: 0.1, delay: 0.08 });
  }

  playPowerUp() {
    this.playTone({ freq: 440, endFreq: 880, duration: 0.12, type: "sawtooth", gain: 0.08 });
    this.playTone({ freq: 660, endFreq: 1320, duration: 0.18, type: "sine", gain: 0.1, delay: 0.08 });
  }

  playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone({ freq: n, duration: 0.14, type: "triangle", gain: 0.09, delay: idx * 0.07 });
    });
  }

  playShieldBreak() {
    this.playTone({ freq: 420, endFreq: 160, duration: 0.22, type: "sawtooth", gain: 0.13 });
  }

  playGameOver() {
    this.playTone({ freq: 260, endFreq: 90, duration: 0.28, type: "sawtooth", gain: 0.14 });
    this.playTone({ freq: 180, endFreq: 55, duration: 0.36, type: "square", gain: 0.1, delay: 0.16 });
  }

  destroy() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
