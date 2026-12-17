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
import { LEVELS } from './levels/levelData.js';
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

  let currentLevelIndex = 0;
  let currentLevel = LEVELS[0];
  let micrometers = [];
  let bridges = [];
  let warpThreads = [];
  let linkageSystem = new BridgeLinkageSystem([], []);
  const moveBudget = new MoveBudgetManager(12);
  let refundBannerTimer = 0;

  const marble = createMarble({ x: 170, y: 210, radius: 13 });

  const resetMarbleToStart = () => {
    marble.x = currentLevel.marbleStart.x;
    marble.y = currentLevel.marbleStart.y;
    marble.radius = currentLevel.marbleStart.radius ?? 13;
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

  let input;

  const loadLevel = (index) => {
    currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    currentLevel = LEVELS[currentLevelIndex];

    bridges = currentLevel.bridges.map((b) => new WeavingBridge(b));
    micrometers = currentLevel.micrometers.map((m) => new MicrometerNode(m));
    warpThreads = (currentLevel.warpThreads ?? []).map((w) => new WarpThread(w));

    linkageSystem = new BridgeLinkageSystem(micrometers, bridges);
    linkageSystem.syncTargets();
    for (const bridge of bridges) {
      bridge.snapToTarget();
    }

    moveBudget.reset(currentLevel.moveBudget);
    refundBannerTimer = 0;
    resetMarbleToStart();

    if (input && micrometers.length > 0) {
      input.setSelectedDial(micrometers[0].id);
    }
  };

  loadLevel(0);

  input = new InputManager({
    canvas,
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,
    getDials: () => (stateMachine.is(GAME_STATES.CALIBRATING) ? micrometers : []),
    onDialStep(dialId, deltaSteps) {
      if (!stateMachine.is(GAME_STATES.CALIBRATING)) {
        return;
      }
      const dial = micrometers.find((m) => m.id === dialId);
      if (!dial || !moveBudget.canSpendMove()) {
        return;
      }
      const res = dial.stepBy(deltaSteps);
      if (res.changed) {
        const budgetResult = moveBudget.recordDialStep(dial, Math.abs(res.actualDelta));
        if (budgetResult.refunded) {
          refundBannerTimer = 1.6;
        }
        linkageSystem.syncTargets();
      }
    },
    onCycleDial(direction) {
      if (!stateMachine.is(GAME_STATES.CALIBRATING) || micrometers.length === 0) {
        return;
      }
      const idx = micrometers.findIndex((m) => m.id === input.selectedDialId);
      const nextIdx = (idx + direction + micrometers.length) % micrometers.length;
      input.setSelectedDial(micrometers[nextIdx].id);
    },
    onConfirm() {
      if (stateMachine.is(GAME_STATES.TITLE)) {
        stateMachine.transition(GAME_STATES.CALIBRATING);
      } else if (stateMachine.is(GAME_STATES.LEVEL_WIN)) {
        if (currentLevelIndex + 1 < LEVELS.length) {
          loadLevel(currentLevelIndex + 1);
          stateMachine.transition(GAME_STATES.CALIBRATING);
        } else {
          stateMachine.transition(GAME_STATES.VICTORY);
        }
      } else if (stateMachine.is(GAME_STATES.VICTORY)) {
        loadLevel(0);
        stateMachine.transition(GAME_STATES.CALIBRATING);
      }
    },
    onStageClick(point) {
      if (stateMachine.is(GAME_STATES.TITLE)) {
        stateMachine.transition(GAME_STATES.CALIBRATING);
        return;
      }
      if (stateMachine.is(GAME_STATES.CALIBRATING) && hud.hitTestLaunchButton(point.x, point.y)) {
        resetMarbleToStart();
        stateMachine.transition(GAME_STATES.SIMULATING_MARBLE);
      }
    },
    onReleaseMarble() {
      if (stateMachine.is(GAME_STATES.CALIBRATING)) {
        resetMarbleToStart();
        stateMachine.transition(GAME_STATES.SIMULATING_MARBLE);
      }
    },
    onRestart() {
      if (!stateMachine.is(GAME_STATES.TITLE)) {
        loadLevel(stateMachine.is(GAME_STATES.VICTORY) ? 0 : currentLevelIndex);
        stateMachine.transition(GAME_STATES.CALIBRATING, null, { force: true });
      }
    },
    onEscape() {
      if (!stateMachine.is(GAME_STATES.TITLE)) {
        loadLevel(0);
        stateMachine.transition(GAME_STATES.TITLE);
      }
    },
  });

  if (micrometers.length > 0) {
    input.setSelectedDial(micrometers[0].id);
  }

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
        const goal = currentLevel.goal;
        if (Math.hypot(marble.x - goal.x, marble.y - goal.y) <= marble.radius + goal.radius) {
          stateMachine.transition(GAME_STATES.LEVEL_WIN);
          return;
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

      // Goal shuttle basket
      const goal = currentLevel.goal;
      ctx.save();
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, goal.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(212, 168, 92, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#f5d287';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      renderer.drawMarble(ctx, marble);
      for (const dial of micrometers) {
        dial.render(ctx, {
          hovered: input.hoveredDialId === dial.id,
          selected: input.selectedDialId === dial.id,
        });
      }

      hud.render(ctx, {
        state: stateMachine.currentState,
        levelNumber: currentLevel.id,
        totalLevels: LEVELS.length,
        movesRemaining: moveBudget.movesRemaining,
        refundStreak: moveBudget.streak,
        accuracyPercent: computeCalibrationAccuracy(micrometers),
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
