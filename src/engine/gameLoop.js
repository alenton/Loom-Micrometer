/**
 * Fixed-timestep animation loop with delta-time clamping for G0940.
 */

export const DEFAULT_FIXED_DT = 1 / 60;
export const DEFAULT_MAX_FRAME_DT = 0.05;
export const DEFAULT_MAX_SUBSTEPS = 8;

/**
 * Coordinates fixed-step simulation ticks and per-frame rendering via rAF.
 */
export class GameLoop {
  /**
   * @param {{
   *   onFixedUpdate: (fixedDt: number) => void,
   *   onRender: (alpha: number, frameDt: number, elapsedSeconds: number) => void,
   *   fixedDt?: number,
   *   maxFrameDt?: number,
   *   maxSubSteps?: number,
   * }} config
   */
  constructor(config) {
    if (typeof config?.onFixedUpdate !== 'function') {
      throw new Error('GameLoop requires an onFixedUpdate callback.');
    }
    if (typeof config?.onRender !== 'function') {
      throw new Error('GameLoop requires an onRender callback.');
    }

    this.onFixedUpdate = config.onFixedUpdate;
    this.onRender = config.onRender;
    this.fixedDt = config.fixedDt ?? DEFAULT_FIXED_DT;
    this.maxFrameDt = config.maxFrameDt ?? DEFAULT_MAX_FRAME_DT;
    this.maxSubSteps = config.maxSubSteps ?? DEFAULT_MAX_SUBSTEPS;

    this._running = false;
    this._rafId = null;
    this._lastTimestamp = 0;
    this._accumulator = 0;
    this._elapsedSeconds = 0;
    this._tickCount = 0;
    this._frameCount = 0;
    this._fps = 60;

    this._handleFrame = this._handleFrame.bind(this);
  }

  /** @returns {boolean} */
  get running() {
    return this._running;
  }

  /** @returns {number} */
  get elapsedSeconds() {
    return this._elapsedSeconds;
  }

  /** @returns {number} */
  get tickCount() {
    return this._tickCount;
  }

  /** @returns {number} */
  get frameCount() {
    return this._frameCount;
  }

  /** @returns {number} */
  get fps() {
    return this._fps;
  }

  /**
   * Starts the requestAnimationFrame loop.
   */
  start() {
    if (this._running) {
      return;
    }

    this._running = true;
    this._lastTimestamp = performance.now();
    this._accumulator = 0;
    this._rafId = window.requestAnimationFrame(this._handleFrame);
  }

  /**
   * Stops the animation loop and clears any pending frame callback.
   */
  stop() {
    if (!this._running) {
      return;
    }

    this._running = false;
    if (this._rafId !== null) {
      window.cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  /**
   * Advances simulation and rendering by a given timestamp (milliseconds).
   * Exposed cleanly for both rAF callbacks and deterministic stepping.
   * @param {number} nowMs
   */
  step(nowMs) {
    if (!Number.isFinite(nowMs)) {
      return;
    }
    const rawDt = (nowMs - this._lastTimestamp) / 1000;
    this._lastTimestamp = nowMs;

    const safeDt = Number.isFinite(rawDt) ? rawDt : 0;
    const clampedDt = Math.min(Math.max(safeDt, 0), this.maxFrameDt);
    this._elapsedSeconds += clampedDt;
    this._accumulator += clampedDt;
    this._frameCount += 1;

    if (clampedDt > 0) {
      const instantFps = 1 / clampedDt;
      this._fps = this._fps * 0.9 + instantFps * 0.1;
    }

    let subSteps = 0;
    while (this._accumulator >= this.fixedDt && subSteps < this.maxSubSteps) {
      this.onFixedUpdate(this.fixedDt);
      this._accumulator -= this.fixedDt;
      this._tickCount += 1;
      subSteps += 1;
    }

    // Drop excess accumulated time if maxSubSteps was reached to prevent spiral of death.
    if (subSteps === this.maxSubSteps && this._accumulator >= this.fixedDt) {
      this._accumulator = 0;
    }

    const alpha = this._accumulator / this.fixedDt;
    this.onRender(alpha, clampedDt, this._elapsedSeconds);
  }

  /**
   * @param {number} nowMs
   */
  _handleFrame(nowMs) {
    if (!this._running) {
      return;
    }

    this.step(nowMs);
    if (this._running) {
      this._rafId = window.requestAnimationFrame(this._handleFrame);
    }
  }
}
