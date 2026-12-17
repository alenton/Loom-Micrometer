/**
 * Strict Move Budget & Exact-Match Refund System for G0940: Loom Micrometer.
 * Deducts 1 move per discrete dial notch, detects exact vernier alignment
 * (|current - target| <= epsilon), and grants a one-time +1 step refund per lock.
 */

export const DEFAULT_VERNIER_EPSILON = 0.05;

/**
 * Tracks remaining dial steps and prevents double-farming exact-match refunds.
 */
export class MoveBudgetManager {
  /**
   * @param {number} [initialMoves=12]
   * @param {number} [epsilon=DEFAULT_VERNIER_EPSILON]
   */
  constructor(initialMoves = 12, epsilon = DEFAULT_VERNIER_EPSILON) {
    this.initialMoves = Math.max(0, Math.floor(initialMoves));
    this.epsilon = epsilon;
    this.movesRemaining = this.initialMoves;
    this.movesSpent = 0;
    this.refundsEarned = 0;
    this.streak = 0;
    this._refundedDialIds = new Set();
  }

  /** @returns {boolean} */
  get isExhausted() {
    return this.movesRemaining <= 0;
  }

  /**
   * Checks whether a dial can be adjusted (at least 1 move remaining).
   * @returns {boolean}
   */
  canSpendMove() {
    return this.movesRemaining > 0;
  }

  /**
   * Checks whether a dial's exact-match refund has already been claimed.
   * @param {string} dialId
   * @returns {boolean}
   */
  hasClaimedRefund(dialId) {
    return this._refundedDialIds.has(dialId);
  }

  /**
   * Records a dial step adjustment and evaluates exact-match vernier alignment.
   * @param {{ id: string, value: number, targetValue?: number | null, locked?: boolean }} dial
   * @param {number} [notches=1]
   * @returns {{
   *   allowed: boolean,
   *   movesRemaining: number,
   *   refunded: boolean,
   *   refundAmount: number,
   *   exhausted: boolean,
   * }}
   */
  recordDialStep(dial, notches = 1) {
    if (this.movesRemaining <= 0) {
      return {
        allowed: false,
        movesRemaining: 0,
        refunded: false,
        refundAmount: 0,
        exhausted: true,
      };
    }

    const cost = Math.max(1, Math.min(this.movesRemaining, Math.abs(Math.round(notches))));
    this.movesRemaining -= cost;
    this.movesSpent += cost;

    let refunded = false;
    let refundAmount = 0;

    if (
      typeof dial.targetValue === 'number' &&
      Math.abs(dial.value - dial.targetValue) <= this.epsilon &&
      !this._refundedDialIds.has(dial.id)
    ) {
      this._refundedDialIds.add(dial.id);
      dial.locked = true;
      refundAmount = 1;
      this.movesRemaining += refundAmount;
      this.refundsEarned += refundAmount;
      this.streak += 1;
      refunded = true;
    }

    return {
      allowed: true,
      movesRemaining: this.movesRemaining,
      refunded,
      refundAmount,
      exhausted: this.movesRemaining <= 0,
    };
  }

  /**
   * Resets the move budget and clears claimed lock refunds for a new attempt.
   * @param {number} [initialMoves=this.initialMoves]
   */
  reset(initialMoves = this.initialMoves) {
    this.initialMoves = Math.max(0, Math.floor(initialMoves));
    this.movesRemaining = this.initialMoves;
    this.movesSpent = 0;
    this.refundsEarned = 0;
    this.streak = 0;
    this._refundedDialIds.clear();
  }
}
