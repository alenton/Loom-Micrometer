/**
 * G0940: Loom Micrometer — Entry Point (Phase 04)
 * Connects marble rolling physics and oriented bridge collisions onto the
 * calibrated 1280x720 stage alongside GameLoop, StateMachine, and InputManager.
 */

import { GameLoop } from './engine/gameLoop.js';
import { GAME_STATES, StateMachine } from './engine/stateMachine.js';
import { InputManager } from './input.js';
import {
  createMarble,
  getBridgeGeometry,
  stepMarblePhysics,
} from './physics.js';

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

const STATE_LABELS = Object.freeze({
  [GAME_STATES.TITLE]: 'TITLE  •  ATELIER ENTRANCE',
  [GAME_STATES.CALIBRATING]: 'CALIBRATING  •  MICROMETER BENCH',
  [GAME_STATES.SIMULATING_MARBLE]: 'SIMULATING MARBLE  •  SHUTTLE RUN',
  [GAME_STATES.LEVEL_WIN]: 'LEVEL WIN  •  WEFT LOCKED',
  [GAME_STATES.LEVEL_FAIL]: 'LEVEL FAIL  •  MARBLE FELL INTO GAP',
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
 * Draws a brass/mahogany weaving bridge segment.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} bridge
 */
function renderBridge(ctx, bridge) {
  const geom = getBridgeGeometry(bridge);
  const angle = Math.atan2(geom.by - geom.ay, geom.bx - geom.ax);
  const cx = (geom.ax + geom.bx) * 0.5;
  const cy = (geom.ay + geom.by) * 0.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.fillStyle = '#4f2c18';
  ctx.strokeStyle = '#d4a85c';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-geom.length * 0.5, -geom.halfThickness, geom.length, geom.thickness);
  ctx.strokeRect(-geom.length * 0.5, -geom.halfThickness, geom.length, geom.thickness);

  // Top silk track filament
  ctx.beginPath();
  ctx.moveTo(-geom.length * 0.5 + 4, -geom.halfThickness + 2);
  ctx.lineTo(geom.length * 0.5 - 4, -geom.halfThickness + 2);
  ctx.strokeStyle = 'rgba(245, 224, 172, 0.65)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws the rolling brass/glass marble.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof createMarble>} marble
 */
function renderMarble(ctx, marble) {
  ctx.save();
  ctx.translate(marble.x, marble.y);

  const grad = ctx.createRadialGradient(
    -marble.radius * 0.32,
    -marble.radius * 0.35,
    2,
    0,
    0,
    marble.radius
  );
  grad.addColorStop(0, '#fff3cf');
  grad.addColorStop(0.45, '#d4a85c');
  grad.addColorStop(1, '#5e4118');

  ctx.beginPath();
  ctx.arc(0, 0, marble.radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = '#f5d287';
  ctx.stroke();

  // Spin meridian notch to visualize angular rolling momentum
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
 * Draws the Phase 04 calibration thimble dial.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ id: string, x: number, y: number, radius: number, steps: number, lastSource: string }} dial
 * @param {boolean} isHovered
 */
function renderCalibrationDial(ctx, dial, isHovered) {
  ctx.save();
  ctx.translate(dial.x, dial.y);

  ctx.beginPath();
  ctx.arc(0, 0, dial.radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30, 21, 15, 0.92)';
  ctx.fill();
  ctx.lineWidth = isHovered ? 2.5 : 1.75;
  ctx.strokeStyle = isHovered ? '#e2b96f' : '#b88a44';
  ctx.stroke();

  for (let i = 0; i < 36; i += 1) {
    const angle = (i / 36) * Math.PI * 2;
    const inner = i % 3 === 0 ? dial.radius - 13 : dial.radius - 7;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * (dial.radius - 3), Math.sin(angle) * (dial.radius - 3));
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(226, 185, 111, 0.7)' : 'rgba(239, 228, 204, 0.25)';
    ctx.lineWidth = i % 3 === 0 ? 1.5 : 1;
    ctx.stroke();
  }

  const pointerAngle = -Math.PI / 2 + dial.steps * (Math.PI / 18);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(pointerAngle) * (dial.radius - 16), Math.sin(pointerAngle) * (dial.radius - 16));
  ctx.strokeStyle = '#f5d287';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#d4a85c';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f3e7cf';
  ctx.font = '600 14px Consolas, "Courier New", monospace';
  ctx.fillText(`ELEV ${(dial.steps * 0.1).toFixed(1)} mm`, 0, dial.radius + 12);

  ctx.restore();
}

