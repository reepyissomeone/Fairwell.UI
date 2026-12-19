const DEFAULT_GRAVITY = -196.2;
const MAX_STEP = 1 / 20;
const MAX_FRAME_DELTA = 0.1;

function finite(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clonePart(part) {
  return {
    ...part,
    position: [...part.position],
    velocity: [0, 0, 0],
    anchored: part.anchored === true,
    canCollide: part.canCollide !== false,
    grounded: false
  };
}

function overlapsXZ(a, b) {
  return Math.abs(a.position[0] - b.position[0]) < (a.size[0] + b.size[0]) / 2 &&
    Math.abs(a.position[2] - b.position[2]) < (a.size[2] + b.size[2]) / 2;
}

/** Deterministic, intentionally small gravity/AABB preview simulation. */
export function createWorldPhysics(parts, options = {}) {
  if (!Array.isArray(parts)) throw new TypeError("Physics requires a Part array.");
  const gravity = finite(options.gravity, DEFAULT_GRAVITY);
  const floorY = finite(options.floorY, 0);
  const bodies = parts.map(clonePart);
  const staticBodies = bodies.filter(body => body.anchored && body.canCollide);
  let elapsed = 0;

  function step(deltaSeconds) {
    if (typeof deltaSeconds !== "number" || !Number.isFinite(deltaSeconds) || deltaSeconds < 0) {
      throw new RangeError("Physics delta must be a finite non-negative number.");
    }
    let remaining = Math.min(deltaSeconds, MAX_FRAME_DELTA);
    while (remaining > 0) {
      const dt = Math.min(remaining, MAX_STEP);
      remaining -= dt;
      elapsed += dt;
      for (const body of bodies) {
        if (body.anchored) continue;
        body.velocity[1] += gravity * dt;
        body.position[1] += body.velocity[1] * dt;
        body.grounded = false;

        const bottom = body.position[1] - body.size[1] / 2;
        if (body.canCollide && bottom < floorY) {
          body.position[1] = floorY + body.size[1] / 2;
          body.velocity[1] = 0;
          body.grounded = true;
        }

        if (!body.canCollide) continue;
        for (const obstacle of staticBodies) {
          if (!overlapsXZ(body, obstacle)) continue;
          const obstacleTop = obstacle.position[1] + obstacle.size[1] / 2;
          const bodyBottom = body.position[1] - body.size[1] / 2;
          const previousBottom = bodyBottom - body.velocity[1] * dt;
          if (body.velocity[1] <= 0 && previousBottom >= obstacleTop - 0.001 && bodyBottom <= obstacleTop) {
            body.position[1] = obstacleTop + body.size[1] / 2;
            body.velocity[1] = 0;
            body.grounded = true;
          }
        }
      }
    }
    return bodies;
  }

  return {
    step,
    getParts: () => bodies,
    get elapsedSeconds() { return elapsed; },
    reset() {
      for (let i = 0; i < bodies.length; i++) {
        bodies[i].position = [...parts[i].position];
        bodies[i].velocity = [0, 0, 0];
        bodies[i].grounded = false;
      }
      elapsed = 0;
    }
  };
}

export const worldPhysicsDefaults = Object.freeze({ gravity: DEFAULT_GRAVITY, floorY: 0 });
