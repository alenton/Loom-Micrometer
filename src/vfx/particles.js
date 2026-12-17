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

const MAX_SPARK_POOL = 96;
const MAX_TRAIL_POOL = 48;

/**
 * Manages spark bursts, marble silk dust trail, and micro-screen shake
 * using pre-allocated object pools for zero-GC updates.
 */
export class EffectsManager {
  constructor() {
    this.sparks = Array.from({ length: MAX_SPARK_POOL }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.7,
      size: 2,
    }));
    this.trail = Array.from({ length: MAX_TRAIL_POOL }, () => ({
      active: false,
      x: 0,
      y: 0,
      life: 0,
      maxLife: 0.42,
      size: 4.5,
    }));
    this._sparkCursor = 0;
    this._trailCursor = 0;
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
      const p = this.sparks[this._sparkCursor];
      this._sparkCursor = (this._sparkCursor + 1) % MAX_SPARK_POOL;

      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const speed = 75 + Math.random() * 145;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 30;
      p.life = 0.45 + Math.random() * 0.25;
      p.maxLife = 0.7;
      p.size = 2 + Math.random() * 2.2;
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

    const t = this.trail[this._trailCursor];
    this._trailCursor = (this._trailCursor + 1) % MAX_TRAIL_POOL;
    t.active = true;
    t.x = x;
    t.y = y;
    t.life = 0.42;
    t.maxLife = 0.42;
    t.size = 4.5;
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

    for (let i = 0; i < MAX_SPARK_POOL; i += 1) {
      const p = this.sparks[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += 280 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = 0; i < MAX_TRAIL_POOL; i += 1) {
      const t = this.trail[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
      }
    }
  }

  /**
   * Clears all active particles and shake.
   */
  clear() {
    for (let i = 0; i < MAX_SPARK_POOL; i += 1) this.sparks[i].active = false;
    for (let i = 0; i < MAX_TRAIL_POOL; i += 1) this.trail[i].active = false;
    this._shakeTimer = 0;
    this._shakeIntensity = 0;
  }

  /**
   * Renders silk trail dots and golden spark bursts.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.save();
    for (let i = 0; i < MAX_TRAIL_POOL; i += 1) {
      const t = this.trail[i];
      if (!t.active) continue;
      const alpha = Math.max(0, t.life / t.maxLife) * 0.45;
      ctx.fillStyle = `rgba(245, 210, 135, ${alpha})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.size * (t.life / t.maxLife), 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < MAX_SPARK_POOL; i += 1) {
      const p = this.sparks[i];
      if (!p.active) continue;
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
