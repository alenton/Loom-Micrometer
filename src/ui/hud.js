/**
 * Diegetic Brass HUD & Win/Fail Overlays for G0940: Loom Micrometer.
 * Renders Level #, Moves Remaining, Refund Streak, Calibration Accuracy %,
 * a clickable LAUNCH MARBLE button, and instant R restart modals.
 */

import { GAME_STATES } from '../engine/stateMachine.js';

export const LAUNCH_BUTTON_RECT = Object.freeze({
  x: 1044,
  y: 40,
  width: 196,
  height: 48,
});

export const LEVEL_SELECTOR_ORIGIN = Object.freeze({
  x: 792,
  y: 40,
  pillWidth: 32,
  pillHeight: 48,
  gap: 3,
});

/**
 * Computes overall calibration accuracy percentage [0, 100] across micrometers.
 * @param {Array<{ value: number, targetValue?: number | null }>} micrometers
 * @returns {number}
 */
export function computeCalibrationAccuracy(micrometers) {
  const targeted = micrometers.filter((m) => typeof m.targetValue === 'number');
  if (targeted.length === 0) {
    return 100;
  }

  let totalScore = 0;
  for (const dial of targeted) {
    const diff = Math.abs(dial.value - dial.targetValue);
    // 0.0 mm diff = 100%, 2.0+ mm diff = 0%
    const score = Math.max(0, 1 - diff / 2.0);
    totalScore += score;
  }

  return Math.round((totalScore / targeted.length) * 100);
}

/**
 * Diegetic HUD and modal overlay renderer + button hit-tester.
 */
export class DiegeticHud {
  /**
   * @param {number} [width=1280]
   * @param {number} [height=720]
   */
  constructor(width = 1280, height = 720) {
    this.width = width;
    this.height = height;
    this.launchRect = { ...LAUNCH_BUTTON_RECT };
  }

  /**
   * Checks whether logical point `(x, y)` is inside the LAUNCH MARBLE button.
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  hitTestLaunchButton(x, y) {
    const r = this.launchRect;
    return x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
  }

  /**
   * Returns the 0-based level index if `(x, y)` hits a level selector pill, else -1.
   * @param {number} x
   * @param {number} y
   * @param {number} [totalLevels=7]
   * @returns {number}
   */
  hitTestLevelPill(x, y, totalLevels = 7) {
    const { x: ox, y: oy, pillWidth, pillHeight, gap } = LEVEL_SELECTOR_ORIGIN;
    if (y < oy || y > oy + pillHeight) return -1;
    for (let i = 0; i < totalLevels; i += 1) {
      const px = ox + i * (pillWidth + gap);
      if (x >= px && x <= px + pillWidth) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Renders the top diegetic brass HUD bar and any active state modal.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{
   *   state: string,
   *   levelNumber: number,
   *   totalLevels: number,
   *   movesRemaining: number,
   *   refundStreak: number,
   *   accuracyPercent: number,
   *   pointerX: number,
   *   pointerY: number,
   *   failReason?: string | null,
   *   refundBannerTimer?: number,
   * }} data
   */
  render(ctx, data) {
    this._drawTopBar(ctx, data);
    this._drawLevelSelector(ctx, data);
    this._drawLaunchButton(ctx, data);
    if (data.state === GAME_STATES.CALIBRATING && data.levelNumber <= 2) {
      this._drawOnboardingCallouts(ctx, data.levelNumber, data.micrometers ?? []);
    }

    if (data.state === GAME_STATES.LEVEL_WIN) {
      this._drawModal(ctx, {
        title: 'WEFT CALIBRATED',
        subtitle: `LEVEL ${String(data.levelNumber).padStart(2, '0')} COMPLETE  •  ACCURACY ${data.accuracyPercent}%`,
        hint: 'PRESS ENTER FOR NEXT LEVEL  •  PRESS R TO REPLAY',
        accent: '#e2b96f',
      });
    } else if (data.state === GAME_STATES.LEVEL_FAIL) {
      const reasonText =
        data.failReason === 'warp_thread'
          ? 'TANGLED WARP THREAD SEVERED THE RUN'
          : 'MARBLE FELL INTO UNBRIDGED GAP';
      this._drawModal(ctx, {
        title: 'CALIBRATION FAILED',
        subtitle: reasonText,
        hint: 'PRESS R FOR INSTANT RESTART',
        accent: '#e85a4f',
      });
    } else if (data.state === GAME_STATES.VICTORY) {
      this._drawModal(ctx, {
        title: 'MASTER TAPESTRY COMPLETE',
        subtitle: `ALL ${data.totalLevels} LOOM INSTRUMENTS CALIBRATED`,
        hint: 'PRESS ENTER OR R TO BEGIN NEW RUN',
        accent: '#f5d287',
      });
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} data
   */
  _drawTopBar(ctx, data) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 14, 11, 0.9)';
    ctx.strokeStyle = 'rgba(184, 138, 68, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.fillRect(40, 40, 740, 48);
    ctx.strokeRect(40, 40, 740, 48);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // Level #
    ctx.fillStyle = '#d4a85c';
    ctx.font = '700 13px Consolas, "Courier New", monospace';
    ctx.fillText(`LVL ${String(data.levelNumber).padStart(2, '0')}/${String(data.totalLevels).padStart(2, '0')}`, 58, 64);

    // Moves Remaining
    const lowMoves = data.movesRemaining <= 3;
    ctx.fillStyle = lowMoves ? '#ff8b7b' : '#f3e7cf';
    ctx.font = '600 13px Consolas, "Courier New", monospace';
    ctx.fillText(`MOVES: ${data.movesRemaining}`, 190, 64);

    // Refund Streak
    ctx.fillStyle = data.refundStreak > 0 ? '#f5d287' : 'rgba(239, 228, 204, 0.65)';
    ctx.fillText(`STREAK: ${data.refundStreak}x`, 335, 64);

    // Calibration Accuracy %
    ctx.fillStyle = data.accuracyPercent >= 95 ? '#8fe3a1' : '#f3e7cf';
    ctx.fillText(`ACCURACY: ${data.accuracyPercent}%`, 485, 64);

    if ((data.refundBannerTimer ?? 0) > 0) {
      ctx.fillStyle = '#f5d287';
      ctx.fillText('+1 REFUND', 655, 64);
    }

    ctx.restore();
  }

