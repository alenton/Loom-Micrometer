/**
 * Shuttle-Weft Bridge Linkage System for G0940: Loom Micrometer.
 * Links MicrometerNode vernier values (0.0 - 10.0) to narrow weaving bridges,
 * smoothly interpolating height (elevation), pitch angle (tilt), and horizontal span (extension).
 */

const DEG_TO_RAD = Math.PI / 180;
const DEFAULT_SMOOTH_SPEED = 14;

/**
 * Linearly interpolates between `a` and `b` by `t` in [0, 1].
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Dynamic weaving bridge entity whose geometry is driven by linked micrometers.
 */
export class WeavingBridge {
  /**
   * @param {{
   *   id: string,
   *   cx: number,
   *   cy: number,
   *   length: number,
   *   angleDeg?: number,
   *   thickness?: number,
   *   elevationRange?: [number, number],
   *   tiltRangeDeg?: [number, number],
   *   extensionRange?: [number, number],
   * }} config
   */
  constructor(config) {
    this.id = config.id;
    this.baseCx = config.cx;
    this.baseCy = config.cy;
    this.baseLength = config.length;
    this.baseAngleRad = (config.angleDeg ?? 0) * DEG_TO_RAD;
    this.thickness = config.thickness ?? 10;

    this.elevationRange = config.elevationRange ?? [100, -100];
    this.tiltRangeDeg = config.tiltRangeDeg ?? [-22, 22];
    this.extensionRange = config.extensionRange ?? [-60, 80];
    this.isReboundPad = Boolean(config.isReboundPad);
    this.reboundVy = config.reboundVy ?? null;
    this.reboundVx = config.reboundVx ?? null;
    this.driftAmplitudeX = config.driftAmplitudeX ?? 0;
    this.driftFrequency = config.driftFrequency ?? 0;
    this.driftPhase = config.driftPhase ?? 0;
    this._elapsed = 0;

    this.cx = this.baseCx;
    this.cy = this.baseCy;
    this.length = this.baseLength;
    this.angleRad = this.baseAngleRad;
    this.severed = false;

    this._targetCx = this.baseCx;
    this._targetCy = this.baseCy;
    this._targetLength = this.baseLength;
    this._targetAngleRad = this.baseAngleRad;
  }

  /**
   * Applies a normalized [0, 1] micrometer reading to the specified axis.
   * @param {'elevation' | 'tilt' | 'extension'} axis
   * @param {number} normalized
   */
  setAxisNormalized(axis, normalized) {
    const t = Math.max(0, Math.min(1, normalized));
    if (axis === 'elevation') {
      this._targetCy = this.baseCy + lerp(this.elevationRange[0], this.elevationRange[1], t);
    } else if (axis === 'tilt') {
      const deltaDeg = lerp(this.tiltRangeDeg[0], this.tiltRangeDeg[1], t);
      this._targetAngleRad = this.baseAngleRad + deltaDeg * DEG_TO_RAD;
    } else if (axis === 'extension') {
      const deltaLen = lerp(this.extensionRange[0], this.extensionRange[1], t);
      this._targetLength = Math.max(40, this.baseLength + deltaLen);
    }
  }

  /**
   * Applies a coupled mechanical offset (e.g. 2:1 ratio) on top of the primary target.
   * @param {'elevation' | 'tilt' | 'extension'} axis
   * @param {number} deltaNormalized
   */
  applyCoupledDelta(axis, deltaNormalized) {
    if (axis === 'elevation') {
      const span = this.elevationRange[1] - this.elevationRange[0];
      this._targetCy += span * deltaNormalized;
    } else if (axis === 'tilt') {
      const spanDeg = this.tiltRangeDeg[1] - this.tiltRangeDeg[0];
      this._targetAngleRad += spanDeg * deltaNormalized * DEG_TO_RAD;
    } else if (axis === 'extension') {
      const spanLen = this.extensionRange[1] - this.extensionRange[0];
      this._targetLength = Math.max(40, this._targetLength + spanLen * deltaNormalized);
    }
  }

  /**
   * Smoothly interpolates bridge geometry toward its calibrated targets.
   * @param {number} dt
   * @param {number} [smoothSpeed=DEFAULT_SMOOTH_SPEED]
   */
  update(dt, smoothSpeed = DEFAULT_SMOOTH_SPEED) {
    if (dt <= 0) return;
    this._elapsed += dt;
    const driftX =
      this.driftAmplitudeX !== 0
        ? Math.sin(this._elapsed * this.driftFrequency + this.driftPhase) * this.driftAmplitudeX
        : 0;
    const alpha = 1 - Math.exp(-smoothSpeed * dt);
    this.cx = lerp(this.cx, this._targetCx + driftX, alpha);
    this.cy = lerp(this.cy, this._targetCy, alpha);
    this.length = lerp(this.length, this._targetLength, alpha);
    this.angleRad = lerp(this.angleRad, this._targetAngleRad, alpha);
  }

  /**
   * Snaps current geometry immediately to target values.
   */
  snapToTarget() {
    this.cx = this._targetCx;
    this.cy = this._targetCy;
    this.length = this._targetLength;
    this.angleRad = this._targetAngleRad;
  }

  /**
   * Resets bridge to base uncalibrated state.
   */
  reset() {
    this.severed = false;
    this._targetCx = this.baseCx;
    this._targetCy = this.baseCy;
    this._targetLength = this.baseLength;
    this._targetAngleRad = this.baseAngleRad;
    this.snapToTarget();
  }
}

/**
 * Coordinates real-time linkage between MicrometerNode dials and WeavingBridge entities.
 */
export class BridgeLinkageSystem {
  /**
   * @param {Array<import('./micrometer.js').MicrometerNode>} micrometers
   * @param {Array<WeavingBridge>} bridges
   */
  constructor(micrometers = [], bridges = []) {
    this.micrometers = micrometers;
    this.bridges = bridges;
  }

  /**
   * Reads all micrometer vernier values and updates linked bridge targets,
   * including any coupled mechanical ratios.
   */
  syncTargets() {
    for (const dial of this.micrometers) {
      if (!dial.bridgeId) continue;
      const bridge = this.bridges.find((b) => b.id === dial.bridgeId);
      if (!bridge) continue;
      bridge.setAxisNormalized(dial.axis, dial.normalized);
    }

    for (const dial of this.micrometers) {
      if (!Array.isArray(dial.couplings)) continue;
      for (const coupling of dial.couplings) {
        const bridge = this.bridges.find((b) => b.id === coupling.bridgeId);
        if (!bridge) continue;
        bridge.applyCoupledDelta(
          coupling.axis,
          (dial.normalized - 0.5) * (coupling.ratio ?? 0.5)
        );
      }
    }
  }

  /**
   * Advances smooth bridge interpolation at fixed timestep.
   * @param {number} dt
   */
  update(dt) {
    this.syncTargets();
    for (const bridge of this.bridges) {
      bridge.update(dt);
    }
  }

  /**
   * Renders subtle silk tension linkage filaments from each micrometer to its bridge pivot.
   * @param {CanvasRenderingContext2D} ctx
   */
  drawLinkageFilaments(ctx) {
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(212, 168, 92, 0.24)';

    for (const dial of this.micrometers) {
      if (!dial.bridgeId) continue;
      const bridge = this.bridges.find((b) => b.id === dial.bridgeId);
      if (!bridge) continue;

      ctx.beginPath();
      ctx.moveTo(dial.x, dial.y - dial.radius);
      ctx.lineTo(bridge.cx, bridge.cy);
      ctx.stroke();
    }

    ctx.restore();
  }
}
