import assert from "node:assert/strict";
import {
  UDim, UDim2, Vector2, resolveUDim, resolveUDim2,
  computeGuiGeometry, containsPoint, intersectRectangles
} from "./geometry.mjs";

assert.equal(resolveUDim(new UDim(0.5, 12), 200), 112);
assert.deepEqual(resolveUDim2(new UDim2(0.5, 10, 1, -8), new Vector2(400, 300)), new Vector2(210, 292));

const mixed = computeGuiGeometry({
  parentPosition: new Vector2(20, 30),
  parentSize: new Vector2(400, 300),
  position: new UDim2(0.5, 10, 0.25, 5),
  size: new UDim2(0.5, -20, 0.5, -10)
});
assert.deepEqual(mixed.absolutePosition, new Vector2(230, 110));
assert.deepEqual(mixed.absoluteSize, new Vector2(180, 140));

const anchored = computeGuiGeometry({
  parentPosition: new Vector2(100, 50),
  parentSize: new Vector2(300, 200),
  position: new UDim2(0.5, 0, 0.5, 0),
  size: new UDim2(0, 100, 0, 40),
  anchorPoint: new Vector2(0.5, 0.5)
});
assert.deepEqual(anchored.absolutePosition, new Vector2(250, 130));
assert.deepEqual(anchored.absoluteSize, new Vector2(100, 40));

const minimum = computeGuiGeometry({
  parentSize: new Vector2(100, 80),
  size: new UDim2(0, -20, 0, -10),
  minSize: new Vector2(12, 8)
});
assert.deepEqual(minimum.absoluteSize, new Vector2(12, 8));

const rect = {
  absolutePosition: new Vector2(10, 20),
  absoluteSize: new Vector2(100, 50)
};
assert.equal(containsPoint(rect, new Vector2(10, 20)), true);
assert.equal(containsPoint(rect, new Vector2(109.99, 69.99)), true);
assert.equal(containsPoint(rect, new Vector2(110, 70)), false);

const clipped = intersectRectangles(rect, {
  absolutePosition: new Vector2(60, 0),
  absoluteSize: new Vector2(100, 40)
});
assert.deepEqual(clipped.absolutePosition, new Vector2(60, 20));
assert.deepEqual(clipped.absoluteSize, new Vector2(50, 20));
assert.equal(clipped.isEmpty, false);

const empty = intersectRectangles(rect, {
  absolutePosition: new Vector2(200, 200),
  absoluteSize: new Vector2(20, 20)
});
assert.equal(empty.isEmpty, true);
assert.deepEqual(empty.absoluteSize, new Vector2(0, 0));

assert.throws(() => new UDim(Number.NaN, 0), /finite number/);
assert.throws(() => computeGuiGeometry({
  parentSize: new Vector2(10, 10),
  anchorPoint: new Vector2(1.1, 0)
}), /between 0 and 1/);

console.log("Fairwell UI geometry tests passed.");