  /**
   * Draws subtle non-intrusive onboarding tooltips on Levels 1 and 2.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} levelNumber
   * @param {Array<{ x: number, y: number, radius: number, targetValue?: number | null }>} micrometers
   */
  _drawOnboardingCallouts(ctx, levelNumber, micrometers) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px Consolas, "Courier New", monospace';

    const drawPill = (x, y, text) => {
      const w = Math.max(180, text.length * 7.2 + 20);
      const h = 24;
      ctx.fillStyle = 'rgba(20, 14, 11, 0.84)';
      ctx.strokeStyle = 'rgba(212, 168, 92, 0.45)';
      ctx.lineWidth = 1;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.strokeRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.fillStyle = 'rgba(245, 224, 172, 0.9)';
      ctx.fillText(text, x, y);
    };

    if (levelNumber === 1) {
      if (micrometers[0]) {
        drawPill(micrometers[0].x, micrometers[0].y - micrometers[0].radius - 26, 'DRAG, WHEEL, OR A/D TO DIAL');
      }
      if (micrometers[1]) {
        drawPill(
          micrometers[1].x,
          micrometers[1].y - micrometers[1].radius - 26,
          `TARGET ${micrometers[1].targetValue?.toFixed(1) ?? '5.0'} = +1 REFUND`
        );
      }
      drawPill(215, 112, 'CONSERVE MOVES: EXACT MATCHES REFUND +1');
    } else if (levelNumber === 2) {
      if (micrometers[1]) {
        drawPill(micrometers[1].x, micrometers[1].y - micrometers[1].radius - 26, '2:1 COUPLED: SHIFTS BRIDGE A TILT');
      }
      drawPill(215, 112, 'CALIBRATE IN ORDER TO SAVE MOVES');
    }

