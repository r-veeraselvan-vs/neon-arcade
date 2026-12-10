(function (global) {
  'use strict';

  class PetSound {
    constructor(settings) {
      this.settings = settings;
      this.ctx = null;
      this.mediaRecorder = null;
      this.recordedUrl = null;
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

    tone(f1, f2, dur, type = 'sine', gainVal = 0.13) {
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
        case 'tap': this.tone(520, 760, 0.1, 'sine', 0.13); break;
        case 'happy': this.tone(440, 960, 0.22, 'triangle', 0.15); break;
        case 'eat': this.tone(320, 480, 0.12, 'triangle', 0.14); break;
        case 'jump': this.tone(280, 620, 0.14, 'sine', 0.13); break;
        case 'sleep': this.tone(320, 180, 0.28, 'sine', 0.1); break;
        case 'clean': this.tone(640, 1180, 0.16, 'sine', 0.12); break;
        case 'reward': this.tone(520, 1180, 0.28, 'triangle', 0.16); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }

    speak(text) {
      if (!this.settings.sfx || !text) return false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          u.pitch = 1.35;
          u.rate = 1.05;
          u.volume = this.settings.volume;
          window.speechSynthesis.speak(u);
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }

    async startRecording() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
        return { ok: false, reason: 'Microphone recording is not supported in this browser.' };
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chunks = [];
        this.mediaRecorder = new MediaRecorder(stream);
        this.mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        this.mediaRecorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: 'audio/webm' });
          if (this.recordedUrl) URL.revokeObjectURL(this.recordedUrl);
          this.recordedUrl = URL.createObjectURL(blob);
        };
        this.mediaRecorder.start();
        return { ok: true };
      } catch {
        return { ok: false, reason: 'Microphone permission denied or unavailable.' };
      }
    }

    stopAndPlayRecording() {
      if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
        this.mediaRecorder.stop();
        setTimeout(() => {
          if (this.recordedUrl) {
            const audio = new Audio(this.recordedUrl);
            audio.volume = this.settings.volume;
            audio.play().catch(() => {});
          }
        }, 180);
        return true;
      }
      if (this.recordedUrl) {
        const audio = new Audio(this.recordedUrl);
        audio.volume = this.settings.volume;
        audio.play().catch(() => {});
        return true;
      }
      return false;
    }
  }

  global.NeonPetSound = PetSound;
})(window);
