/**
 * Tangled Warp Thread Hazard Entities for G0940: Loom Micrometer.
 * Animated sinusoidal swaying threads with tension pulses and circle-segment
 * collision detection that snaps the marble's run if intersected.
 */

import { closestPointOnSegment } from '../physics.js';

/**
 * Animated tangled warp thread obstacle.
 */
export class WarpThread {
  /**
   * @param {{
   *   id: string,
   *   x1: number,
   *   y1: number,
   *   x2: number,
   *   y2: number,
   *   swayAmplitude?: number,
   *   swayFrequency?: number,
   *   pulseSpeed?: number,
   *   phase?: number,
   *   thickness?: number,
   * }} config
   */
  constructor(config) {
    this.id = config.id;
    this.baseX1 = config.x1;
    this.baseY1 = config.y1;
    this.baseX2 = config.x2;
    this.baseY2 = config.y2;

    this.swayAmplitude = config.swayAmplitude ?? 18;
    this.swayFrequency = config.swayFrequency ?? 2.2;
    this.pulseSpeed = config.pulseSpeed ?? 4.5;
    this.phase = config.phase ?? 0;
    this.thickness = config.thickness ?? 4;

    this._elapsed = 0;
    this._tensionPulse = 0.5;
    this.triggered = false;

    const dx = this.baseX2 - this.baseX1;
    const dy = this.baseY2 - this.baseY1;
    const len = Math.hypot(dx, dy) || 1;
    this._nx = -dy / len;
    this._ny = dx / len;

    this.ax = this.baseX1;
    this.ay = this.baseY1;
    this.bx = this.baseX2;
    this.by = this.baseY2;
  }

  /**
   * Advances sinusoidal swaying and tension pulse animation.
   * @param {number} dt
   */
  update(dt) {
    if (dt <= 0) return;
    this._elapsed += dt;
    const sway = Math.sin(this._elapsed * this.swayFrequency + this.phase) * this.swayAmplitude;
    this._tensionPulse = 0.5 + 0.5 * Math.sin(this._elapsed * this.pulseSpeed + this.phase);

    this.ax = this.baseX1 + this._nx * sway;
    this.ay = this.baseY1 + this._ny * sway;
    this.bx = this.baseX2 + this._nx * sway;
    this.by = this.baseY2 + this._ny * sway;
  }

  /**
   * Checks if the marble intersects this live swayed warp thread.
   * @param {{ x: number, y: number, radius: number }} marble
   * @returns {boolean}
   */
  intersectsMarble(marble) {
    const closest = closestPointOnSegment(
      marble.x,
      marble.y,
      this.ax,
      this.ay,
      this.bx,
      this.by
    );
    const dx = marble.x - closest.x;
    const dy = marble.y - closest.y;
    const hitRadius = marble.radius + this.thickness * 0.5;
    return dx * dx + dy * dy <= hitRadius * hitRadius;
  }

  /**
   * Resets hazard triggered state.
   */
  reset() {
    this.triggered = false;
  }

  /**
   * Renders the glowing tangled warp thread with tension pulse aura.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.save();

    // Outer tension aura
    ctx.beginPath();
    ctx.moveTo(this.ax, this.ay);
    ctx.lineTo(this.bx, this.by);
    ctx.strokeStyle = `rgba(224, 72, 62, ${0.22 + this._tensionPulse * 0.28})`;
    ctx.lineWidth = this.thickness + 6 + this._tensionPulse * 3;
    ctx.stroke();

    // Core tangled silk filament
    ctx.beginPath();
    ctx.moveTo(this.ax, this.ay);
    ctx.lineTo(this.bx, this.by);
    ctx.strokeStyle = this.triggered ? '#ff9d76' : '#e85a4f';
    ctx.lineWidth = this.thickness;
    ctx.stroke();

    // Brass anchor knots at endpoints
    ctx.fillStyle = '#b88a44';
    ctx.beginPath();
    ctx.arc(this.ax, this.ay, 4, 0, Math.PI * 2);
    ctx.arc(this.bx, this.by, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
