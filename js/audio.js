/**
 * Procedural Web Audio synthesizer for immersive jungle ambience & mountain bike foley.
 * Zero external audio files needed — works offline and starts cleanly on user interaction.
 */
export class JungleAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.initialized = false;
    this.masterGain = null;
    this.tireGain = null;
    this.tireFilter = null;
    this.windGain = null;
    this.birdTimer = 0;
    this.hubTimer = 0;
    this.plankTimer = 0;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.55 : 0.0;
    this.masterGain.connect(this.ctx.destination);

    // Create 2-second reusable white noise buffer
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // 1. Canopy Wind / Jungle Rustle
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 420;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.08;
    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSrc.start();

    // 2. Mountain Bike Tire Dirt Roll
    const tireSrc = this.ctx.createBufferSource();
    tireSrc.buffer = noiseBuffer;
    tireSrc.loop = true;
    this.tireFilter = this.ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 520;
    this.tireFilter.Q.value = 0.9;
    this.tireGain = this.ctx.createGain();
    this.tireGain.gain.value = 0.0;
    tireSrc.connect(this.tireFilter);
    this.tireFilter.connect(this.tireGain);
    this.tireGain.connect(this.masterGain);
    tireSrc.start();

    this.initialized = true;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(on ? 0.55 : 0.0, this.ctx.currentTime, 0.08);
    }
  }

  update(dt, { speed, grounded, riding, zone = 'dirt' }) {
    if (!this.initialized || !this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    const normSpeed = Math.min(1, speed / 30);

    // Tire noise adapts to terrain surface (dirt vs wood vs rock)
    const surfGain = zone === 'wood' ? 0.05 : zone === 'rock' ? 0.16 : 0.14;
    const surfFreq = zone === 'wood' ? 240 : zone === 'rock' ? 880 : 420;
    const targetTire = riding && grounded ? 0.02 + normSpeed * surfGain : 0.0;
    this.tireGain.gain.setTargetAtTime(targetTire, now, 0.06);
    this.tireFilter.frequency.setTargetAtTime(surfFreq + normSpeed * 560, now, 0.08);

    // Rhythmic hollow wooden plank clack when riding on North-Shore boardwalk!
    if (riding && grounded && zone === 'wood' && speed > 5) {
      this.plankTimer -= dt;
      if (this.plankTimer <= 0) {
        this.plankTimer = Math.max(0.055, 1.15 / Math.max(6, speed));
        this.playWoodPlankTick();
      }
    }

    // Wind rush increases at high speed
    this.windGain.gain.setTargetAtTime(0.06 + (riding ? normSpeed * 0.12 : 0), now, 0.1);

    // Periodic tropical jungle birds
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 2.4 + Math.random() * 4.2;
      this.playBirdChirp();
    }

    // Subtle MTB freehub ratchet clicks when coasting fast
    if (riding && speed > 10) {
      this.hubTimer -= dt;
      const interval = Math.max(0.032, 0.09 - normSpeed * 0.055);
      if (this.hubTimer <= 0) {
        this.hubTimer = interval;
        this.playHubClick();
      }
    }
  }

  playBirdChirp() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 1800 + Math.random() * 1400;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.88, now + 0.16);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playHubClick() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2400 + Math.random() * 350, now);
    gain.gain.setValueAtTime(0.014, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.015);
  }

  playWoodPlankTick() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165 + Math.random() * 35, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.04);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playLandingThump(intensity = 0.6) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    gain.gain.setValueAtTime(0.22 * Math.min(1, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}
