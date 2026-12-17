/**
 * Interactive Screw-Thimble & Vernier Scale Component for G0940: Loom Micrometer.
 * Models a 0.0 to 10.0 mm precision micrometer (0.1 mm per discrete step)
 * with a rotating knurled brass thimble, main sleeve scale, and vernier drum readout.
 */

export const MIN_VERNIER_STEPS = 0;   // 0.0 mm
export const MAX_VERNIER_STEPS = 100; // 10.0 mm
export const VERNIER_STEP_MM = 0.1;

/**
 * Interactive micrometer entity linking user dial input to bridge calibration.
 */
export class MicrometerNode {
  /**
   * @param {{
   *   id: string,
   *   x: number,
   *   y: number,
   *   radius?: number,
   *   initialValue?: number,
   *   targetValue?: number | null,
   *   label?: string,
   *   axis?: 'elevation' | 'tilt' | 'extension',
   *   bridgeId?: string | null,
   * }} config
   */
  constructor(config) {
    if (!config?.id) {
      throw new Error('MicrometerNode requires an id.');
    }

    this.id = config.id;
    this.x = config.x;
    this.y = config.y;
    this.radius = config.radius ?? 62;
    this.label = config.label ?? 'ELEV';
    this.axis = config.axis ?? 'elevation';
    this.bridgeId = config.bridgeId ?? null;
    this.couplings = config.couplings ?? [];
    this.targetValue = config.targetValue ?? null;

    this._initialSteps = this._valueToSteps(config.initialValue ?? 5.0);
    this._steps = this._initialSteps;
    this.locked = false;
  }

  /** @returns {number} Integer step count in [0, 100]. */
  get steps() {
    return this._steps;
  }

  /** @returns {number} Calibrated vernier reading in [0.0, 10.0]. */
  get value() {
    return Number((this._steps * VERNIER_STEP_MM).toFixed(1));
  }

  /** @returns {number} Normalized [0, 1] progress across 0.0..10.0. */
  get normalized() {
    return this._steps / MAX_VERNIER_STEPS;
  }

  /**
   * Applies a discrete step delta, clamping to [0.0, 10.0].
   * @param {number} deltaSteps
   * @returns {{ changed: boolean, actualDelta: number, value: number }}
   */
  stepBy(deltaSteps) {
    const prev = this._steps;
    const next = Math.max(
      MIN_VERNIER_STEPS,
      Math.min(MAX_VERNIER_STEPS, Math.round(prev + deltaSteps))
    );
    this._steps = next;
    return {
      changed: next !== prev,
      actualDelta: next - prev,
      value: this.value,
    };
  }

  /**
   * Sets the micrometer directly to a millimeter value in [0.0, 10.0].
   * @param {number} valueMm
   */
  setValue(valueMm) {
    this._steps = this._valueToSteps(valueMm);
  }

  /**
   * Resets the micrometer back to its initial calibrated position.
   */
  reset() {
    this._steps = this._initialSteps;
    this.locked = false;
  }

  /**
   * Checks if the current value matches `targetValue` within tolerance.
   * @param {number} [toleranceMm=0.05]
   * @returns {boolean}
   */
  isAtTarget(toleranceMm = 0.05) {
    if (typeof this.targetValue !== 'number') {
      return false;
    }
    return Math.abs(this.value - this.targetValue) <= toleranceMm;
  }

