/**
 * Interactive Animated Tutorial Overlay for G0940: Loom Micrometer.
 * Displays a looping motion-diagram demonstration and level-specific
 * instructions at the start of every level (Levels 1-7).
 */

const LEVEL_TUTORIALS = Object.freeze({
  1: {
    title: 'LEVEL 1: TWO-NODE APPRENTICE LOOM',
    mode: 'dial_and_refund',
    steps: [
      '1. Drag, scroll wheel, or press A / D to rotate the brass micrometer.',
      '2. Align both bridges to their target (5.0 mm) to earn +1 Move Refund.',
      '3. Press SPACE or click LAUNCH MARBLE to roll into the shuttle basket.',
    ],
  },
  2: {
    title: 'LEVEL 2: COUPLED WEFT TENSION',
    mode: 'coupled',
    steps: [
      '1. Node B has a 2:1 mechanical coupling that also shifts Bridge A tilt.',
      '2. Calibrate in order and hit exact 5.0 mm targets for +1 refunds.',
      '3. Avoid the static crimson warp thread barrier.',
    ],
  },
  3: {
    title: 'LEVEL 3: SWAYING WARP PENDULUMS',
    mode: 'pendulum',
    steps: [
      '1. Calibrate both bridges to 5.0 mm first.',
      '2. Watch the oscillating warp threads cross the middle path.',
      '3. Time your SPACE launch during a clear phase window!',
    ],
  },
  4: {
    title: 'LEVEL 4: VERNIER SPLIT-SHUTTLE',
    mode: 'split',
    steps: [
      '1. The SPLIT dial extends Bridge 2 AND lowers Bridge 3 together.',
      '2. Counter-phased warp threads alternate blocking the path.',
      '3. Budget is tight (9 moves) — use exact-match refunds!',
    ],
  },
  5: {
    title: 'LEVEL 5: THE CRIMSON TAPESTRY LOOM',
    mode: 'rebound',
    steps: [
      '1. The crimson Spring-Shuttle Pad bounces the marble to the upper tier.',
      '2. You start with only 6 moves — exact-match refunds are mandatory!',
      '3. Time your launch past the diagonal sweeping warp threads.',
    ],
  },
  6: {
    title: 'LEVEL 6: SYNCHRONIZED SPOOL CASCADE',
    mode: 'drift',
    steps: [
      '1. REV dials are reverse-threaded: clockwise lowers the bridge.',
      '2. Bridges 1 & 2 drift along weft tracks — time your launch!',
      '3. Thread the marble through 3 crisscrossing warp hazards.',
    ],
  },
  7: {
    title: "LEVEL 7: GRAND MASTER'S LOOM FINALE",
    mode: 'master',
    steps: [
      '1. 5-node array combining coupled, split-shuttle, reverse, and drifting bridges.',
      '2. Ultra-strict 6-move budget: every exact-match refund is required.',
      '3. Use Tab or 1-5 keys to switch dials, Shift+Arrow for 0.1 mm precision.',
    ],
  },
});

/**
 * Renders an animated motion-diagram tutorial at the start of each level.
 */
export class TutorialOverlay {
  constructor() {
    this.visible = false;
    this.levelId = 1;
    this._elapsed = 0;
  }

  /**
   * Opens the tutorial for `levelId`.
   * @param {number} levelId
   */
  show(levelId) {
    this.levelId = levelId;
    this.visible = true;
    this._elapsed = 0;
  }

  hide() {
    this.visible = false;
  }