    ctx.restore();
  }

  /**
   * Draws the compact top-bar level selector (Levels 1-7) with star ratings.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} data
   */
  _drawLevelSelector(ctx, data) {
    const { x: ox, y: oy, pillWidth, pillHeight, gap } = LEVEL_SELECTOR_ORIGIN;
    const total = data.totalLevels ?? 7;
    const unlockedLevel = data.unlockedLevel ?? total;
    const starsByLevel = data.starsByLevel ?? {};

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < total; i += 1) {
      const levelId = i + 1;
      const px = ox + i * (pillWidth + gap);
      const isCurrent = levelId === data.levelNumber;
      const isUnlocked = levelId <= unlockedLevel;
      const stars = starsByLevel[levelId] ?? 0;

      ctx.fillStyle = isCurrent
        ? 'rgba(184, 138, 68, 0.35)'
        : isUnlocked
          ? 'rgba(24, 17, 13, 0.9)'
          : 'rgba(14, 10, 8, 0.65)';
      ctx.strokeStyle = isCurrent
        ? '#f5d287'
        : isUnlocked
          ? 'rgba(184, 138, 68, 0.5)'
          : 'rgba(120, 96, 64, 0.25)';
      ctx.lineWidth = isCurrent ? 1.8 : 1;
      ctx.fillRect(px, oy, pillWidth, pillHeight);
      ctx.strokeRect(px, oy, pillWidth, pillHeight);

      ctx.fillStyle = isUnlocked ? '#f3e7cf' : 'rgba(239, 228, 204, 0.3)';
      ctx.font = '700 12px Consolas, "Courier New", monospace';
      ctx.fillText(String(levelId), px + pillWidth * 0.5, oy + 17);

      ctx.fillStyle = stars > 0 ? '#f5d287' : 'rgba(239, 228, 204, 0.22)';
      ctx.font = '10px Consolas, "Courier New", monospace';
      ctx.fillText(stars > 0 ? `${stars}★` : '•', px + pillWidth * 0.5, oy + 35);
    }

    ctx.restore();
  }

  /**
   * Draws subtle non-intrusive onboarding tooltips on Levels 1 and 2.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} levelNumber
   * @param {Array<{ x: number, y: number, radius: number, targetValue?: number | null }>} micrometers
   */
  _drawOnboardingCallouts(ctx, levelNumber, micrometers) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px Consolas, "Courier New", monospace';

    const drawPill = (x, y, text) => {
      const w = Math.max(180, text.length * 7.2 + 20);
      const h = 24;
      ctx.fillStyle = 'rgba(20, 14, 11, 0.84)';
      ctx.strokeStyle = 'rgba(212, 168, 92, 0.45)';
      ctx.lineWidth = 1;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.strokeRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.fillStyle = 'rgba(245, 224, 172, 0.9)';
      ctx.fillText(text, x, y);
    };

    if (levelNumber === 1) {
      if (micrometers[0]) {
        drawPill(micrometers[0].x, micrometers[0].y - micrometers[0].radius - 26, 'DRAG, WHEEL, OR A/D TO DIAL');
      }
      if (micrometers[1]) {
        drawPill(
          micrometers[1].x,
          micrometers[1].y - micrometers[1].radius - 26,
          `TARGET ${micrometers[1].targetValue?.toFixed(1) ?? '5.0'} = +1 REFUND`
        );
      }
      drawPill(215, 112, 'CONSERVE MOVES: EXACT MATCHES REFUND +1');
    } else if (levelNumber === 2) {
      if (micrometers[1]) {
        drawPill(micrometers[1].x, micrometers[1].y - micrometers[1].radius - 26, '2:1 COUPLED: SHIFTS BRIDGE A TILT');
      }
      drawPill(215, 112, 'CALIBRATE IN ORDER TO SAVE MOVES');
    }

    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} data
   */
  _drawLaunchButton(ctx, data) {
    const r = this.launchRect;
    const isCalibrating = data.state === GAME_STATES.CALIBRATING;
    const isHovered = isCalibrating && this.hitTestLaunchButton(data.pointerX, data.pointerY);

    ctx.save();
    ctx.fillStyle = isCalibrating
      ? isHovered
        ? '#7a4b22'
        : '#543115'
      : 'rgba(28, 20, 15, 0.72)';
    ctx.strokeStyle = isHovered ? '#f7d894' : '#b88a44';
    ctx.lineWidth = isHovered ? 2 : 1.4;
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.strokeRect(r.x, r.y, r.width, r.height);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isCalibrating ? '#f8e6be' : 'rgba(239, 228, 204, 0.45)';
    ctx.font = '700 13px Consolas, "Courier New", monospace';
    ctx.fillText('LAUNCH MARBLE', r.x + r.width * 0.5, r.y + r.height * 0.5);
    ctx.restore();
  }

  /**
   * Draws subtle non-intrusive onboarding tooltips on Levels 1 and 2.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} levelNumber
   * @param {Array<{ x: number, y: number, radius: number, targetValue?: number | null }>} micrometers
   */
  _drawOnboardingCallouts(ctx, levelNumber, micrometers) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px Consolas, "Courier New", monospace';

    const drawPill = (x, y, text) => {
      const w = Math.max(180, text.length * 7.2 + 20);
      const h = 24;
      ctx.fillStyle = 'rgba(20, 14, 11, 0.84)';
      ctx.strokeStyle = 'rgba(212, 168, 92, 0.45)';
      ctx.lineWidth = 1;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.strokeRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.fillStyle = 'rgba(245, 224, 172, 0.9)';
      ctx.fillText(text, x, y);
    };

    if (levelNumber === 1) {
      if (micrometers[0]) {
        drawPill(micrometers[0].x, micrometers[0].y - micrometers[0].radius - 26, 'DRAG, WHEEL, OR A/D TO DIAL');
      }
      if (micrometers[1]) {
        drawPill(
          micrometers[1].x,
          micrometers[1].y - micrometers[1].radius - 26,
          `TARGET ${micrometers[1].targetValue?.toFixed(1) ?? '5.0'} = +1 REFUND`
        );
      }
      drawPill(215, 112, 'CONSERVE MOVES: EXACT MATCHES REFUND +1');
    } else if (levelNumber === 2) {
      if (micrometers[1]) {
        drawPill(micrometers[1].x, micrometers[1].y - micrometers[1].radius - 26, '2:1 COUPLED: SHIFTS BRIDGE A TILT');
      }
      drawPill(215, 112, 'CALIBRATE IN ORDER TO SAVE MOVES');
    }

    ctx.restore();
  }

  /**
   * Draws the compact top-bar level selector (Levels 1-7) with star ratings.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} data
   */
  _drawLevelSelector(ctx, data) {
    const { x: ox, y: oy, pillWidth, pillHeight, gap } = LEVEL_SELECTOR_ORIGIN;
    const total = data.totalLevels ?? 7;
    const unlockedLevel = data.unlockedLevel ?? total;
    const starsByLevel = data.starsByLevel ?? {};

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < total; i += 1) {
      const levelId = i + 1;
      const px = ox + i * (pillWidth + gap);
      const isCurrent = levelId === data.levelNumber;
      const isUnlocked = levelId <= unlockedLevel;
      const stars = starsByLevel[levelId] ?? 0;

      ctx.fillStyle = isCurrent
        ? 'rgba(184, 138, 68, 0.35)'
        : isUnlocked
          ? 'rgba(24, 17, 13, 0.9)'
          : 'rgba(14, 10, 8, 0.65)';
      ctx.strokeStyle = isCurrent
        ? '#f5d287'
        : isUnlocked
          ? 'rgba(184, 138, 68, 0.5)'
          : 'rgba(120, 96, 64, 0.25)';
      ctx.lineWidth = isCurrent ? 1.8 : 1;
      ctx.fillRect(px, oy, pillWidth, pillHeight);
      ctx.strokeRect(px, oy, pillWidth, pillHeight);

      ctx.fillStyle = isUnlocked ? '#f3e7cf' : 'rgba(239, 228, 204, 0.3)';
      ctx.font = '700 12px Consolas, "Courier New", monospace';
      ctx.fillText(String(levelId), px + pillWidth * 0.5, oy + 17);

      ctx.fillStyle = stars > 0 ? '#f5d287' : 'rgba(239, 228, 204, 0.22)';
      ctx.font = '10px Consolas, "Courier New", monospace';
      ctx.fillText(stars > 0 ? `${stars}★` : '•', px + pillWidth * 0.5, oy + 35);
    }

    ctx.restore();
  }

  /**
   * Draws subtle non-intrusive onboarding tooltips on Levels 1 and 2.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} levelNumber
   * @param {Array<{ x: number, y: number, radius: number, targetValue?: number | null }>} micrometers
   */
  _drawOnboardingCallouts(ctx, levelNumber, micrometers) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px Consolas, "Courier New", monospace';

    const drawPill = (x, y, text) => {
      const w = Math.max(180, text.length * 7.2 + 20);
      const h = 24;
      ctx.fillStyle = 'rgba(20, 14, 11, 0.84)';
      ctx.strokeStyle = 'rgba(212, 168, 92, 0.45)';
      ctx.lineWidth = 1;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.strokeRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.fillStyle = 'rgba(245, 224, 172, 0.9)';
      ctx.fillText(text, x, y);
    };

    if (levelNumber === 1) {
      if (micrometers[0]) {
        drawPill(micrometers[0].x, micrometers[0].y - micrometers[0].radius - 26, 'DRAG, WHEEL, OR A/D TO DIAL');
      }
      if (micrometers[1]) {
        drawPill(
          micrometers[1].x,
          micrometers[1].y - micrometers[1].radius - 26,
          `TARGET ${micrometers[1].targetValue?.toFixed(1) ?? '5.0'} = +1 REFUND`
        );
      }
      drawPill(215, 112, 'CONSERVE MOVES: EXACT MATCHES REFUND +1');
    } else if (levelNumber === 2) {
      if (micrometers[1]) {
        drawPill(micrometers[1].x, micrometers[1].y - micrometers[1].radius - 26, '2:1 COUPLED: SHIFTS BRIDGE A TILT');
      }
      drawPill(215, 112, 'CALIBRATE IN ORDER TO SAVE MOVES');
    }

    ctx.restore();
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ title: string, subtitle: string, hint: string, accent: string }} modal
   */
  _drawModal(ctx, modal) {
    const mw = 560;
    const mh = 190;
    const mx = (this.width - mw) * 0.5;
    const my = (this.height - mh) * 0.5;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 7, 6, 0.68)';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.fillStyle = 'rgba(24, 16, 12, 0.96)';
    ctx.strokeStyle = modal.accent;
    ctx.lineWidth = 2;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = modal.accent;
    ctx.font = '700 26px Georgia, "Palatino Linotype", serif';
    ctx.fillText(modal.title, this.width * 0.5, my + 56);

    ctx.fillStyle = '#f3e7cf';
    ctx.font = '600 13px Consolas, "Courier New", monospace';
    ctx.fillText(modal.subtitle, this.width * 0.5, my + 102);

    ctx.fillStyle = 'rgba(239, 228, 204, 0.72)';
    ctx.font = '12px Consolas, "Courier New", monospace';
    ctx.fillText(modal.hint, this.width * 0.5, my + 144);
    ctx.restore();
  }

  /**
   * Draws subtle non-intrusive onboarding tooltips on Levels 1 and 2.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} levelNumber
   * @param {Array<{ x: number, y: number, radius: number, targetValue?: number | null }>} micrometers
   */
  _drawOnboardingCallouts(ctx, levelNumber, micrometers) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px Consolas, "Courier New", monospace';

    const drawPill = (x, y, text) => {
      const w = Math.max(180, text.length * 7.2 + 20);
      const h = 24;
      ctx.fillStyle = 'rgba(20, 14, 11, 0.84)';
      ctx.strokeStyle = 'rgba(212, 168, 92, 0.45)';
      ctx.lineWidth = 1;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.strokeRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.fillStyle = 'rgba(245, 224, 172, 0.9)';
      ctx.fillText(text, x, y);
    };

    if (levelNumber === 1) {
      if (micrometers[0]) {
        drawPill(micrometers[0].x, micrometers[0].y - micrometers[0].radius - 26, 'DRAG, WHEEL, OR A/D TO DIAL');
      }
      if (micrometers[1]) {
        drawPill(
          micrometers[1].x,
          micrometers[1].y - micrometers[1].radius - 26,
          `TARGET ${micrometers[1].targetValue?.toFixed(1) ?? '5.0'} = +1 REFUND`
        );
      }
      drawPill(215, 112, 'CONSERVE MOVES: EXACT MATCHES REFUND +1');
    } else if (levelNumber === 2) {
      if (micrometers[1]) {
        drawPill(micrometers[1].x, micrometers[1].y - micrometers[1].radius - 26, '2:1 COUPLED: SHIFTS BRIDGE A TILT');
      }
      drawPill(215, 112, 'CALIBRATE IN ORDER TO SAVE MOVES');
    }

    ctx.restore();
  }

  /**
   * Draws the compact top-bar level selector (Levels 1-7) with star ratings.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} data
   */
  _drawLevelSelector(ctx, data) {
    const { x: ox, y: oy, pillWidth, pillHeight, gap } = LEVEL_SELECTOR_ORIGIN;
    const total = data.totalLevels ?? 7;
    const unlockedLevel = data.unlockedLevel ?? total;
    const starsByLevel = data.starsByLevel ?? {};

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < total; i += 1) {
      const levelId = i + 1;
      const px = ox + i * (pillWidth + gap);
      const isCurrent = levelId === data.levelNumber;
      const isUnlocked = levelId <= unlockedLevel;
      const stars = starsByLevel[levelId] ?? 0;

      ctx.fillStyle = isCurrent
        ? 'rgba(184, 138, 68, 0.35)'
        : isUnlocked
          ? 'rgba(24, 17, 13, 0.9)'
          : 'rgba(14, 10, 8, 0.65)';
      ctx.strokeStyle = isCurrent
        ? '#f5d287'
        : isUnlocked
          ? 'rgba(184, 138, 68, 0.5)'
          : 'rgba(120, 96, 64, 0.25)';
      ctx.lineWidth = isCurrent ? 1.8 : 1;
      ctx.fillRect(px, oy, pillWidth, pillHeight);
      ctx.strokeRect(px, oy, pillWidth, pillHeight);

      ctx.fillStyle = isUnlocked ? '#f3e7cf' : 'rgba(239, 228, 204, 0.3)';
      ctx.font = '700 12px Consolas, "Courier New", monospace';
      ctx.fillText(String(levelId), px + pillWidth * 0.5, oy + 17);

      ctx.fillStyle = stars > 0 ? '#f5d287' : 'rgba(239, 228, 204, 0.22)';
      ctx.font = '10px Consolas, "Courier New", monospace';
      ctx.fillText(stars > 0 ? `${stars}★` : '•', px + pillWidth * 0.5, oy + 35);
    }

    ctx.restore();
  }

  /**
   * Draws subtle non-intrusive onboarding tooltips on Levels 1 and 2.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} levelNumber
   * @param {Array<{ x: number, y: number, radius: number, targetValue?: number | null }>} micrometers
   */
  _drawOnboardingCallouts(ctx, levelNumber, micrometers) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px Consolas, "Courier New", monospace';

    const drawPill = (x, y, text) => {
      const w = Math.max(180, text.length * 7.2 + 20);
      const h = 24;
      ctx.fillStyle = 'rgba(20, 14, 11, 0.84)';
      ctx.strokeStyle = 'rgba(212, 168, 92, 0.45)';
      ctx.lineWidth = 1;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.strokeRect(x - w * 0.5, y - h * 0.5, w, h);
      ctx.fillStyle = 'rgba(245, 224, 172, 0.9)';
      ctx.fillText(text, x, y);
    };

    if (levelNumber === 1) {
      if (micrometers[0]) {
        drawPill(micrometers[0].x, micrometers[0].y - micrometers[0].radius - 26, 'DRAG, WHEEL, OR A/D TO DIAL');
      }
      if (micrometers[1]) {
        drawPill(
          micrometers[1].x,
          micrometers[1].y - micrometers[1].radius - 26,
          `TARGET ${micrometers[1].targetValue?.toFixed(1) ?? '5.0'} = +1 REFUND`
        );
      }
      drawPill(215, 112, 'CONSERVE MOVES: EXACT MATCHES REFUND +1');
    } else if (levelNumber === 2) {
      if (micrometers[1]) {
        drawPill(micrometers[1].x, micrometers[1].y - micrometers[1].radius - 26, '2:1 COUPLED: SHIFTS BRIDGE A TILT');
      }
      drawPill(215, 112, 'CALIBRATE IN ORDER TO SAVE MOVES');
    }

    ctx.restore();
  }
}
