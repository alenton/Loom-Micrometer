/**
 * G0940: Loom Micrometer — Entry Point (Phase 05)
 * Uses LoomRenderer for procedural tapestry-loft parallax threads,
 * brushed brass micrometer housings, engraved vernier ticks, and warm lantern lighting.
 */

import { SoundSynthesizer } from './audio.js';
import { GameLoop } from './engine/gameLoop.js';
import { GAME_STATES, StateMachine } from './engine/stateMachine.js';
import { BridgeLinkageSystem, WeavingBridge } from './entities/bridge.js';
import { MicrometerNode } from './entities/micrometer.js';
import { WarpThread } from './entities/warpThread.js';
import { InputManager } from './input.js';
import { LEVELS } from './levels/levelData.js';
import { createMarble, stepMarblePhysics } from './physics.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, LoomRenderer } from './renderer.js';
import { SaveSystem } from './progression/saveSystem.js';
import { MoveBudgetManager } from './rules/moveBudget.js';
import { computeCalibrationAccuracy, DiegeticHud } from './ui/hud.js';
import { TutorialOverlay } from './ui/tutorialOverlay.js';
import { computeGhostTrajectory, EffectsManager } from './vfx/particles.js';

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
  const tutorial = new TutorialOverlay();
  const saveSystem = new SaveSystem(LEVELS.length);
  const audio = new SoundSynthesizer();
  const vfx = new EffectsManager();
  const stateMachine = new StateMachine(GAME_STATES.TITLE);

  let currentLevelIndex = 0;
  let micrometers = [];
  let bridges = [];
  let warpThreads = [];
  let linkageSystem = new BridgeLinkageSystem([], []);
  const moveBudget = new MoveBudgetManager(12);
  let goal = { x: 1045, y: 352, radius: 26 };
  let marble = createMarble({ x: 180, y: 215, radius: 13 });
  let refundBannerTimer = 0;

  const resetMarbleToSpawn = () => {
    const level = LEVELS[currentLevelIndex];
    marble = createMarble(level.marbleSpawn);
  };

  const loadLevel = (index) => {
    currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const level = LEVELS[currentLevelIndex];
    micrometers = level.micrometers.map((cfg) => new MicrometerNode(cfg));
    bridges = level.bridges.map((cfg) => new WeavingBridge(cfg));
    warpThreads = level.warpThreads.map((cfg) => new WarpThread(cfg));
    linkageSystem = new BridgeLinkageSystem(micrometers, bridges);
    linkageSystem.syncTargets();
    for (const bridge of bridges) {
      bridge.snapToTarget();
    }
    moveBudget.reset(level.moveBudget);
    goal = { ...level.goal };
    refundBannerTimer = 0;
    resetMarbleToSpawn();
    tutorial.show(level.id);
    if (typeof input !== 'undefined') {
      input.setSelectedDial(micrometers[0]?.id ?? null);
    }
  };

  const input = new InputManager({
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
        audio.playDialClick();
        const budgetResult = moveBudget.recordDialStep(dial, Math.abs(res.actualDelta));
        if (budgetResult.refunded) {
          refundBannerTimer = 1.6;
          audio.playRefundChime();
          vfx.emitSparkBurst(dial.x, dial.y, 20);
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
    onSelectDialIndex(index) {
      if (!stateMachine.is(GAME_STATES.CALIBRATING)) {
        return;
      }
      if (index >= 0 && index < micrometers.length) {
        input.setSelectedDial(micrometers[index].id);
      }
    },
    onConfirm() {
      if (tutorial.visible) {
        tutorial.hide();
        return;
      }
      if (stateMachine.is(GAME_STATES.TITLE)) {
        loadLevel(0);
        stateMachine.transition(GAME_STATES.CALIBRATING);
      } else if (stateMachine.is(GAME_STATES.CALIBRATING)) {
        resetMarbleToSpawn();
        stateMachine.transition(GAME_STATES.SIMULATING_MARBLE);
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
      if (tutorial.visible) {
        tutorial.hide();
        return;
      }
      if (stateMachine.is(GAME_STATES.TITLE)) {
        loadLevel(0);
        stateMachine.transition(GAME_STATES.CALIBRATING);
        return;
      }
      const pillIdx = hud.hitTestLevelPill(point.x, point.y, LEVELS.length);
      if (pillIdx >= 0 && saveSystem.isLevelUnlocked(pillIdx + 1)) {
        loadLevel(pillIdx);
        stateMachine.transition(GAME_STATES.CALIBRATING, null, { force: true });
        return;
      }
      if (stateMachine.is(GAME_STATES.CALIBRATING) && hud.hitTestLaunchButton(point.x, point.y)) {
        resetMarbleToSpawn();
        stateMachine.transition(GAME_STATES.SIMULATING_MARBLE);
      }
    },
    onReleaseMarble() {
      if (tutorial.visible) {
        tutorial.hide();
        return;
      }
      if (stateMachine.is(GAME_STATES.CALIBRATING)) {
        resetMarbleToSpawn();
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
        stateMachine.transition(GAME_STATES.TITLE);
      }
    },
  });

  loadLevel(0);

  const gameLoop = new GameLoop({
    onFixedUpdate(fixedDt) {
      input.update(fixedDt);
      tutorial.update(fixedDt);
      linkageSystem.update(fixedDt);
      for (const thread of warpThreads) {
        thread.update(fixedDt);
      }
      stateMachine.update(fixedDt);
      if (refundBannerTimer > 0) {
        refundBannerTimer = Math.max(0, refundBannerTimer - fixedDt);
      }

      vfx.update(fixedDt);
      if (stateMachine.is(GAME_STATES.SIMULATING_MARBLE)) {
        const result = stepMarblePhysics(marble, bridges, fixedDt);
        vfx.recordTrail(marble.x, marble.y, fixedDt);
        if (result.contacts.length > 0) {
          vfx.triggerShake(3.5, 0.12);
        }
        audio.updateRollingHum(Math.hypot(marble.vx, marble.vy), result.grounded);
        for (const thread of warpThreads) {
          if (thread.intersectsMarble(marble)) {
            thread.triggered = true;
            marble.severed = true;
            audio.stopRollingHum();
            audio.playWarpSnap();
            vfx.triggerShake(7, 0.22);
            stateMachine.transition(GAME_STATES.LEVEL_FAIL, { reason: 'warp_thread' });
            return;
          }
        }
        if (Math.hypot(marble.x - goal.x, marble.y - goal.y) <= marble.radius + goal.radius) {
          audio.stopRollingHum();
          audio.playVictoryFanfare();
          saveSystem.recordLevelWin(
            LEVELS[currentLevelIndex].id,
            moveBudget.movesRemaining,
            moveBudget.refundsEarned
          );
          stateMachine.transition(GAME_STATES.LEVEL_WIN);
          return;
        }
        if (result.fallen) {
          audio.stopRollingHum();
          stateMachine.transition(GAME_STATES.LEVEL_FAIL, { reason: 'gap_fall' });
        }
      } else {
        audio.stopRollingHum();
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

      const shake = vfx.getShakeOffset();
      ctx.save();
      ctx.translate(shake.x, shake.y);

      linkageSystem.drawLinkageFilaments(ctx);
      for (const bridge of bridges) {
        renderer.drawWeavingBridge(ctx, bridge);
      }
      if (stateMachine.is(GAME_STATES.CALIBRATING)) {
        vfx.renderGhostTrajectory(ctx, computeGhostTrajectory(LEVELS[currentLevelIndex].marbleSpawn, bridges));
      }
      // Goal shuttle basket
      ctx.save();
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, goal.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(218, 172, 92, 0.16)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#f5d287';
      ctx.stroke();
      ctx.restore();

      for (const thread of warpThreads) {
        thread.render(ctx);
      }
      vfx.render(ctx);
      renderer.drawMarble(ctx, marble);
      for (const dial of micrometers) {
        dial.render(ctx, {
          hovered: input.hoveredDialId === dial.id,
          selected: input.selectedDialId === dial.id,
        });
      }
      ctx.restore();

      hud.render(ctx, {
        state: stateMachine.currentState,
        levelNumber: currentLevelIndex + 1,
        totalLevels: LEVELS.length,
        movesRemaining: moveBudget.movesRemaining,
        refundStreak: moveBudget.streak,
        accuracyPercent: computeCalibrationAccuracy(micrometers),
        pointerX: input.pointer.x,
        pointerY: input.pointer.y,
        failReason: stateMachine.payload?.reason ?? null,
        refundBannerTimer,
        unlockedLevel: saveSystem.data.unlockedLevel,
        starsByLevel: saveSystem.data.starsByLevel,
        micrometers,
      });
      tutorial.render(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    },
  });

  const handleResize = () => configureCanvasResolution(canvas, ctx);
  window.addEventListener('resize', handleResize);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) {
      audio.toggleMute();
    }
  });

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
