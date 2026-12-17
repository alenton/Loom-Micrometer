/**
 * 2D Marble Physics & Narrow Oriented Bridge Collision for G0940: Loom Micrometer.
 * Handles gravity, rolling friction, oriented segment surface normals,
 * gap falling detection, and smooth momentum transfer across connected bridges.
 */

export const DEFAULT_GRAVITY = 980; // px/s^2
export const DEFAULT_ROLLING_FRICTION = 0.28; // tangential damping while grounded
export const DEFAULT_AIR_DRAG = 0.04;
export const DEFAULT_RESTITUTION = 0.18;
export const DEFAULT_BOUNCE_THRESHOLD = 115; // px/s below which contacts settle smoothly
export const DEFAULT_PHYSICS_SUBSTEPS = 4;
export const DEFAULT_FALL_LIMIT_Y = 760;

/**
 * Creates a physics marble state object.
 * @param {{
 *   x: number,
 *   y: number,
 *   vx?: number,
 *   vy?: number,
 *   radius?: number,
 *   angle?: number,
 *   angularVelocity?: number,
 * }} options
 */
export function createMarble(options) {
  return {
    x: options.x,
    y: options.y,
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
    radius: options.radius ?? 12,
    angle: options.angle ?? 0,
    angularVelocity: options.angularVelocity ?? 0,
    grounded: false,
    activeBridgeId: null,
    lastBridgeId: null,
    airTime: 0,
    fallen: false,
    severed: false,
  };
}

/**
 * Resolves world endpoints and orthonormal basis vectors for an oriented bridge.
 * Supports either `{ x1, y1, x2, y2 }` or `{ cx, cy, length, angleRad }`.
 * @param {{
 *   id?: string,
 *   x1?: number,
 *   y1?: number,
 *   x2?: number,
 *   y2?: number,
 *   cx?: number,
 *   cy?: number,
 *   length?: number,
 *   angleRad?: number,
 *   thickness?: number,
 *   severed?: boolean,
 * }} bridge
 */
export function getBridgeGeometry(bridge) {
  let ax;
  let ay;
  let bx;
  let by;

  if (
    typeof bridge.x1 === 'number' &&
    typeof bridge.y1 === 'number' &&
    typeof bridge.x2 === 'number' &&
    typeof bridge.y2 === 'number'
  ) {
    ax = bridge.x1;
    ay = bridge.y1;
    bx = bridge.x2;
    by = bridge.y2;
  } else {
    const cx = bridge.cx ?? 0;
    const cy = bridge.cy ?? 0;
    const halfLen = (bridge.length ?? 160) * 0.5;
    const angle = bridge.angleRad ?? 0;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ax = cx - cos * halfLen;
    ay = cy - sin * halfLen;
    bx = cx + cos * halfLen;
    by = cy + sin * halfLen;
  }

  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy) || 1;
  const tx = dx / length;
  const ty = dy / length;
  // Upward-facing surface normal in canvas coordinates (y-down) when left-to-right.
  const nx = ty;
  const ny = -tx;
  const thickness = bridge.thickness ?? 10;

  return {
    id: bridge.id ?? null,
    ax,
    ay,
    bx,
    by,
    tx,
    ty,
    nx,
    ny,
    length,
    thickness,
    halfThickness: thickness * 0.5,
  };
}

/**
 * Computes the closest point on segment AB to point P.
 * @param {number} px
 * @param {number} py
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 */
export function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq <= 1e-8) {
    return { x: ax, y: ay, t: 0 };
  }

  const apx = px - ax;
  const apy = py - ay;
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / abLenSq));
  return {
    x: ax + abx * t,
    y: ay + aby * t,
    t,
  };
}

/**
 * Resolves a single circle-vs-oriented-bridge-segment collision.
 * Returns contact details if intersecting, or null otherwise.
 * @param {ReturnType<typeof createMarble>} marble
 * @param {ReturnType<typeof getBridgeGeometry>} geom
 */
