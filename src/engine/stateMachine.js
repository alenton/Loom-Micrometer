/**
 * Formal game state machine for G0940: Loom Micrometer.
 */

export const GAME_STATES = Object.freeze({
  TITLE: 'TITLE',
  CALIBRATING: 'CALIBRATING',
  SIMULATING_MARBLE: 'SIMULATING_MARBLE',
  LEVEL_WIN: 'LEVEL_WIN',
  LEVEL_FAIL: 'LEVEL_FAIL',
  VICTORY: 'VICTORY',
});

export const VALID_TRANSITIONS = Object.freeze({
  [GAME_STATES.TITLE]: new Set([GAME_STATES.CALIBRATING]),
  [GAME_STATES.CALIBRATING]: new Set([
    GAME_STATES.SIMULATING_MARBLE,
    GAME_STATES.LEVEL_WIN,
    GAME_STATES.LEVEL_FAIL,
    GAME_STATES.TITLE,
  ]),
  [GAME_STATES.SIMULATING_MARBLE]: new Set([
    GAME_STATES.CALIBRATING,
    GAME_STATES.LEVEL_WIN,
    GAME_STATES.LEVEL_FAIL,
    GAME_STATES.TITLE,
  ]),
  [GAME_STATES.LEVEL_WIN]: new Set([
    GAME_STATES.CALIBRATING,
    GAME_STATES.VICTORY,
    GAME_STATES.TITLE,
  ]),
  [GAME_STATES.LEVEL_FAIL]: new Set([
    GAME_STATES.CALIBRATING,
    GAME_STATES.TITLE,
  ]),
  [GAME_STATES.VICTORY]: new Set([
    GAME_STATES.CALIBRATING,
    GAME_STATES.TITLE,
  ]),
});

/**
 * Deterministic finite state machine managing high-level game phases.
 */
export class StateMachine {
  /**
   * @param {string} [initialState=GAME_STATES.TITLE]
   */
  constructor(initialState = GAME_STATES.TITLE) {
    if (!Object.values(GAME_STATES).includes(initialState)) {
      throw new Error(`Invalid initial state: ${initialState}`);
    }

    this._currentState = initialState;
    this._previousState = null;
    this._stateElapsed = 0;
    this._payload = null;
    this._listeners = new Set();
  }

  /** @returns {string} */
  get currentState() {
    return this._currentState;
  }

  /** @returns {string | null} */
  get previousState() {
    return this._previousState;
  }

  /** @returns {number} */
  get stateElapsed() {
    return this._stateElapsed;
  }

  /** @returns {unknown} */
  get payload() {
    return this._payload;
  }

  /**
   * Checks whether the current state matches the given state.
   * @param {string} state
   * @returns {boolean}
   */
  is(state) {
    return this._currentState === state;
  }

  /**
   * Checks whether the current state is one of the provided states.
   * @param {...string} states
   * @returns {boolean}
   */
  isAny(...states) {
    return states.includes(this._currentState);
  }

  /**
   * Checks if transitioning to `nextState` is permitted.
   * @param {string} nextState
   * @returns {boolean}
   */
  canTransition(nextState) {
    const allowed = VALID_TRANSITIONS[this._currentState];
    return Boolean(allowed && allowed.has(nextState));
  }

  /**
   * Transitions to `nextState` if valid (or when `force` is true).
   * @param {string} nextState
   * @param {unknown} [payload=null]
   * @param {{ force?: boolean }} [options]
   * @returns {boolean} Whether a transition occurred.
   */
  transition(nextState, payload = null, options = {}) {
    if (!Object.values(GAME_STATES).includes(nextState)) {
      throw new Error(`Unknown game state: ${nextState}`);
    }

    if (nextState === this._currentState && !options.force) {
      return false;
    }

    if (!options.force && !this.canTransition(nextState)) {
      throw new Error(
        `Invalid state transition: ${this._currentState} -> ${nextState}`
      );
    }

    const fromState = this._currentState;
    this._previousState = fromState;
    this._currentState = nextState;
    this._stateElapsed = 0;
    this._payload = payload;

    const event = {
      from: fromState,
      to: nextState,
      payload,
    };

    for (const listener of this._listeners) {
      listener(event);
    }

    return true;
  }

  /**
   * Advances time spent in the active state.
   * @param {number} dt
   */
  update(dt) {
    if (dt > 0) {
      this._stateElapsed += dt;
    }
  }

  /**
   * Subscribes to state transition events.
   * @param {(event: { from: string, to: string, payload: unknown }) => void} listener
   * @returns {() => void} Unsubscribe callback.
   */
  subscribe(listener) {
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }
}
