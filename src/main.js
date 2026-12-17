/**
 * G0940: Loom Micrometer — Entry Point (Phase 05)
 * Uses LoomRenderer for procedural tapestry-loft parallax threads,
 * brushed brass micrometer housings, engraved vernier ticks, and warm lantern lighting.
 */

import { GameLoop } from './engine/gameLoop.js';
import { GAME_STATES, StateMachine } from './engine/stateMachine.js';
import { MicrometerNode } from './entities/micrometer.js';
import { InputManager } from './input.js';
import { createMarble, stepMarblePhysics } from './physics.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, LoomRenderer } from './renderer.js';

export { LOGICAL_WIDTH, LOGICAL_HEIGHT };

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
 * Initializes and runs the G0940: Loom Micrometer application.
 * @returns {{
 *   stateMachine: StateMachine,
 *   gameLoop: GameLoop,
 *   input: InputManager,
 *   marble: ReturnType<typeof createMarble>,
 *   renderer: LoomRenderer,
 * }}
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

  const renderer = new LoomRenderer(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const stateMachine = new StateMachine(GAME_STATES.TITLE);

  const benchDial = new MicrometerNode({
    id: 'bench-thimble-01',
    x: 220,
    y: 540,
    radius: 62,
    initialValue: 5.0,
    label: 'ELEV',
    axis: 'elevation',
    bridgeId: 'bridge-adjustable',
  });

  const bridges = [
    { id: 'bridge-feed', x1: 210, y1: 260, x2: 530, y2: 330, thickness: 10 },
    { id: 'bridge-adjustable', x1: 530, y1: 330, x2: 830, y2: 375, thickness: 10 },
    { id: 'bridge-landing', x1: 865, y1: 380, x2: 1120, y2: 410, thickness: 10 },
  ];

  const syncAdjustableBridge = () => {
    const offset = (benchDial.value - 5.0) * -20;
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
    onDialStep(dialId, deltaSteps) {
      if (!stateMachine.is(GAME_STATES.CALIBRATING) || dialId !== benchDial.id) {
        return;
      }
      const res = benchDial.stepBy(deltaSteps);
      if (res.changed) {
        syncAdjustableBridge();
      }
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
      renderer.drawLoftBackdrop(ctx, {
        elapsedSeconds,
        pointerX: input.pointer.x,
        pointerY: input.pointer.y,
      });

      if (stateMachine.is(GAME_STATES.TITLE)) {
        renderer.drawTitleEmblem(ctx, elapsedSeconds);
        return;
      }

      for (const bridge of bridges) {
        renderer.drawWeavingBridge(ctx, bridge);
      }
      renderer.drawMarble(ctx, marble);
      benchDial.render(ctx, {
        hovered: input.hoveredDialId === benchDial.id,
        selected: input.selectedDialId === benchDial.id,
      });

      const telemetry = `STATE: ${stateMachine.currentState}  |  FIXED 60Hz  |  TICKS ${gameLoop.tickCount}  |  ${Math.round(gameLoop.fps)} FPS`;
      renderer.drawHudChrome(
        ctx,
        STATE_LABELS[stateMachine.currentState] || stateMachine.currentState,
        'DIAL: ELEVATE BRIDGE  |  SPACE: RELEASE MARBLE  |  R: RESET',
        telemetry
      );
    },
  });

  const handleResize = () => configureCanvasResolution(canvas, ctx);
  window.addEventListener('resize', handleResize);

  gameLoop.start();

  return { stateMachine, gameLoop, input, marble, renderer };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => bootstrap(), { once: true });
  } else {
    bootstrap();
  }
}
