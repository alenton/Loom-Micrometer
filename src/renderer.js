/**
 * Procedural Tapestry Loft Renderer for G0940: Loom Micrometer.
 * Renders woven tapestry parallax threads, brushed brass micrometer housings,
 * engraved vernier tick marks, and warm lantern lighting.
 */

import { getBridgeGeometry } from './physics.js';

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

/**
 * Encapsulates all procedural 2D Canvas rendering for the tapestry loft.
 */
export class LoomRenderer {
  /**
   * @param {number} [width=LOGICAL_WIDTH]
   * @param {number} [height=LOGICAL_HEIGHT]
   */
  constructor(width = LOGICAL_WIDTH, height = LOGICAL_HEIGHT) {
    this.width = width;
    this.height = height;
    this._staticBackdropCache = null;
  }

  /**
   * Pre-renders the static mahogany/indigo void and engraved brass vernier frame
   * onto an offscreen canvas for zero-allocation per-frame blitting.
   * @returns {HTMLCanvasElement | null}
   */
  _getStaticBackdrop() {
    if (this._staticBackdropCache) {
      return this._staticBackdropCache;
    }
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = this.width;
    offscreen.height = this.height;
    const octx = offscreen.getContext('2d');
    if (!octx) return null;

    const bg = octx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.36,
      48,
      this.width * 0.5,
      this.height * 0.5,
      this.width * 0.78
    );
    bg.addColorStop(0, '#2a1c15');
    bg.addColorStop(0.45, '#171219');
    bg.addColorStop(1, '#090706');
    octx.fillStyle = bg;
    octx.fillRect(0, 0, this.width, this.height);

    octx.strokeStyle = 'rgba(184, 138, 68, 0.42)';
    octx.lineWidth = 1.5;
    octx.strokeRect(20, 20, this.width - 40, this.height - 40);

    octx.strokeStyle = 'rgba(226, 185, 111, 0.34)';
    octx.lineWidth = 1;
    for (let x = 64; x <= this.width - 64; x += 16) {
      const isMajor = (x - 64) % 64 === 0;
      const tickLen = isMajor ? 11 : 5;
      octx.beginPath();
      octx.moveTo(x + 0.5, 20);
      octx.lineTo(x + 0.5, 20 + tickLen);
      octx.moveTo(x + 0.5, this.height - 20);
      octx.lineTo(x + 0.5, this.height - 20 - tickLen);
      octx.stroke();
    }