  /**
   * Renders the rotating knurled brass thimble, main sleeve scale, and vernier drum readout.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ hovered?: boolean, selected?: boolean }} [options]
   */
  render(ctx, options = {}) {
    const isHovered = Boolean(options.hovered);
    const isSelected = Boolean(options.selected);
    const r = this.radius;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 1. Main sleeve scale barrel (extending to the left of the rotary thimble)
    const sleeveW = 104;
    const sleeveH = 30;
    const sleeveX = -r - sleeveW + 14;
    const sleeveY = -sleeveH * 0.5;

    const sleeveGrad = ctx.createLinearGradient(0, sleeveY, 0, sleeveY + sleeveH);
    sleeveGrad.addColorStop(0, '#9a7438');
    sleeveGrad.addColorStop(0.45, '#d8b46e');
    sleeveGrad.addColorStop(1, '#5e4219');

    ctx.fillStyle = sleeveGrad;
    ctx.fillRect(sleeveX, sleeveY, sleeveW, sleeveH);
    ctx.strokeStyle = '#3b260c';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(sleeveX, sleeveY, sleeveW, sleeveH);

    // Datum line on sleeve
    ctx.beginPath();
    ctx.moveTo(sleeveX + 8, 0);
    ctx.lineTo(sleeveX + sleeveW - 10, 0);
    ctx.strokeStyle = 'rgba(28, 17, 7, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Engraved 0..10 main sleeve graduations
    for (let mm = 0; mm <= 10; mm += 1) {
      const tx = sleeveX + 12 + (mm / 10) * (sleeveW - 26);
      const isMajor = mm % 5 === 0;
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.lineTo(tx, isMajor ? -10 : -6);
      ctx.strokeStyle = '#1f1308';
      ctx.lineWidth = isMajor ? 1.4 : 1;
      ctx.stroke();
    }

    // Sliding thimble collar indicator along sleeve
    const collarX = sleeveX + 12 + this.normalized * (sleeveW - 26);
    ctx.fillStyle = '#f8d88e';
    ctx.fillRect(collarX - 1.5, sleeveY + 2, 3, sleeveH - 4);

    // 2. Outer brushed brass thimble housing
    const bezelGrad = ctx.createLinearGradient(-r, -r, r, r);
    bezelGrad.addColorStop(0, '#dfba74');
    bezelGrad.addColorStop(0.5, '#8c662d');
    bezelGrad.addColorStop(1, '#c99b4c');

    ctx.beginPath();
    ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
    ctx.fillStyle = bezelGrad;
    ctx.fill();

    // Knurled rim notches rotating with steps
    const knurlOffset = this._steps * (Math.PI / 18);
    ctx.strokeStyle = 'rgba(42, 26, 10, 0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 24; i += 1) {
      const a = knurlOffset + (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r + 1), Math.sin(a) * (r + 1));
      ctx.lineTo(Math.cos(a) * (r + 6.5), Math.sin(a) * (r + 6.5));
      ctx.stroke();
    }

    // Recessed ebony vernier drum face
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#18110d';
    ctx.fill();
    ctx.lineWidth = isHovered || isSelected ? 2.2 : 1.4;
    ctx.strokeStyle = isHovered ? '#f7d894' : '#b88a44';
    ctx.stroke();

    // Accessibility focus ring when selected via keyboard/pointer
    if (isSelected) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 11, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(248, 216, 142, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // Engraved vernier drum ticks (50 subdivisions)
    for (let i = 0; i < 50; i += 1) {
      const a = (i / 50) * Math.PI * 2;
      const isMajor = i % 5 === 0;
      const inner = isMajor ? r - 13 : r - 7;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
      ctx.strokeStyle = isMajor ? 'rgba(232, 194, 122, 0.88)' : 'rgba(239, 228, 204, 0.28)';
      ctx.lineWidth = isMajor ? 1.5 : 1;
      ctx.stroke();
    }

    // Rotating vernier needle
    const pointerAngle = -Math.PI / 2 + this._steps * (Math.PI / 18);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(pointerAngle) * (r - 16), Math.sin(pointerAngle) * (r - 16));
    ctx.strokeStyle = '#f8d88e';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#d4a85c';
    ctx.fill();

    // 3. Vernier drum digital readout window (0.0 to 10.0)
    ctx.fillStyle = 'rgba(14, 10, 8, 0.92)';
    ctx.strokeStyle = 'rgba(184, 138, 68, 0.55)';
    ctx.lineWidth = 1;
    ctx.fillRect(-52, r + 12, 104, 24);
    ctx.strokeRect(-52, r + 12, 104, 24);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f3e7cf';
    ctx.font = '600 13px Consolas, "Courier New", monospace';
    ctx.fillText(`${this.label} ${this.value.toFixed(1)} mm`, 0, r + 24);

    ctx.restore();
  }

  /**
   * @param {number} valueMm
   * @returns {number}
   */
  _valueToSteps(valueMm) {
    const raw = Math.round(valueMm / VERNIER_STEP_MM);
    return Math.max(MIN_VERNIER_STEPS, Math.min(MAX_VERNIER_STEPS, raw));
  }
}
