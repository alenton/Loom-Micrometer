/**
 * G0940: Loom Micrometer — Entry Point (Phase 01)
 * Establishes the fixed 1280x720 logical canvas, DPR-aware scaling,
 * and the core animation loop foundation.
 */

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

const MAX_DELTA_SECONDS = 0.05;

/**
 * Configures the canvas backing resolution for crisp HiDPI rendering while
 * preserving the 1280x720 logical coordinate space.
 * @param {HTMLCanvasElement} canvas
 * @param {CanvasRenderingContext2D} ctx
 */
function configureCanvasResolution(canvas, ctx) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetWidth = Math.round(LOGICAL_WIDTH * dpr);
  const targetHeight = Math.round(LOGICAL_HEIGHT * dpr);

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
}

/**
 * Renders the atmospheric tapestry-loft backdrop and Phase 01 calibration frame.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} elapsedSeconds
 */
function renderBackdrop(ctx, elapsedSeconds) {
  // Deep loft timber & indigo shadow gradient
  const bg = ctx.createRadialGradient(
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.42,
    40,
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.5,
    LOGICAL_WIDTH * 0.72
  );
  bg.addColorStop(0, '#231814');
  bg.addColorStop(0.52, '#141118');
  bg.addColorStop(1, '#0b0807');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle vertical warp threads and horizontal weft threads
  ctx.save();
  ctx.lineWidth = 1;
  for (let x = 32; x < LOGICAL_WIDTH; x += 32) {
    ctx.strokeStyle = x % 128 === 0 ? 'rgba(184, 138, 68, 0.09)' : 'rgba(239, 228, 204, 0.03)';
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 24);
    ctx.lineTo(x + 0.5, LOGICAL_HEIGHT - 24);
    ctx.stroke();
  }
  for (let y = 32; y < LOGICAL_HEIGHT; y += 32) {
    ctx.strokeStyle = y % 128 === 0 ? 'rgba(184, 138, 68, 0.07)' : 'rgba(239, 228, 204, 0.022)';
    ctx.beginPath();
    ctx.moveTo(24, y + 0.5);
    ctx.lineTo(LOGICAL_WIDTH - 24, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Inner brass vernier perimeter rule
  ctx.save();
  ctx.strokeStyle = 'rgba(184, 138, 68, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, LOGICAL_WIDTH - 40, LOGICAL_HEIGHT - 40);

  // Top & bottom micrometer scale ticks
  ctx.strokeStyle = 'rgba(212, 168, 92, 0.32)';
  ctx.lineWidth = 1;
  for (let x = 64; x <= LOGICAL_WIDTH - 64; x += 16) {
    const isMajor = (x - 64) % 64 === 0;
    const tickLen = isMajor ? 10 : 5;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 20);
    ctx.lineTo(x + 0.5, 20 + tickLen);
    ctx.moveTo(x + 0.5, LOGICAL_HEIGHT - 20);
    ctx.lineTo(x + 0.5, LOGICAL_HEIGHT - 20 - tickLen);
    ctx.stroke();
  }

  // Softly breathing silk-gold center emblem
  const pulse = 0.5 + 0.5 * Math.sin(elapsedSeconds * 1.8);
  const cx = LOGICAL_WIDTH * 0.5;
  const cy = LOGICAL_HEIGHT * 0.5;

  const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 240);
  glow.addColorStop(0, `rgba(218, 172, 92, ${0.14 + pulse * 0.06})`);
  glow.addColorStop(1, 'rgba(218, 172, 92, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(212, 168, 92, ${0.35 + pulse * 0.15})`;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#d4a85c';
  ctx.font = '600 13px Consolas, "Courier New", monospace';
  ctx.fillText('G0940  •  TAPESTRY PRECISION INSTRUMENT', cx, cy - 32);

  ctx.fillStyle = '#f3e7cf';
  ctx.font = '700 38px Georgia, "Palatino Linotype", serif';
  ctx.fillText('Loom Micrometer', cx, cy + 4);

  ctx.fillStyle = 'rgba(239, 228, 204, 0.65)';
  ctx.font = '14px Consolas, "Courier New", monospace';
  ctx.fillText('1280 × 720 LOGICAL STAGE  |  PHASE 01 SCAFFOLD READY', cx, cy + 42);

  ctx.restore();
}

/**
 * Initializes and runs the G0940: Loom Micrometer application.
 */
function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Required #game-canvas element was not found.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D rendering context.');
  }

  configureCanvasResolution(canvas, ctx);

  const handleResize = () => configureCanvasResolution(canvas, ctx);
  window.addEventListener('resize', handleResize);

  let lastTimestamp = performance.now();
  let elapsedSeconds = 0;

  /**
   * Main animation frame callback.
   * @param {number} now
   */
  function frame(now) {
    const rawDt = (now - lastTimestamp) / 1000;
    lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_SECONDS);
    elapsedSeconds += dt;

    renderBackdrop(ctx, elapsedSeconds);
    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