function detectBridgeContact(marble, geom) {
  const closest = closestPointOnSegment(
    marble.x,
    marble.y,
    geom.ax,
    geom.ay,
    geom.bx,
    geom.by
  );

  let dx = marble.x - closest.x;
  let dy = marble.y - closest.y;
  let dist = Math.hypot(dx, dy);
  const minDist = marble.radius + geom.halfThickness;

  if (dist >= minDist) {
    return null;
  }

  let nx;
  let ny;
  if (dist > 1e-6) {
    nx = dx / dist;
    ny = dy / dist;
  } else {
    // Fallback to bridge surface normal if marble center coincides with segment centerline.
    nx = geom.nx;
    ny = geom.ny;
    dist = 0;
  }

  // Smooth connected-bridge joint transfer:
  // If touching an interior endpoint (t === 0 or t === 1) from above the deck,
  // blend slightly toward the deck normal only when approaching nearly parallel
  // to avoid catching a hard lip between connected segments.
  const isEndpoint = closest.t <= 1e-4 || closest.t >= 1 - 1e-4;
  const penetration = minDist - dist;

  return {
    bridgeId: geom.id,
    nx,
    ny,
    tx: -ny,
    ty: nx,
    penetration,
    t: closest.t,
    isEndpoint,
    deckNormalX: geom.nx,
    deckNormalY: geom.ny,
  };
}

/**
 * Checks whether the marble has left all bridge surfaces and is falling over a gap.
 * @param {ReturnType<typeof createMarble>} marble
 * @param {Array<object>} bridges
 * @returns {boolean}
 */
export function isMarbleOverGap(marble, bridges) {
  if (marble.grounded) {
    return false;
  }
  for (const bridge of bridges) {
    if (bridge.severed) continue;
    const geom = getBridgeGeometry(bridge);
    const closest = closestPointOnSegment(
      marble.x,
      marble.y,
      geom.ax,
      geom.ay,
      geom.bx,
      geom.by
    );
    const withinHorizontalSpan = closest.t > 0 && closest.t < 1;
    const aboveDeck = marble.y <= closest.y + geom.halfThickness + marble.radius + 6;
    if (withinHorizontalSpan && aboveDeck) {
      return false;
    }
  }
  return true;
}

/**
 * Advances marble physics by `dt` seconds against the provided oriented bridges.
 * @param {ReturnType<typeof createMarble>} marble
 * @param {Array<object>} bridges
 * @param {number} dt
 * @param {{
 *   gravity?: number,
 *   rollingFriction?: number,
 *   airDrag?: number,
 *   restitution?: number,
 *   bounceThreshold?: number,
 *   substeps?: number,
 *   fallLimitY?: number,
 *   worldBounds?: { minX?: number, maxX?: number },
 * }} [config]
 * @returns {{
 *   grounded: boolean,
 *   fallen: boolean,
 *   overGap: boolean,
 *   contacts: Array<{ bridgeId: string | null, speed: number }>,
 * }}
 */
