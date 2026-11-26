// Canyon Run — sound, all synthesized with the Web Audio API. No audio
// files, no network: an engine hum, a ring chime, a landing jingle and a
// crash thud, built from oscillators and filtered noise. The context is
// created lazily on the first user gesture (autoplay policy) and every call
// is wrapped so a missing or blocked audio API can never break the game.

export function createAudio() {
  const api = {
    muted: false,
    ctx: null,
    engineOsc: null,
    engineGain: null,

    ensure() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          this.ctx = new AC();
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.value = 55;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;
          const gain = this.ctx.createGain();
          gain.gain.value = 0;
          osc.connect(filter).connect(gain).connect(this.ctx.destination);
          osc.start();
          this.engineOsc = osc;
          this.engineGain = gain;
        }
        if (this.ctx.state === 'suspended') void this.ctx.resume();
      } catch (_) { /* audio is best-effort */ }
    },

    setThrottle(throttle, speed01) {
      try {
        if (!this.ctx || !this.engineOsc || this.muted) return;
        const t = this.ctx.currentTime;
        this.engineOsc.frequency.setTargetAtTime(48 + throttle * 70 + speed01 * 25, t, 0.08);
        this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.045 + throttle * 0.03, t, 0.1);
      } catch (_) { /* no-op */ }
    },

    blip(freq, dur, type, vol, when = 0) {
      try {
        if (!this.ctx || this.muted) return;
        const t = this.ctx.currentTime + when;
        const osc = this.ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.05);
      } catch (_) { /* no-op */ }
    },

    ring(combo) {
      const base = 660 + Math.min(combo, 8) * 40;
      this.blip(base, 0.22, 'sine', 0.16);
      this.blip(base * 1.5, 0.3, 'sine', 0.12, 0.07);
    },

    land() {
      this.blip(523, 0.18, 'triangle', 0.14);
      this.blip(659, 0.18, 'triangle', 0.14, 0.1);
      this.blip(784, 0.32, 'triangle', 0.16, 0.2);
    },

    crash() {
      try {
        if (!this.ctx || this.muted) return;
        const t = this.ctx.currentTime;
        const len = Math.floor(this.ctx.sampleRate * 0.28);
        const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        src.connect(filter).connect(gain).connect(this.ctx.destination);
        src.start(t);
        this.blip(90, 0.3, 'sine', 0.2);
      } catch (_) { /* no-op */ }
    },

    toggleMute() {
      this.muted = !this.muted;
      try {
        if (this.engineGain) {
          this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.05, this.ctx.currentTime, 0.05);
        }
      } catch (_) { /* no-op */ }
      return this.muted;
    },
  };
  return api;
}
