/**
 * Procedural Web Audio API Sound Synthesizer for G0940: Loom Micrometer.
 * Generates metallic ratchet clicks, harmonic brass bell chimes, marble rolling hum,
 * warp-thread snap, and victory fanfare with a mute toggle.
 */

/**
 * Zero-dependency Web Audio API procedural synthesizer.
 */
export class SoundSynthesizer {
  constructor() {
    this._ctx = null;
    this._masterGain = null;
    this._muted = false;
    this._humOsc = null;
    this._humGain = null;
  }

  /** @returns {boolean} */
  get isMuted() {
    return this._muted;
  }

  /**
   * Toggles mute state and silences active hum immediately when muted.
   * @returns {boolean} New mute state.
   */
  toggleMute() {
    this._muted = !this._muted;
    if (this._masterGain && this._ctx) {
      this._masterGain.gain.setTargetAtTime(
        this._muted ? 0 : 0.45,
        this._ctx.currentTime,
        0.02
      );
    }
    return this._muted;
  }

  /**
   * Lazily initializes or resumes the AudioContext on user gesture.
   * @returns {AudioContext | null}
   */
  unlock() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this._ctx) {
      this._ctx = new AudioCtx();
      this._masterGain = this._ctx.createGain();
      this._masterGain.gain.value = this._muted ? 0 : 0.45;
      this._masterGain.connect(this._ctx.destination);
    }

    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }

    return this._ctx;
  }

  /**
   * Crisp metallic ratchet click on discrete dial step.
   */
  playDialClick() {
    const ctx = this.unlock();
    if (!ctx || this._muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1750, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.028);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

    osc.connect(gain);
    gain.connect(this._masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  /**
   * Harmonic brass bell chime on exact-match vernier refund.
   */
  playRefundChime() {
    const ctx = this.unlock();
    if (!ctx || this._muted) return;

    const now = ctx.currentTime;
    const partials = [523.25, 659.25, 783.99, 1046.5];

    partials.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.035);

      gain.gain.setValueAtTime(0.001, now + idx * 0.035);
      gain.gain.linearRampToValueAtTime(0.14 / (idx * 0.4 + 1), now + idx * 0.035 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.035 + 0.48);

      osc.connect(gain);
      gain.connect(this._masterGain);
      osc.start(now + idx * 0.035);
      osc.stop(now + idx * 0.035 + 0.5);
    });
  }

  /**
   * Updates continuous marble rolling hum based on grounded speed.
   * @param {number} speed
   * @param {boolean} grounded
   */
  updateRollingHum(speed, grounded) {
    const ctx = this._ctx;
    if (!ctx || this._muted) return;

    if (!this._humOsc || !this._humGain) {
      this._humOsc = ctx.createOscillator();
      this._humGain = ctx.createGain();
      this._humOsc.type = 'sine';
      this._humOsc.frequency.value = 95;
      this._humGain.gain.value = 0;
      this._humOsc.connect(this._humGain);
      this._humGain.connect(this._masterGain);
      this._humOsc.start();
    }

    const now = ctx.currentTime;
    const targetGain = grounded && speed > 15 ? Math.min(0.12, (speed / 450) * 0.12) : 0;
    const targetFreq = 85 + Math.min(110, speed * 0.22);

    this._humGain.gain.setTargetAtTime(targetGain, now, 0.04);
    this._humOsc.frequency.setTargetAtTime(targetFreq, now, 0.05);
  }

  /**
   * Silences the marble rolling hum immediately.
   */
  stopRollingHum() {
    if (this._humGain && this._ctx) {
      this._humGain.gain.setTargetAtTime(0, this._ctx.currentTime, 0.02);
    }
  }

  /**
   * Sharp plucked thread snap when a tangled warp thread severs the run.
   */
  playWarpSnap() {
    const ctx = this.unlock();
    if (!ctx || this._muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.16);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this._masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /**
   * Ascending brass arpeggio fanfare on level win / victory.
   */
  playVictoryFanfare() {
    const ctx = this.unlock();
    if (!ctx || this._muted) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);

      osc.connect(gain);
      gain.connect(this._masterGain);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  }
}