export function stepMarblePhysics(marble, bridges, dt, config = {}) {
  if (marble.fallen || marble.severed || !Number.isFinite(dt) || dt <= 0) {
    return {
      grounded: marble.grounded,
      fallen: marble.fallen,
      overGap: false,
      contacts: [],
    };
  }

  const gravity = config.gravity ?? DEFAULT_GRAVITY;
  const rollingFriction = config.rollingFriction ?? DEFAULT_ROLLING_FRICTION;
  const airDrag = config.airDrag ?? DEFAULT_AIR_DRAG;
  const restitution = config.restitution ?? DEFAULT_RESTITUTION;
  const bounceThreshold = config.bounceThreshold ?? DEFAULT_BOUNCE_THRESHOLD;
  const substeps = config.substeps ?? DEFAULT_PHYSICS_SUBSTEPS;
  const fallLimitY = config.fallLimitY ?? DEFAULT_FALL_LIMIT_Y;
  const minX = config.worldBounds?.minX ?? 24;
  const maxX = config.worldBounds?.maxX ?? 1256;

  const subDt = dt / substeps;
  const activeGeoms = [];
  for (const bridge of bridges) {
    if (!bridge.severed) {
      activeGeoms.push(getBridgeGeometry(bridge));
    }
  }

  let groundedThisStep = false;
  let activeBridgeId = null;
  const recordedContacts = [];

  for (let step = 0; step < substeps; step += 1) {
    // 1. Apply gravity and subtle air damping
    marble.vy += gravity * subDt;
    if (!marble.grounded && airDrag > 0) {
      const dragFactor = Math.max(0, 1 - airDrag * subDt);
      marble.vx *= dragFactor;
      marble.vy *= dragFactor;
    }

    // 2. Integrate position
    marble.x += marble.vx * subDt;
    marble.y += marble.vy * subDt;

    // Keep marble inside horizontal loom frame walls gently
    if (marble.x - marble.radius < minX) {
      marble.x = minX + marble.radius;
      if (marble.vx < 0) marble.vx = -marble.vx * 0.4;
    } else if (marble.x + marble.radius > maxX) {
      marble.x = maxX - marble.radius;
      if (marble.vx > 0) marble.vx = -marble.vx * 0.4;
    }

    // 3. Detect contacts across all active bridge segments
    const contacts = [];
    for (const geom of activeGeoms) {
      const contact = detectBridgeContact(marble, geom);
      if (contact) {
        contacts.push(contact);
      }
    }

    if (contacts.length > 0) {
      // Sort deepest penetration first
      contacts.sort((a, b) => b.penetration - a.penetration);

      // Resolve position & velocity across contacts
      for (const contact of contacts) {
        // Recompute live penetration after prior contact resolution in same substep
        const geom = activeGeoms.find((g) => g.id === contact.bridgeId) || null;
        const fresh = geom ? detectBridgeContact(marble, geom) : contact;
        if (!fresh) continue;

        let nx = fresh.nx;
        let ny = fresh.ny;

        // If hitting an internal joint corner while moving primarily tangentially across
        // connected bridges, bias toward the deck normal to prevent edge-snagging.
        if (fresh.isEndpoint && contacts.length > 1 && fresh.deckNormalY < -0.2) {
          const blendX = nx * 0.35 + fresh.deckNormalX * 0.65;
          const blendY = ny * 0.35 + fresh.deckNormalY * 0.65;
          const len = Math.hypot(blendX, blendY) || 1;
          nx = blendX / len;
          ny = blendY / len;
        }

        marble.x += nx * fresh.penetration;
        marble.y += ny * fresh.penetration;

        const vn = marble.vx * nx + marble.vy * ny;
        if (vn < 0) {
          const impactSpeed = -vn;
          const bounce = impactSpeed > bounceThreshold ? restitution : 0;
          const impulse = -(1 + bounce) * vn;
          marble.vx += nx * impulse;
          marble.vy += ny * impulse;

          if (impactSpeed > bounceThreshold) {
            recordedContacts.push({
              bridgeId: fresh.bridgeId,
              speed: impactSpeed,
            });
          }
        }

        // Upward-supporting surface counts as grounded rolling deck
        if (ny < -0.25) {
          const sourceBridge = bridges.find((b) => b.id === fresh.bridgeId);
          if (sourceBridge?.isReboundPad && typeof sourceBridge.reboundVy === 'number') {
            marble.vy = sourceBridge.reboundVy;
            if (typeof sourceBridge.reboundVx === 'number') {
              marble.vx = sourceBridge.reboundVx;
            }
            groundedThisStep = false;
            continue;
          }

          groundedThisStep = true;
          activeBridgeId = fresh.bridgeId;

          const tx = -ny;
          const ty = nx;
          let vt = marble.vx * tx + marble.vy * ty;
          const frictionFactor = Math.max(0, 1 - rollingFriction * subDt);
          const nextVt = vt * frictionFactor;
          const deltaVt = nextVt - vt;

          marble.vx += tx * deltaVt;
          marble.vy += ty * deltaVt;
          marble.angularVelocity = nextVt / marble.radius;
        }
      }
    }

    // 4. Integrate visual spin angle
    marble.angle += marble.angularVelocity * subDt;
  }

  marble.grounded = groundedThisStep;
  if (groundedThisStep) {
    marble.activeBridgeId = activeBridgeId;
    marble.lastBridgeId = activeBridgeId;
    marble.airTime = 0;
  } else {
    marble.activeBridgeId = null;
    marble.airTime += dt;
  }

  if (marble.y - marble.radius > fallLimitY) {
    marble.fallen = true;
  }

  return {
    grounded: marble.grounded,
    fallen: marble.fallen,
    overGap: isMarbleOverGap(marble, bridges),
    contacts: recordedContacts,
  };
}