/**
 * Renders the title screen emblem or active physics bench overlay.
 * @param {CanvasRenderingContext2D} ctx
 * @param {StateMachine} stateMachine
 * @param {GameLoop} gameLoop
 * @param {InputManager} input
 * @param {{ id: string, x: number, y: number, radius: number, steps: number, lastSource: string }} dial
 * @param {Array<object>} bridges
 * @param {ReturnType<typeof createMarble>} marble
 * @param {number} elapsedSeconds
 */
function renderScene(ctx, stateMachine, gameLoop, input, dial, bridges, marble, elapsedSeconds) {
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
    ctx.fillRect(42, 42, 560, 52);
    ctx.strokeRect(42, 42, 560, 52);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#d4a85c';
    ctx.font = '600 12px Consolas, "Courier New", monospace';
    ctx.fillText(STATE_LABELS[stateMachine.currentState] || stateMachine.currentState, 58, 60);

    ctx.fillStyle = 'rgba(239, 228, 204, 0.72)';
    ctx.font = '12px Consolas, "Courier New", monospace';
    ctx.fillText(
      'DIAL: ELEVATE BRIDGE  |  SPACE: RELEASE MARBLE  |  R: RESET',
      58,
      79
    );

    for (const bridge of bridges) {
      renderBridge(ctx, bridge);
    }
    renderMarble(ctx, marble);
    renderCalibrationDial(ctx, dial, input.hoveredDialId === dial.id);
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
 * @returns {{ stateMachine: StateMachine, gameLoop: GameLoop, input: InputManager, marble: ReturnType<typeof createMarble> }}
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
  const benchDial = {
    id: 'bench-thimble-01',
    x: 200,
    y: 540,
    radius: 62,
    steps: 0,
    lastSource: 'ready',
  };

  const bridges = [
    { id: 'bridge-feed', x1: 210, y1: 260, x2: 530, y2: 330, thickness: 10 },
    { id: 'bridge-adjustable', x1: 530, y1: 330, x2: 830, y2: 375, thickness: 10 },
    { id: 'bridge-landing', x1: 865, y1: 380, x2: 1120, y2: 410, thickness: 10 },
  ];

  const syncAdjustableBridge = () => {
    const offset = Math.max(-120, Math.min(120, benchDial.steps * -4));
    bridges[1].y1 = 330 + offset;
    bridges[1].y2 = 375 + offset;
  };

  const marble = createMarble({ x: 250, y: 230, radius: 13 });
  const resetBench = () => {
    marble.x = 250;
    marble.y = 230;
    marble.vx = 0;
    marble.vy = 0;
    marble.angle = 0;
    marble.angularVelocity = 0;
    marble.grounded = false;
    marble.activeBridgeId = null;
    marble.lastBridgeId = null;
    marble.airTime = 0;
    marble.fallen = false;
    marble.severed = false;
  };

  const input = new InputManager({
    canvas,
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,
    getDials: () => (stateMachine.is(GAME_STATES.CALIBRATING) ? [benchDial] : []),
    onDialStep(dialId, deltaSteps, source) {
      if (!stateMachine.is(GAME_STATES.CALIBRATING) || dialId !== benchDial.id) {
        return;
      }
      benchDial.steps = Math.max(-30, Math.min(30, benchDial.steps + deltaSteps));
      benchDial.lastSource = source;
      syncAdjustableBridge();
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
        resetBench();
        stateMachine.transition(GAME_STATES.SIMULATING_MARBLE);
      }
    },
    onRestart() {
      if (!stateMachine.is(GAME_STATES.TITLE)) {
        resetBench();
        stateMachine.transition(GAME_STATES.CALIBRATING, null, { force: true });
      }
    },
    onEscape() {
      if (!stateMachine.is(GAME_STATES.TITLE)) {
        resetBench();
        stateMachine.transition(GAME_STATES.TITLE);
      }
    },
  });

  input.setSelectedDial(benchDial.id);

  const gameLoop = new GameLoop({
    onFixedUpdate(fixedDt) {
      input.update(fixedDt);
      stateMachine.update(fixedDt);

      if (stateMachine.is(GAME_STATES.SIMULATING_MARBLE)) {
        const result = stepMarblePhysics(marble, bridges, fixedDt);
        if (result.fallen) {
          stateMachine.transition(GAME_STATES.LEVEL_FAIL, { reason: 'gap_fall' });
        }
      }
    },
    onRender(_alpha, _frameDt, elapsedSeconds) {
      renderBackdrop(ctx);
      renderScene(
        ctx,
        stateMachine,
        gameLoop,
        input,
        benchDial,
        bridges,
        marble,
        elapsedSeconds
      );
    },
  });

  const handleResize = () => configureCanvasResolution(canvas, ctx);
  window.addEventListener('resize', handleResize);

  gameLoop.start();

  return { stateMachine, gameLoop, input, marble };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => bootstrap(), { once: true });
  } else {
    bootstrap();
  }
}
