/**
 * Progression & LocalStorage Save System for G0940: Loom Micrometer.
 * Tracks unlocked levels (1-7), star ratings based on unused/refunded moves,
 * and best remaining move scores.
 */

export const SAVE_STORAGE_KEY = 'g0940_loom_micrometer_save_v1';

/**
 * Calculates a 1-3 star rating based on unused and refunded moves.
 * @param {number} movesRemaining
 * @param {number} refundsEarned
 * @returns {1 | 2 | 3}
 */
export function calculateStarRating(movesRemaining, refundsEarned) {
  if (movesRemaining >= 3 || (movesRemaining >= 2 && refundsEarned >= 2)) {
    return 3;
  }
  if (movesRemaining >= 1) {
    return 2;
  }
  return 1;
}

/**
 * Manages level unlock progression, star ratings, and best-score persistence.
 */
export class SaveSystem {
  /**
   * @param {number} [totalLevels=7]
   * @param {Storage | null} [storage]
   */
  constructor(totalLevels = 7, storage = null) {
    this.totalLevels = totalLevels;
    this._storage = storage ?? this._resolveStorage();
    this.data = this._load();
  }

  /**
   * @param {number} levelId
   * @returns {boolean}
   */
  isLevelUnlocked(levelId) {
    return levelId >= 1 && levelId <= this.data.unlockedLevel;
  }

  /**
   * @param {number} levelId
   * @returns {number}
   */
  getStars(levelId) {
    return this.data.starsByLevel[levelId] ?? 0;
  }

  /**
   * @param {number} levelId
   * @returns {number | null}
   */
  getBestMoves(levelId) {
    const val = this.data.bestMovesByLevel[levelId];
    return typeof val === 'number' ? val : null;
  }

  /**
   * Records a level completion, updates stars/best score, unlocks next level, and saves.
   * @param {number} levelId
   * @param {number} movesRemaining
   * @param {number} refundsEarned
   * @returns {{ stars: 1 | 2 | 3, isNewBest: boolean }}
   */
  recordLevelWin(levelId, movesRemaining, refundsEarned) {
    const stars = calculateStarRating(movesRemaining, refundsEarned);
    const prevStars = this.getStars(levelId);
    if (stars > prevStars) {
      this.data.starsByLevel[levelId] = stars;
    }

    const prevBest = this.getBestMoves(levelId);
    const isNewBest = prevBest === null || movesRemaining > prevBest;
    if (isNewBest) {
      this.data.bestMovesByLevel[levelId] = movesRemaining;
    }

    if (levelId >= this.data.unlockedLevel && levelId < this.totalLevels) {
      this.data.unlockedLevel = levelId + 1;
    }

    this._save();
    return { stars, isNewBest };
  }

  /**
   * Resets all saved progression.
   */
  reset() {
    this.data = {
      unlockedLevel: 1,
      starsByLevel: {},
      bestMovesByLevel: {},
    };
    this._save();
  }

  /**
   * @returns {Storage | null}
   */
  _resolveStorage() {
    try {
      return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
    } catch {
      return null;
    }
  }

  _load() {
    const fallback = {
      unlockedLevel: 1,
      starsByLevel: {},
      bestMovesByLevel: {},
    };
    if (!this._storage) return fallback;

    try {
      const raw = this._storage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Math.min(this.totalLevels, Number(parsed.unlockedLevel) || 1)),
        starsByLevel: parsed.starsByLevel && typeof parsed.starsByLevel === 'object' ? parsed.starsByLevel : {},
        bestMovesByLevel:
          parsed.bestMovesByLevel && typeof parsed.bestMovesByLevel === 'object' ? parsed.bestMovesByLevel : {},
      };
    } catch {
      return fallback;
    }
  }

  _save() {
    if (!this._storage) return;
    try {
      this._storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota or private-mode errors gracefully
    }
  }
}
