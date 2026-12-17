/**
 * G0940: Loom Micrometer — Entry Point (Phase 02)
 * Connects the fixed-timestep GameLoop and formal StateMachine to the
 * 1280x720 logical canvas.
 */

import { GameLoop } from './engine/gameLoop.js';
import { GAME_STATES, StateMachine } from './engine/stateMachine.js';

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

const STATE_LABELS = Object.freeze({
  [GAME_STATES.TITLE]: 'TITLE  •  ATELIER ENTRANCE',
  [GAME_STATES.CALIBRATING]: 'CALIBRATING  •  MICROMETER BENCH',
  [GAME_STATES.SIMULATING_MARBLE]: 'SIMULATING MARBLE  •  SHUTTLE RUN',
  [GAME_STATES.LEVEL_WIN]: 'LEVEL WIN  •  WEFT LOCKED',
  [GAME_STATES.LEVEL_FAIL]: 'LEVEL FAIL  •  THREAD SEVERED',
  [GAME_STATES.VICTORY]: 'VICTORY  •  MASTER TAPESTRY COMPLETE',
});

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
 * Renders the atmospheric tapestry-loft backdrop.
 * @param {CanvasRenderingContext2D} ctx
 */
function renderBackdrop(ctx) {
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

  // Inner brass vernier perimeter rule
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
  ctx.restore();
}

/**
 * Renders the title screen emblem or active state overlay for Phase 02.
 * @param {CanvasRenderingContext2D} ctx
 * @param {StateMachine} stateMachine
 * @param {GameLoop} gameLoop
 * @param {number} elapsedSeconds
 */
function renderStateOverlay(ctx, stateMachine, gameLoop, elapsedSeconds) {
  const cx = LOGICAL_WIDTH * 0.5;
  const cy = LOGICAL_HEIGHT * 0.5;
  const pulse = 0.5 + 0.5 * Math.sin(elapsedSeconds * 1.8);

  ctx.save();

  if (stateMachine.is(GAME_STATES.TITLE)) {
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
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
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
  } else {
    // Active loft bench header badge
    ctx.fillStyle = 'rgba(20, 14, 11, 0.86)';
    ctx.strokeStyle = 'rgba(184, 138, 68, 0.45)';
    ctx.lineWidth = 1;
    ctx.fillRect(42, 42, 480, 52);
    ctx.strokeRect(42, 42, 480, 52);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d4a85c';
    ctx.font = '600 12px Consolas, "Courier New", monospace';
    ctx.fillText(STATE_LABELS[stateMachine.currentState] || stateMachine.currentState, 58, 60);

    ctx.fillStyle = 'rgba(239, 228, 204, 0.72)';
    ctx.font = '12px Consolas, "Courier New", monospace';
    ctx.fillText(
      `STATE TIME ${stateMachine.stateElapsed.toFixed(2)}s  |  SPACE: LAUNCH  |  ESC: TITLE`,
      58,
      79
    );
  }

  // Subtle bottom-right telemetry strip (fixed-timestep proof)
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(239, 228, 204, 0.45)';
  ctx.font = '11px Consolas, "Courier New", monospace';
  ctx.fillText(
    `STATE: ${stateMachine.currentState}  |  FIXED 60Hz  |  TICKS ${gameLoop.tickCount}  |  ${Math.round(gameLoop.fps)} FPS`,
    LOGICAL_WIDTH - 32,
    LOGICAL_HEIGHT - 28
  );

  ctx.restore();
}

/**
 * Initializes and runs the G0940: Loom Micrometer application.
 * @returns {{ stateMachine: StateMachine, gameLoop: GameLoop }}
 */
export function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Required #game-canvas element was not found.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D rendering context.');
  }

  configureCanvasResolution(canvas, ctx);

  const stateMachine = new StateMachine(GAME_STATES.TITLE);

  const gameLoop = new GameLoop({
    onFixedUpdate(fixedDt) {
      stateMachine.update(fixedDt);
    },
    onRender(_alpha, _frameDt, elapsedSeconds) {
      renderBackdrop(ctx);
      renderStateOverlay(ctx, stateMachine, gameLoop, elapsedSeconds);
    },
  });

  const handleResize = () => configureCanvasResolution(canvas, ctx);
  window.addEventListener('resize', handleResize);

  const handleCanvasClick = () => {
    canvas.focus();
    if (stateMachine.is(GAME_STATES.TITLE)) {
      stateMachine.transition(GAME_STATES.CALIBRATING);
    }
  };

  const handleKeyDown = (event) => {
    if (event.code === 'Enter' && stateMachine.is(GAME_STATES.TITLE)) {
      event.preventDefault();
      stateMachine.transition(GAME_STATES.CALIBRATING);
      return;
    }

    if (event.code === 'Space' && stateMachine.is(GAME_STATES.CALIBRATING)) {
      event.preventDefault();
      stateMachine.transition(GAME_STATES.SIMULATING_MARBLE);
      return;
    }

    if (event.code === 'KeyR' && stateMachine.isAny(GAME_STATES.SIMULATING_MARBLE, GAME_STATES.LEVEL_FAIL, GAME_STATES.LEVEL_WIN)) {
      event.preventDefault();
      stateMachine.transition(GAME_STATES.CALIBRATING);
      return;
    }

    if (event.code === 'Escape' && !stateMachine.is(GAME_STATES.TITLE)) {
      event.preventDefault();
      stateMachine.transition(GAME_STATES.TITLE);
    }
  };

  canvas.addEventListener('click', handleCanvasClick);
  window.addEventListener('keydown', handleKeyDown);

  gameLoop.start();

  return { stateMachine, gameLoop };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => bootstrap(), { once: true });
  } else {
    bootstrap();
  }
}