  /**
   * @param {number} dt
   */
  update(dt) {
    if (this.visible && dt > 0) {
      this._elapsed += dt;
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} width
   * @param {number} height
   */
  render(ctx, width, height) {
    if (!this.visible) return;

    const info = LEVEL_TUTORIALS[this.levelId] ?? LEVEL_TUTORIALS[1];
    const mw = 680;
    const mh = 360;
    const mx = (width - mw) * 0.5;
    const my = (height - mh) * 0.5;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 6, 5, 0.78)';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(22, 15, 11, 0.97)';
    ctx.strokeStyle = '#d4a85c';
    ctx.lineWidth = 2;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    // Header
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5d287';
    ctx.font = '700 18px Georgia, "Palatino Linotype", serif';
    ctx.fillText(info.title, width * 0.5, my + 32);

    // Animated motion preview box
    const boxX = mx + 36;
    const boxY = my + 58;
    const boxW = mw - 72;
    const boxH = 135;
    ctx.fillStyle = 'rgba(12, 9, 8, 0.9)';
    ctx.strokeStyle = 'rgba(184, 138, 68, 0.4)';
    ctx.lineWidth = 1;
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    this._drawMotionDemo(ctx, boxX, boxY, boxW, boxH, info.mode);

    // Step-by-step instructions
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f3e7cf';
    ctx.font = '13px Consolas, "Courier New", monospace';
    info.steps.forEach((line, idx) => {
      ctx.fillText(line, mx + 40, my + 222 + idx * 26);
    });

    // Start prompt
    const pulse = 0.6 + 0.4 * Math.sin(this._elapsed * 3.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(245, 210, 135, ${pulse})`;
    ctx.font = '700 13px Consolas, "Courier New", monospace';
    ctx.fillText('CLICK ANYWHERE OR PRESS ENTER / SPACE TO START', width * 0.5, my + mh - 28);

    ctx.restore();
  }

  /**
   * Draws a looping animated motion demonstration inside the preview box.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} bx
   * @param {number} by
   * @param {number} bw
   * @param {number} bh
   * @param {string} mode
   */
  _drawMotionDemo(ctx, bx, by, bw, bh, mode) {
    const t = this._elapsed;
    const cycle = (t % 3.2) / 3.2;

    // Left: animated rotating brass dial
    const dialX = bx + 78;
    const dialY = by + bh * 0.5;
    const dialR = 34;
    const needleAngle = -Math.PI * 0.5 + Math.sin(t * 2.1) * 1.1;

    ctx.beginPath();
    ctx.arc(dialX, dialY, dialR, 0, Math.PI * 2);
    ctx.fillStyle = '#1b120d';
    ctx.fill();
    ctx.strokeStyle = '#d4a85c';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(dialX, dialY);
    ctx.lineTo(dialX + Math.cos(needleAngle) * (dialR - 8), dialY + Math.sin(needleAngle) * (dialR - 8));
    ctx.strokeStyle = '#f8d88e';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Right: animated bridge + rolling marble + hazard demo
    const trackX1 = bx + 165;
    const trackX2 = bx + bw - 40;
    const midX = (trackX1 + trackX2) * 0.5;
    const bridgeY = by + bh * 0.62 + Math.sin(t * 2.1) * (mode === 'drift' ? 10 : 6);

    ctx.strokeStyle = mode === 'rebound' ? '#ff8b7b' : '#d4a85c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(trackX1, bridgeY - 10);
    ctx.lineTo(trackX2, bridgeY + 10);
    ctx.stroke();

    // Animated warp thread if level >= 2
    if (mode !== 'dial_and_refund') {
      const sway = mode === 'coupled' ? 0 : Math.sin(t * 3.0) * 26;
      ctx.strokeStyle = '#e85a4f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(midX - 24, by + 24 + sway);
      ctx.lineTo(midX + 24, by + 24 + sway);
      ctx.stroke();
    }

    // Rolling marble
    const mx = trackX1 + cycle * (trackX2 - trackX1);
    const bounce = mode === 'rebound' && cycle > 0.45 && cycle < 0.85 ? -Math.sin(((cycle - 0.45) / 0.4) * Math.PI) * 44 : 0;
    const my = bridgeY - 10 + cycle * 20 - 11 + bounce;

    ctx.beginPath();
    ctx.arc(mx, my, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#f5d287';
    ctx.fill();
  }
}
