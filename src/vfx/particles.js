/**
 * Particle Effects, Screen Shake, Silk Trail & Ghost Trajectory Preview
 * for G0940: Loom Micrometer.
 */

import { createMarble, stepMarblePhysics } from '../physics.js';

/**
 * Computes a short predicted marble trajectory during calibration.
 * @param {{ x: number, y: number, radius?: number }} spawn
 * @param {Array<object>} bridges
 * @param {number} [ticks=90]
 * @param {number} [sampleEvery=5]
 * @returns {Array<{ x: number, y: number }>}
 */
export function computeGhostTrajectory(spawn, bridges, ticks = 90, sampleEvery = 5) {
  const ghost = createMarble(spawn);
  const simBridges = bridges.map((b) => ({
    id: b.id,
    cx: b.cx,
    cy: b.cy,
    length: b.length,
    angleRad: b.angleRad,
    thickness: b.thickness,
    severed: b.severed,
    isReboundPad: b.isReboundPad,
    reboundVy: b.reboundVy,
    reboundVx: b.reboundVx,
  }));

  const points = [];
  for (let i = 0; i < ticks; i += 1) {
    const res = stepMarblePhysics(ghost, simBridges, 1 / 60);
    if (i % sampleEvery === 0) {
      points.push({ x: ghost.x, y: ghost.y });
    }
    if (res.fallen) break;
  }
  return points;
}

/**
 * Manages spark bursts, marble silk dust trail, and micro-screen shake.
 */
export class EffectsManager {
  constructor() {
    this.sparks = [];
    this.trail = [];
    this._shakeTimer = 0;
    this._shakeDuration = 0;
    this._shakeIntensity = 0;
    this._trailAccum = 0;
  }

  /**
   * Emits a golden spark burst at `(x, y)` (e.g. on exact-match refund).
   * @param {number} x
   * @param {number} y
   * @param {number} [count=18]
   */
  emitSparkBurst(x, y, count = 18) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const speed = 75 + Math.random() * 145;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 2 + Math.random() * 2.2,
      });
    }
  }

  /**
   * Emits a glowing silk dust trail dot behind the rolling marble.
   * @param {number} x
   * @param {number} y
   * @param {number} dt
   */
  recordTrail(x, y, dt) {
    this._trailAccum += dt;
    if (this._trailAccum < 0.025) return;
    this._trailAccum = 0;
    this.trail.push({
      x,
      y,
      life: 0.42,
      maxLife: 0.42,
      size: 4.5,
    });
  }

  /**
   * Triggers a micro-screen shake.
   * @param {number} [intensity=5]
   * @param {number} [duration=0.18]
   */
  triggerShake(intensity = 5, duration = 0.18) {
    this._shakeIntensity = Math.max(this._shakeIntensity, intensity);
    this._shakeDuration = Math.max(this._shakeDuration, duration);
    this._shakeTimer = this._shakeDuration;
  }

  /**
   * @returns {{ x: number, y: number }}
   */
  getShakeOffset() {
    if (this._shakeTimer <= 0 || this._shakeDuration <= 0) {
      return { x: 0, y: 0 };
    }
    const falloff = this._shakeTimer / this._shakeDuration;
    const mag = this._shakeIntensity * falloff;
    return {
      x: (Math.random() * 2 - 1) * mag,
      y: (Math.random() * 2 - 1) * mag,
    };
  }

  /**
   * Advances all particles and shake timers.
   * @param {number} dt
   */
  update(dt) {
    if (dt <= 0) return;

    if (this._shakeTimer > 0) {
      this._shakeTimer = Math.max(0, this._shakeTimer - dt);
      if (this._shakeTimer === 0) {
        this._shakeIntensity = 0;
        this._shakeDuration = 0;
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const p = this.sparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      p.vy += 280 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.trail.length - 1; i >= 0; i -= 1) {
      const t = this.trail[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.trail.splice(i, 1);
      }
    }
  }

  /**
   * Clears all active particles and shake.
   */
  clear() {
    this.sparks.length = 0;
    this.trail.length = 0;
    this._shakeTimer = 0;
    this._shakeIntensity = 0;
  }

  /**
   * Renders silk trail dots and golden spark bursts.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.save();
    for (const t of this.trail) {
      const alpha = Math.max(0, t.life / t.maxLife) * 0.45;
      ctx.fillStyle = `rgba(245, 210, 135, ${alpha})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.size * (t.life / t.maxLife), 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of this.sparks) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = `rgba(255, 224, 130, ${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Renders ghost trajectory preview dots during calibration.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array<{ x: number, y: number }>} points
   */
  renderGhostTrajectory(ctx, points) {
    ctx.save();
    for (let i = 0; i < points.length; i += 1) {
      const alpha = 0.42 * (1 - i / Math.max(1, points.length));
      ctx.fillStyle = `rgba(239, 228, 204, ${alpha})`;
      ctx.beginPath();
      ctx.arc(points[i].x, points[i].y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
