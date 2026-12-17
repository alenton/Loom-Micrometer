/**
 * G0940: Loom Micrometer — Entry Point (Phase 05)
 * Uses LoomRenderer for procedural tapestry-loft parallax threads,
 * brushed brass micrometer housings, engraved vernier ticks, and warm lantern lighting.
 */

import { GameLoop } from './engine/gameLoop.js';
import { GAME_STATES, StateMachine } from './engine/stateMachine.js';
import { BridgeLinkageSystem, WeavingBridge } from './entities/bridge.js';
import { MicrometerNode } from './entities/micrometer.js';
import { WarpThread } from './entities/warpThread.js';
import { InputManager } from './input.js';
import { createMarble, stepMarblePhysics } from './physics.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, LoomRenderer } from './renderer.js';
import { MoveBudgetManager } from './rules/moveBudget.js';
import { computeCalibrationAccuracy, DiegeticHud } from './ui/hud.js';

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
  const hud = new DiegeticHud(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const stateMachine = new StateMachine(GAME_STATES.TITLE);

  const benchDial = new MicrometerNode({
    id: 'bench-thimble-01',
    x: 220,
    y: 540,
    radius: 62,
    initialValue: 5.0,
    targetValue: 5.5,
    label: 'ELEV',
    axis: 'elevation',
    bridgeId: 'bridge-adjustable',
  });

  const warpThreads = [
    new WarpThread({
      id: 'warp-01',
      x1: 680,
      y1: 215,
      x2: 680,
      y2: 300,
      swayAmplitude: 18,
      swayFrequency: 2.2,
    }),
  ];

  const moveBudget = new MoveBudgetManager(12);
  let refundBannerTimer = 0;

  const bridges = [
    new WeavingBridge({ id: 'bridge-feed', cx: 370, cy: 295, length: 325, angleDeg: 12 }),
    new WeavingBridge({
      id: 'bridge-adjustable',
      cx: 680,
      cy: 352,
      length: 300,
      angleDeg: 8,
      elevationRange: [110, -110],
    }),
    new WeavingBridge({ id: 'bridge-landing', cx: 992, cy: 395, length: 255, angleDeg: 7 }),
  ];

  const linkageSystem = new BridgeLinkageSystem([benchDial], bridges);
  linkageSystem.syncTargets();
  bridges[1].snapToTarget();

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
      if (!moveBudget.canSpendMove()) {
        return;
      }
      const res = benchDial.stepBy(deltaSteps);
      if (res.changed) {
        const budgetResult = moveBudget.recordDialStep(benchDial, Math.abs(res.actualDelta));
        if (budgetResult.refunded) {
          refundBannerTimer = 1.6;
        }
        linkageSystem.syncTargets();
      }
    },
    onConfirm() {
      if (stateMachine.is(GAME_STATES.TITLE)) {
        stateMachine.transition(GAME_STATES.CALIBRATING);
      }
    },
    onStageClick(point) {
      if (stateMachine.is(GAME_STATES.TITLE)) {
        stateMachine.transition(GAME_STATES.CALIBRATING);
        return;
      }
      if (stateMachine.is(GAME_STATES.CALIBRATING) && hud.hitTestLaunchButton(point.x, point.y)) {
        resetBench();
        stateMachine.transition(GAME_STATES.SIMULATING_MARBLE);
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
        benchDial.reset();
        moveBudget.reset();
        for (const thread of warpThreads) thread.reset();
        refundBannerTimer = 0;
        linkageSystem.syncTargets();
        bridges[1].snapToTarget();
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
      linkageSystem.update(fixedDt);
      for (const thread of warpThreads) {
        thread.update(fixedDt);
      }
      stateMachine.update(fixedDt);
      if (refundBannerTimer > 0) {
        refundBannerTimer = Math.max(0, refundBannerTimer - fixedDt);
      }

      if (stateMachine.is(GAME_STATES.SIMULATING_MARBLE)) {
        const result = stepMarblePhysics(marble, bridges, fixedDt);
        for (const thread of warpThreads) {
          if (thread.intersectsMarble(marble)) {
            thread.triggered = true;
            marble.severed = true;
            stateMachine.transition(GAME_STATES.LEVEL_FAIL, { reason: 'warp_thread' });
            return;
          }
        }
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

      linkageSystem.drawLinkageFilaments(ctx);
      for (const bridge of bridges) {
        renderer.drawWeavingBridge(ctx, bridge);
      }
      for (const thread of warpThreads) {
        thread.render(ctx);
      }
      renderer.drawMarble(ctx, marble);
      benchDial.render(ctx, {
        hovered: input.hoveredDialId === benchDial.id,
        selected: input.selectedDialId === benchDial.id,
      });

      hud.render(ctx, {
        state: stateMachine.currentState,
        levelNumber: 1,
        totalLevels: 1,
        movesRemaining: moveBudget.movesRemaining,
        refundStreak: moveBudget.streak,
        accuracyPercent: computeCalibrationAccuracy([benchDial]),
        pointerX: input.pointer.x,
        pointerY: input.pointer.y,
        failReason: stateMachine.payload?.reason ?? null,
        refundBannerTimer,
      });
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
