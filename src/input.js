/**
 * Unified Mouse & Keyboard Input Manager for G0940: Loom Micrometer.
 * Supports mouse click-and-drag rotary dialing, mouse wheel micro-stepping,
 * keyboard fine-tuning (A/D, ArrowLeft/ArrowRight), Space to release marble,
 * and R for instant restart.
 */

export const DEFAULT_RADIANS_PER_STEP = Math.PI / 18; // 10 deg per 0.1 mm step
const KEY_REPEAT_INITIAL_DELAY = 0.28;
const KEY_REPEAT_INTERVAL = 0.085;

/**
 * Wraps an angle difference into [-Math.PI, Math.PI].
 * @param {number} delta
 * @returns {number}
 */
export function wrapAngleDelta(delta) {
  let wrapped = delta;
  while (wrapped > Math.PI) wrapped -= Math.PI * 2;
  while (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
}

/**
 * Manages pointer, scroll wheel, and keyboard controls mapped to the
 * 1280x720 logical stage coordinate space.
 */
export class InputManager {
  /**
   * @param {{
   *   canvas: HTMLCanvasElement,
   *   logicalWidth: number,
   *   logicalHeight: number,
   *   getDials?: () => Array<{ id: string, x: number, y: number, radius: number }>,
   *   radiansPerStep?: number,
   *   onDialSelect?: (dialId: string) => void,
   *   onDialStep?: (dialId: string, steps: number, source: 'drag' | 'wheel' | 'keyboard') => void,
   *   onCycleDial?: (direction: 1 | -1) => void,
   *   onReleaseMarble?: () => void,
   *   onRestart?: () => void,
   *   onConfirm?: () => void,
   *   onEscape?: () => void,
   *   onStageClick?: (point: { x: number, y: number }) => void,
   * }} config
   */
  constructor(config) {
    if (!(config?.canvas instanceof HTMLCanvasElement)) {
      throw new Error('InputManager requires a valid HTMLCanvasElement.');
    }

    this.canvas = config.canvas;
    this.logicalWidth = config.logicalWidth;
    this.logicalHeight = config.logicalHeight;
    this.getDials = config.getDials ?? (() => []);
    this.radiansPerStep = config.radiansPerStep ?? DEFAULT_RADIANS_PER_STEP;

    this.callbacks = {
      onDialSelect: config.onDialSelect ?? (() => {}),
      onDialStep: config.onDialStep ?? (() => {}),
      onCycleDial: config.onCycleDial ?? (() => {}),
      onSelectDialIndex: config.onSelectDialIndex ?? (() => {}),
      onReleaseMarble: config.onReleaseMarble ?? (() => {}),
      onRestart: config.onRestart ?? (() => {}),
      onConfirm: config.onConfirm ?? (() => {}),
      onEscape: config.onEscape ?? (() => {}),
      onStageClick: config.onStageClick ?? (() => {}),
    };

    this.pointer = {
      x: this.logicalWidth * 0.5,
      y: this.logicalHeight * 0.5,
      isDown: false,
    };

    this.hoveredDialId = null;
    this.selectedDialId = null;

    this._dragState = {
      active: false,
      dialId: null,
      lastAngle: 0,
      accumulatedRadians: 0,
      didRotate: false,
    };

    this._heldDirection = 0; // -1, 0, +1
    this._repeatTimer = 0;
    this._pressedCodes = new Set();

    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onMouseMove = this._handleMouseMove.bind(this);
    this._onMouseUp = this._handleMouseUp.bind(this);
    this._onWheel = this._handleWheel.bind(this);
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._handleBlur.bind(this);

    this.canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  /**
   * Converts client pointer coordinates to logical 1280x720 stage coordinates.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{ x: number, y: number }}
   */
  toLogicalPoint(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width > 0 ? rect.width : this.logicalWidth;
    const height = rect.height > 0 ? rect.height : this.logicalHeight;

    const x = ((clientX - rect.left) / width) * this.logicalWidth;
    const y = ((clientY - rect.top) / height) * this.logicalHeight;

    return {
      x: Math.max(0, Math.min(this.logicalWidth, Number.isFinite(x) ? x : 0)),
      y: Math.max(0, Math.min(this.logicalHeight, Number.isFinite(y) ? y : 0)),
    };
  }

  /**
   * Finds the topmost dial containing logical point `(x, y)`.
   * @param {number} x
   * @param {number} y
   * @returns {{ id: string, x: number, y: number, radius: number } | null}
   */
  hitTestDial(x, y) {
    const dials = this.getDials();
    for (let i = dials.length - 1; i >= 0; i -= 1) {
      const dial = dials[i];
      const dx = x - dial.x;
      const dy = y - dial.y;
      if (dx * dx + dy * dy <= dial.radius * dial.radius) {
        return dial;
      }
    }
    return null;
  }

  /**
   * Sets the currently selected dial ID for keyboard and fallback wheel control.
   * @param {string | null} dialId
   */
  setSelectedDial(dialId) {
    this.selectedDialId = dialId;
  }

  /**
   * Advances held-key repeat timers at the fixed timestep rate.
   * @param {number} dt
   */
  update(dt) {
    if (this._heldDirection === 0 || !this.selectedDialId) {
      return;
    }

    this._repeatTimer -= dt;
    while (this._repeatTimer <= 0) {
      this.callbacks.onDialStep(this.selectedDialId, this._heldDirection, 'keyboard');
      this._repeatTimer += KEY_REPEAT_INTERVAL;
    }
  }

  /**
   * Detaches all DOM event listeners.
   */
  destroy() {
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mouseup', this._onMouseUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }

  /**
   * @param {MouseEvent} event
   */
  _handleMouseDown(event) {
    if (event.button !== 0) {
      return;
    }

    this.canvas.focus();
    const point = this.toLogicalPoint(event.clientX, event.clientY);
    this.pointer.x = point.x;
    this.pointer.y = point.y;
    this.pointer.isDown = true;

    const hit = this.hitTestDial(point.x, point.y);
    if (hit) {
      this.hoveredDialId = hit.id;
      this.selectedDialId = hit.id;
      this.callbacks.onDialSelect(hit.id);

      const angle = Math.atan2(point.y - hit.y, point.x - hit.x);
      this._dragState = {
        active: true,
        dialId: hit.id,
        lastAngle: angle,
        accumulatedRadians: 0,
        didRotate: false,
      };
      return;
    }

    this.callbacks.onStageClick(point);
  }

  /**
   * @param {MouseEvent} event
   */
  _handleMouseMove(event) {
    const point = this.toLogicalPoint(event.clientX, event.clientY);
    this.pointer.x = point.x;
    this.pointer.y = point.y;

    if (this._dragState.active && this._dragState.dialId) {
      const dial = this.getDials().find((item) => item.id === this._dragState.dialId);
      if (!dial) {
        this._resetDrag();
        return;
      }

      const dx = point.x - dial.x;
      const dy = point.y - dial.y;
      // Avoid atan2 jitter if pointer passes directly over the exact center pivot.
      if (dx * dx + dy * dy < 16) {
        return;
      }

      const currentAngle = Math.atan2(dy, dx);
      const deltaAngle = wrapAngleDelta(currentAngle - this._dragState.lastAngle);
      this._dragState.lastAngle = currentAngle;
      this._dragState.accumulatedRadians += deltaAngle;

      const stepThreshold = this.radiansPerStep;
      const epsilon = 1e-9;
      let steps = 0;
      while (this._dragState.accumulatedRadians >= stepThreshold - epsilon) {
        this._dragState.accumulatedRadians -= stepThreshold;
        steps += 1;
      }
      while (this._dragState.accumulatedRadians <= -stepThreshold + epsilon) {
        this._dragState.accumulatedRadians += stepThreshold;
        steps -= 1;
      }

      if (steps !== 0) {
        this._dragState.didRotate = true;
        this.callbacks.onDialStep(dial.id, steps, 'drag');
      }
      return;
    }

    const hit = this.hitTestDial(point.x, point.y);
    this.hoveredDialId = hit ? hit.id : null;
  }

  /**
   * @param {MouseEvent} event
   */
  _handleMouseUp(event) {
    if (event.button !== 0) {
      return;
    }
    this.pointer.isDown = false;
    this._resetDrag();
  }

  /**
   * @param {WheelEvent} event
   */
  _handleWheel(event) {
    event.preventDefault();
    const point = this.toLogicalPoint(event.clientX, event.clientY);
    this.pointer.x = point.x;
    this.pointer.y = point.y;

    const hit = this.hitTestDial(point.x, point.y);
    const targetDialId = hit ? hit.id : this.selectedDialId;
    if (!targetDialId) {
      return;
    }

    if (hit && this.selectedDialId !== hit.id) {
      this.selectedDialId = hit.id;
      this.callbacks.onDialSelect(hit.id);
    }

    const rawDelta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    if (rawDelta === 0) {
      return;
    }

    // Scroll up (negative deltaY) increments clockwise (+1); scroll down decrements (-1).
    const stepDirection = rawDelta < 0 ? 1 : -1;
    this.callbacks.onDialStep(targetDialId, stepDirection, 'wheel');
  }

  /**
   * @param {KeyboardEvent} event
   */
  _handleKeyDown(event) {
    const { code } = event;

    if (code === 'Space') {
      event.preventDefault();
      if (!event.repeat) {
        this.callbacks.onReleaseMarble();
      }
      return;
    }

    if (code === 'KeyR') {
      event.preventDefault();
      if (!event.repeat) {
        this.callbacks.onRestart();
      }
      return;
    }

    if (code === 'Enter') {
      event.preventDefault();
      if (!event.repeat) {
        this.callbacks.onConfirm();
      }
      return;
    }

    if (code === 'Escape') {
      event.preventDefault();
      if (!event.repeat) {
        this.callbacks.onEscape();
      }
      return;
    }

    if (code === 'Tab' || code === 'ArrowUp' || code === 'KeyW') {
      event.preventDefault();
      if (!event.repeat) {
        this.callbacks.onCycleDial(code === 'Tab' && !event.shiftKey ? 1 : -1);
      }
      return;
    }

    if (code === 'ArrowDown' || code === 'KeyS') {
      event.preventDefault();
      if (!event.repeat) {
        this.callbacks.onCycleDial(1);
      }
      return;
    }

    if (code >= 'Digit1' && code <= 'Digit5') {
      event.preventDefault();
      if (!event.repeat) {
        this.callbacks.onSelectDialIndex(Number(code.slice(5)) - 1);
      }
      return;
    }

    if (code === 'KeyA' || code === 'ArrowLeft') {
      event.preventDefault();
      if (event.shiftKey) {
        if (!event.repeat && this.selectedDialId) {
          this.callbacks.onDialStep(this.selectedDialId, -1, 'keyboard');
        }
        return;
      }
      this._pressedCodes.add(code);
      this._updateHeldDirection(-1, !event.repeat);
      return;
    }

    if (code === 'KeyD' || code === 'ArrowRight') {
      event.preventDefault();
      if (event.shiftKey) {
        if (!event.repeat && this.selectedDialId) {
          this.callbacks.onDialStep(this.selectedDialId, 1, 'keyboard');
        }
        return;
      }
      this._pressedCodes.add(code);
      this._updateHeldDirection(1, !event.repeat);
    }
  }

  /**
   * @param {KeyboardEvent} event
   */
  _handleKeyUp(event) {
    const { code } = event;
    if (
      code !== 'KeyA' &&
      code !== 'ArrowLeft' &&
      code !== 'KeyD' &&
      code !== 'ArrowRight'
    ) {
      return;
    }

    this._pressedCodes.delete(code);
    const leftHeld = this._pressedCodes.has('KeyA') || this._pressedCodes.has('ArrowLeft');
    const rightHeld = this._pressedCodes.has('KeyD') || this._pressedCodes.has('ArrowRight');

    if (leftHeld && !rightHeld) {
      this._heldDirection = -1;
      this._repeatTimer = KEY_REPEAT_INITIAL_DELAY;
    } else if (rightHeld && !leftHeld) {
      this._heldDirection = 1;
      this._repeatTimer = KEY_REPEAT_INITIAL_DELAY;
    } else {
      this._heldDirection = 0;
      this._repeatTimer = 0;
    }
  }

  _handleBlur() {
    this.pointer.isDown = false;
    this._pressedCodes.clear();
    this._heldDirection = 0;
    this._repeatTimer = 0;
    this._resetDrag();
  }

  /**
   * @param {-1 | 1} direction
   * @param {boolean} isInitialPress
   */
  _updateHeldDirection(direction, isInitialPress) {
    if (isInitialPress && this.selectedDialId) {
      this.callbacks.onDialStep(this.selectedDialId, direction, 'keyboard');
      this._heldDirection = direction;
      this._repeatTimer = KEY_REPEAT_INITIAL_DELAY;
    } else if (this._heldDirection !== direction) {
      this._heldDirection = direction;
      this._repeatTimer = KEY_REPEAT_INITIAL_DELAY;
    }
  }

  _resetDrag() {
    this._dragState.active = false;
    this._dragState.dialId = null;
    this._dragState.accumulatedRadians = 0;
    this._dragState.didRotate = false;
  }
}
