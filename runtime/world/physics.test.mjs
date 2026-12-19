import assert from "node:assert/strict";
import { createWorldPhysics, worldPhysicsDefaults } from "./physics.mjs";

const part = (name, position, size, anchored = false) => ({
  name, position, size, color: [0.2, 0.5, 0.9], alpha: 1, orientation: [0, 0, 0],
  anchored, canCollide: true
});

const falling = createWorldPhysics([part("Faller", [0, 8, 0], [2, 2, 2])]);
falling.step(0.1);
assert.ok(falling.getParts()[0].position[1] < 8, "gravity lowers an unanchored Part");
assert.ok(falling.getParts()[0].velocity[1] < 0, "gravity accelerates downward");

const landing = createWorldPhysics([
  part("Floor", [0, -0.5, 0], [20, 1, 20], true),
  part("Crate", [0, 4, 0], [2, 2, 2])
]);
for (let i = 0; i < 120; i++) landing.step(1 / 60);
const crate = landing.getParts()[1];
assert.equal(crate.position[1], 1, "crate rests on top of anchored floor");
assert.equal(crate.velocity[1], 0);
assert.equal(crate.grounded, true);

const noCollision = createWorldPhysics([{
  ...part("Ghost", [0, 3, 0], [1, 1, 1]), canCollide: false
}]);
noCollision.step(0.1);
assert.equal(noCollision.getParts()[0].position[1], 3, "CanCollide=false disables gravity response in this first preview model");

const anchored = createWorldPhysics([part("Anchor", [0, 10, 0], [1, 1, 1], true)]);
anchored.step(0.1);
assert.equal(anchored.getParts()[0].position[1], 10, "anchored parts do not move");

assert.equal(worldPhysicsDefaults.gravity, -196.2);
assert.throws(() => falling.step(-1), /finite non-negative/);
console.log("Fairwell world physics tests passed.");
