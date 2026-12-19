import assert from "node:assert/strict";
import { collectWorldParts } from "./world-preview.mjs";

const parts = collectWorldParts({
  roots: [{
    className: "Model",
    properties: { Name: "House" },
    children: [{
      className: "Part",
      properties: {
        Name: "Wall",
        Position: { __type: "Vector3", X: 1, Y: 2, Z: 3 },
        Size: { __type: "Vector3", X: 4, Y: 5, Z: 6 },
        Color: { __type: "Color3", R: 0.1, G: 0.2, B: 0.3 },
        Transparency: 0.2,
        Anchored: true,
        CanCollide: false
      },
      children: []
    }]
  }]
});
assert.equal(parts.length, 1);
assert.deepEqual(parts[0].position, [1, 2, 3]);
assert.deepEqual(parts[0].size, [4, 5, 6]);
assert.deepEqual(parts[0].color, [0.1, 0.2, 0.3]);
assert.equal(parts[0].alpha, 0.8);
assert.equal(parts[0].anchored, true);
assert.equal(parts[0].canCollide, false);

const defaults = collectWorldParts({ roots: [{ className: "Part", properties: {}, children: [] }] });
assert.deepEqual(defaults[0].size, [4, 1, 2]);
assert.deepEqual(defaults[0].position, [0, 0, 0]);

assert.throws(() => collectWorldParts({ roots: [{ className: "Part", properties: { Size: { X: -1, Y: 1, Z: 1 } } }] }), /size/i);
assert.throws(() => collectWorldParts({ roots: [{ className: "Part", properties: { Position: { X: NaN, Y: 0, Z: 0 } } }] }), /position/i);
assert.equal(collectWorldParts({ roots: [{ className: "Part", properties: {}, children: [] }] }, { maxParts: 0 }).length, 0);

console.log("Fairwell 3D world preview data tests passed.");