    this._staticBackdropCache = offscreen;
    return offscreen;
  }

  /**
   * Renders the full atmospheric tapestry-loft backdrop with parallax threads
   * and warm overhead lantern lighting.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ elapsedSeconds: number, pointerX?: number, pointerY?: number }} [env]
   */
  drawLoftBackdrop(ctx, env = { elapsedSeconds: 0 }) {
    const elapsed = env.elapsedSeconds ?? 0;
    const px = ((env.pointerX ?? this.width * 0.5) - this.width * 0.5) / (this.width * 0.5);
    const py = ((env.pointerY ?? this.height * 0.5) - this.height * 0.5) / (this.height * 0.5);

    // 1. Blit cached static mahogany/indigo backdrop + brass frame
    const cached = this._getStaticBackdrop();
    if (cached) {
      ctx.drawImage(cached, 0, 0, this.width, this.height);
    } else {
      const bg = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.36,
        48,
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.78
      );
      bg.addColorStop(0, '#2a1c15');
      bg.addColorStop(0.45, '#171219');
      bg.addColorStop(1, '#090706');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 2. Far parallax woven tapestry threads
    this._drawParallaxWeave(ctx, elapsed, px * 6, py * 4, 48, 0.045, 'rgba(184, 138, 68, 0.08)');
    // 3. Near parallax silk & indigo threads
    this._drawParallaxWeave(ctx, elapsed * 0.7, px * 14, py * 9, 96, 0.075, 'rgba(239, 228, 204, 0.055)');

    // 4. Warm flickering lantern light pools
    this._drawLanternLight(ctx, this.width * 0.24, 92, 340, elapsed, 0);
    this._drawLanternLight(ctx, this.width * 0.76, 92, 340, elapsed, 2.1);

    // 5. Outer brass vernier frame & engraved border ticks
    ctx.save();
    ctx.strokeStyle = 'rgba(184, 138, 68, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 20, this.width - 40, this.height - 40);

    ctx.strokeStyle = 'rgba(226, 185, 111, 0.34)';
    ctx.lineWidth = 1;
    for (let x = 64; x <= this.width - 64; x += 16) {
      const isMajor = (x - 64) % 64 === 0;
      const tickLen = isMajor ? 11 : 5;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 20);
      ctx.lineTo(x + 0.5, 20 + tickLen);
      ctx.moveTo(x + 0.5, this.height - 20);
      ctx.lineTo(x + 0.5, this.height - 20 - tickLen);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Draws a mahogany & brass weaving bridge with silk guide filament.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} bridge
   */
  drawWeavingBridge(ctx, bridge) {
    const geom = getBridgeGeometry(bridge);
    const angle = Math.atan2(geom.by - geom.ay, geom.bx - geom.ax);
    const cx = (geom.ax + geom.bx) * 0.5;
    const cy = (geom.ay + geom.by) * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Mahogany beam body
    const beamGrad = ctx.createLinearGradient(0, -geom.halfThickness, 0, geom.halfThickness);
    beamGrad.addColorStop(0, '#6a3b20');
    beamGrad.addColorStop(0.5, '#472512');
    beamGrad.addColorStop(1, '#2b160b');

    ctx.fillStyle = beamGrad;
    ctx.fillRect(-geom.length * 0.5, -geom.halfThickness, geom.length, geom.thickness);

    ctx.strokeStyle = '#d4a85c';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-geom.length * 0.5, -geom.halfThickness, geom.length, geom.thickness);

    // Top glowing silk track filament (crimson-gold for rebound pads)
    ctx.beginPath();
    ctx.moveTo(-geom.length * 0.5 + 5, -geom.halfThickness + 2);
    ctx.lineTo(geom.length * 0.5 - 5, -geom.halfThickness + 2);
    ctx.strokeStyle = bridge.isReboundPad ? '#ff8b7b' : 'rgba(248, 228, 178, 0.78)';
    ctx.lineWidth = bridge.isReboundPad ? 2.4 : 1.3;
    ctx.stroke();

    // Brass end-cap rivets
    ctx.fillStyle = '#e2b96f';
    ctx.beginPath();
    ctx.arc(-geom.length * 0.5 + 6, 0, 2.3, 0, Math.PI * 2);
    ctx.arc(geom.length * 0.5 - 6, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Draws the rolling brass/glass marble with specular highlight and spin line.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number, radius: number, angle: number }} marble
   */
  drawMarble(ctx, marble) {
    ctx.save();
    ctx.translate(marble.x, marble.y);

    const grad = ctx.createRadialGradient(
      -marble.radius * 0.34,
      -marble.radius * 0.36,
      2,
      0,
      0,
      marble.radius
    );
    grad.addColorStop(0, '#fff7dc');
    grad.addColorStop(0.42, '#d8ac5e');
    grad.addColorStop(1, '#583b14');

    ctx.beginPath();
    ctx.arc(0, 0, marble.radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = '#f5d287';
    ctx.stroke();

    ctx.rotate(marble.angle);
    ctx.beginPath();
    ctx.moveTo(-marble.radius * 0.65, 0);
    ctx.lineTo(marble.radius * 0.65, 0);
    ctx.strokeStyle = 'rgba(42, 24, 10, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Draws a brushed brass micrometer screw-thimble dial with engraved vernier ticks.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ id: string, x: number, y: number, radius: number, steps: number, label?: string }} dial
   * @param {{ hovered?: boolean, selected?: boolean }} [options]
   */
  drawMicrometerDial(ctx, dial, options = {}) {
    const isHovered = Boolean(options.hovered);
    const isSelected = Boolean(options.selected);

    ctx.save();
    ctx.translate(dial.x, dial.y);

    // Outer brushed brass housing bezel
    const bezelGrad = ctx.createLinearGradient(-dial.radius, -dial.radius, dial.radius, dial.radius);
    bezelGrad.addColorStop(0, '#d8b068');
    bezelGrad.addColorStop(0.5, '#8c662d');
    bezelGrad.addColorStop(1, '#c99b4c');

    ctx.beginPath();
    ctx.arc(0, 0, dial.radius + 7, 0, Math.PI * 2);
    ctx.fillStyle = bezelGrad;
    ctx.fill();

    // Recessed dark ebony dial face
    ctx.beginPath();
    ctx.arc(0, 0, dial.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#18110d';
    ctx.fill();
    ctx.lineWidth = isHovered || isSelected ? 2.2 : 1.4;
    ctx.strokeStyle = isHovered ? '#f7d894' : '#b88a44';
    ctx.stroke();

    // Engraved vernier tick marks
    for (let i = 0; i < 36; i += 1) {
      const angle = (i / 36) * Math.PI * 2;
      const isMajor = i % 3 === 0;
      const inner = isMajor ? dial.radius - 14 : dial.radius - 7;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * (dial.radius - 2), Math.sin(angle) * (dial.radius - 2));
      ctx.strokeStyle = isMajor ? 'rgba(232, 194, 122, 0.85)' : 'rgba(239, 228, 204, 0.28)';
      ctx.lineWidth = isMajor ? 1.5 : 1;
      ctx.stroke();
    }

    // Brass indicator needle
    const pointerAngle = -Math.PI / 2 + dial.steps * (Math.PI / 18);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(
      Math.cos(pointerAngle) * (dial.radius - 17),
      Math.sin(pointerAngle) * (dial.radius - 17)
    );
    ctx.strokeStyle = '#f8d88e';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#d4a85c';
    ctx.fill();

    // Engraved millimeter readout
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f3e7cf';
    ctx.font = '600 14px Consolas, "Courier New", monospace';
    ctx.fillText(`${dial.label ?? 'ELEV'} ${(dial.steps * 0.1).toFixed(1)} mm`, 0, dial.radius + 14);

    ctx.restore();
  }

  /**
   * Draws the title emblem on the TITLE state.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} elapsedSeconds
   */
  drawTitleEmblem(ctx, elapsedSeconds) {
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    const pulse = 0.5 + 0.5 * Math.sin(elapsedSeconds * 1.8);

    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 240);
    glow.addColorStop(0, `rgba(218, 172, 92, ${0.15 + pulse * 0.06})`);
    glow.addColorStop(1, 'rgba(218, 172, 92, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(212, 168, 92, ${0.38 + pulse * 0.15})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#d4a85c';
    ctx.font = '600 13px Consolas, "Courier New", monospace';
    ctx.fillText('G0940  •  TAPESTRY PRECISION INSTRUMENT', cx, cy - 38);

    ctx.fillStyle = '#f3e7cf';
    ctx.font = '700 40px Georgia, "Palatino Linotype", serif';
    ctx.fillText('Loom Micrometer', cx, cy);

    ctx.fillStyle = `rgba(239, 228, 204, ${0.65 + pulse * 0.3})`;
    ctx.font = '14px Consolas, "Courier New", monospace';
    ctx.fillText('CLICK OR PRESS ENTER TO BEGIN CALIBRATION', cx, cy + 44);
    ctx.restore();
  }

  /**
   * Draws the top-left bench status plaque and bottom-right telemetry strip.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} title
   * @param {string} subtitle
   * @param {string} telemetry
   */
  drawHudChrome(ctx, title, subtitle, telemetry) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 14, 11, 0.86)';
    ctx.strokeStyle = 'rgba(184, 138, 68, 0.45)';
    ctx.lineWidth = 1;
    ctx.fillRect(42, 42, 560, 52);
    ctx.strokeRect(42, 42, 560, 52);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d4a85c';
    ctx.font = '600 12px Consolas, "Courier New", monospace';
    ctx.fillText(title, 58, 60);

    ctx.fillStyle = 'rgba(239, 228, 204, 0.72)';
    ctx.font = '12px Consolas, "Courier New", monospace';
    ctx.fillText(subtitle, 58, 79);

    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(239, 228, 204, 0.45)';
    ctx.font = '11px Consolas, "Courier New", monospace';
    ctx.fillText(telemetry, this.width - 32, this.height - 28);
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} elapsed
   * @param {number} offsetX
   * @param {number} offsetY
   * @param {number} spacing
   * @param {number} alpha
   * @param {string} color
   */
  _drawParallaxWeave(ctx, elapsed, offsetX, offsetY, spacing, alpha, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    const sway = Math.sin(elapsed * 0.45) * 4;
    const startX = ((offsetX % spacing) + spacing) % spacing;
    const startY = ((offsetY % spacing) + spacing) % spacing;

    for (let x = startX; x < this.width; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x + sway * 0.3, 24);
      ctx.lineTo(x - sway * 0.3, this.height - 24);
      ctx.stroke();
    }
    for (let y = startY; y < this.height; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(this.width - 24, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} radius
   * @param {number} elapsed
   * @param {number} phase
   */
  _drawLanternLight(ctx, x, y, radius, elapsed, phase) {
    const flicker = 0.08 + 0.025 * Math.sin(elapsed * 3.1 + phase);
    const glow = ctx.createRadialGradient(x, y, 8, x, y, radius);
    glow.addColorStop(0, `rgba(255, 206, 122, ${flicker * 1.6})`);
    glow.addColorStop(0.45, `rgba(224, 152, 68, ${flicker * 0.7})`);
    glow.addColorStop(1, 'rgba(224, 152, 68, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
