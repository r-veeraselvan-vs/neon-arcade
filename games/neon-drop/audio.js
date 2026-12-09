/**
 * NEON DROP — Web Audio API Synthesizer
 * Generates all sound effects programmatically with zero external assets.
 */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.activeVoices = 0;
    this.maxVoices = 12;
  }

  /**
   * Lazily initializes AudioContext on first user gesture.
   * Safe against browsers without Web Audio support.
   */
  init() {
    if (this.ctx) {
      this.resume();
      return true;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.35 : 0;
      this.masterGain.connect(this.ctx.destination);
      this.resume();
      return true;
    } catch (_err) {
      this.ctx = null;
      return false;
    }
  }

  /**
   * Resumes suspended AudioContext safely.
   */
  resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(isEnabled) {
    this.enabled = Boolean(isEnabled);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? 0.35 : 0,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) {
      this.init();
      this.playClick();
    }
    return this.enabled;
  }

  /**
   * Internal helper to schedule a single oscillator tone with voice limiting.
   */
  _playTone({
    type = 'sine',
    freqStart = 440,
    freqEnd = 440,
    duration = 0.15,
    gainPeak = 0.25,
    delay = 0
  }) {
    if (!this.enabled) return;
    if (!this.ctx && !this.init()) return;
    if (!this.ctx || !this.masterGain) return;
    if (this.activeVoices >= this.maxVoices) return;

    this.resume();

    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);

      this.activeVoices += 1;
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        osc.disconnect();
        gain.disconnect();
      };

      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (_err) {
      // Never let audio failures interrupt gameplay
    }
  }

  /** 1. Short rising electronic tone */
  playStart() {
    this._playTone({ type: 'triangle', freqStart: 280, freqEnd: 560, duration: 0.16, gainPeak: 0.26, delay: 0 });
    this._playTone({ type: 'sine', freqStart: 420, freqEnd: 840, duration: 0.2, gainPeak: 0.22, delay: 0.07 });
  }

  /** 2. Pleasant high-pitched chime for gem collection */
  playGem(comboCount = 1) {
    const step = Math.min(comboCount, 12);
    const baseFreq = 660 + step * 35;
    this._playTone({ type: 'sine', freqStart: baseFreq, freqEnd: baseFreq * 1.25, duration: 0.13, gainPeak: 0.22 });
    this._playTone({ type: 'triangle', freqStart: baseFreq * 1.5, freqEnd: baseFreq * 1.5, duration: 0.09, gainPeak: 0.12, delay: 0.03 });
  }

  /** 3. Multi-tone ascending sound for combo milestones */
  playCombo() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 1.04,
        duration: 0.14,
        gainPeak: 0.2,
        delay: idx * 0.055
      });
    });
  }

  /** 4. Futuristic activation sound for power-ups */
  playPowerUp() {
    this._playTone({ type: 'sawtooth', freqStart: 240, freqEnd: 960, duration: 0.26, gainPeak: 0.16, delay: 0 });
    this._playTone({ type: 'sine', freqStart: 480, freqEnd: 1280, duration: 0.24, gainPeak: 0.22, delay: 0.06 });
  }

  /** 5. Short low-frequency impact sound (shield hit / collision) */
  playCollision() {
    this._playTone({ type: 'sawtooth', freqStart: 150, freqEnd: 48, duration: 0.22, gainPeak: 0.34, delay: 0 });
    this._playTone({ type: 'square', freqStart: 95, freqEnd: 36, duration: 0.18, gainPeak: 0.2, delay: 0.02 });
  }

  /** 6. Descending electronic sound on game over */
  playGameOver() {
    const notes = [440, 349.23, 261.63, 164.81];
    notes.forEach((freq, idx) => {
      this._playTone({
        type: 'sawtooth',
        freqStart: freq,
        freqEnd: freq * 0.85,
        duration: 0.2,
        gainPeak: 0.2,
        delay: idx * 0.09
      });
    });
  }

  /** 7. Subtle UI click sound */
  playClick() {
    this._playTone({ type: 'sine', freqStart: 780, freqEnd: 520, duration: 0.05, gainPeak: 0.14 });
  }
}

window.AudioManager = AudioManager;
