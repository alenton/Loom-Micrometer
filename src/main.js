/**
 * G0940: Loom Micrometer — Entry Point (Phase 03)
 * Connects InputManager (rotary mouse drag, scroll wheel, keyboard fine-tuning,
 * Space release, R instant restart) with GameLoop and StateMachine.
 */

import { GameLoop } from './engine/gameLoop.js';
import { GAME_STATES, StateMachine } from './engine/stateMachine.js';
import { InputManager } from './input.js';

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

  ctx.strokeStyle = 'rgba(184, 138, 68, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, LOGICAL_WIDTH - 40, LOGICAL_HEIGHT - 40);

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
 * Draws the interactive Phase 03 test thimble dial when on the calibration bench.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ id: string, x: number, y: number, radius: number, steps: number, lastSource: string }} dial
 * @param {boolean} isHovered
 */
function renderCalibrationTestDial(ctx, dial, isHovered) {
  ctx.save();
  ctx.translate(dial.x, dial.y);

  // Outer brass ring
  ctx.beginPath();
  ctx.arc(0, 0, dial.radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30, 21, 15, 0.92)';
  ctx.fill();
  ctx.lineWidth = isHovered ? 2.5 : 1.75;
  ctx.strokeStyle = isHovered ? '#e2b96f' : '#b88a44';
  ctx.stroke();

  // Vernier tick ring
  for (let i = 0; i < 36; i += 1) {
    const angle = (i / 36) * Math.PI * 2;
    const inner = i % 3 === 0 ? dial.radius - 14 : dial.radius - 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * (dial.radius - 3), Math.sin(angle) * (dial.radius - 3));
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(226, 185, 111, 0.7)' : 'rgba(239, 228, 204, 0.25)';
    ctx.lineWidth = i % 3 === 0 ? 1.5 : 1;
    ctx.stroke();
  }

  // Rotating indicator needle (10 deg per step)
  const pointerAngle = -Math.PI / 2 + dial.steps * (Math.PI / 18);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(pointerAngle) * (dial.radius - 18), Math.sin(pointerAngle) * (dial.radius - 18));
  ctx.strokeStyle = '#f5d287';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#d4a85c';
  ctx.fill();

  // Digital vernier readout below dial
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f3e7cf';
  ctx.font = '600 15px Consolas, "Courier New", monospace';
  ctx.fillText(`${(dial.steps * 0.1).toFixed(1)} mm`, 0, dial.radius + 16);

  ctx.fillStyle = 'rgba(239, 228, 204, 0.6)';
  ctx.font = '12px Consolas, "Courier New", monospace';
  ctx.fillText(`DRAG / WHEEL / A-D  (${dial.lastSource.toUpperCase()})`, 0, dial.radius + 38);

  ctx.restore();
}

/**
 * Renders the title screen emblem or active state overlay.
 * @param {CanvasRenderingContext2D} ctx
 * @param {StateMachine} stateMachine
 * @param {GameLoop} gameLoop
 * @param {InputManager} input
 * @param {{ id: string, x: number, y: number, radius: number, steps: number, lastSource: string }} previewDial
 * @param {number} elapsedSeconds
 */
function renderStateOverlay(ctx, stateMachine, gameLoop, input, previewDial, elapsedSeconds) {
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
    ctx.fillStyle = 'rgba(20, 14, 11, 0.86)';
    ctx.strokeStyle = 'rgba(184, 138, 68, 0.45)';
    ctx.lineWidth = 1;
    ctx.fillRect(42, 42, 540, 52);
    ctx.strokeRect(42, 42, 540, 52);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d4a85c';
    ctx.font = '600 12px Consolas, "Courier New", monospace';
    ctx.fillText(STATE_LABELS[stateMachine.currentState] || stateMachine.currentState, 58, 60);

    ctx.fillStyle = 'rgba(239, 228, 204, 0.72)';
    ctx.font = '12px Consolas, "Courier New", monospace';
    ctx.fillText(
      'A/D or DRAG/WHEEL: DIAL  |  SPACE: RELEASE MARBLE  |  R: RESTART',
      58,
      79
    );

    renderCalibrationTestDial(
      ctx,
      previewDial,
      input.hoveredDialId === previewDial.id
    );
  }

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
 * @returns {{ stateMachine: StateMachine, gameLoop: GameLoop, input: InputManager }}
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
  const previewDial = {
    id: 'bench-thimble-01',
    x: LOGICAL_WIDTH * 0.5,
    y: LOGICAL_HEIGHT * 0.5,
    radius: 74,
    steps: 0,
    lastSource: 'ready',
  };

  const input = new InputManager({
    canvas,
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,
    getDials: () => (stateMachine.is(GAME_STATES.CALIBRATING) ? [previewDial] : []),
    onDialStep(dialId, deltaSteps, source) {
      if (!stateMachine.is(GAME_STATES.CALIBRATING) || dialId !== previewDial.id) {
        return;
      }
      previewDial.steps += deltaSteps;
      previewDial.lastSource = source;
    },
    onConfirm() {
      if (stateMachine.is(GAME_STATES.TITLE)) {
        stateMachine.transition(GAME_STATES.CALIBRATING);
      }
    },
    onStageClick() {
      if (stateMachine.is(GAME_STATES.TITLE)) {
        stateMachine.transition(GAME_STATES.CALIBRATING);
      }
    },
    onReleaseMarble() {
      if (stateMachine.is(GAME_STATES.CALIBRATING)) {
        stateMachine.transition(GAME_STATES.SIMULATING_MARBLE);
      }
    },
    onRestart() {
      if (!stateMachine.is(GAME_STATES.TITLE)) {
        previewDial.steps = 0;
        previewDial.lastSource = 'reset';
        stateMachine.transition(GAME_STATES.CALIBRATING, null, { force: true });
      }
    },
    onEscape() {
      if (!stateMachine.is(GAME_STATES.TITLE)) {
        stateMachine.transition(GAME_STATES.TITLE);
      }
    },
  });

  input.setSelectedDial(previewDial.id);

  const gameLoop = new GameLoop({
    onFixedUpdate(fixedDt) {
      input.update(fixedDt);
      stateMachine.update(fixedDt);
    },
    onRender(_alpha, _frameDt, elapsedSeconds) {
      renderBackdrop(ctx);
      renderStateOverlay(ctx, stateMachine, gameLoop, input, previewDial, elapsedSeconds);
    },
  });

  const handleResize = () => configureCanvasResolution(canvas, ctx);
  window.addEventListener('resize', handleResize);

  gameLoop.start();

  return { stateMachine, gameLoop, input };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => bootstrap(), { once: true });
  } else {
    bootstrap();
  }
}
