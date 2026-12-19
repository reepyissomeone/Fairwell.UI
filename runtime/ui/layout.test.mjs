import assert from "node:assert/strict";
import { UDim, Vector2 } from "./geometry.mjs";
import { resolveUIPadding, computeUIListLayout } from "./layout.mjs";

const padding = resolveUIPadding(new Vector2(300, 200), {
  PaddingLeft: new UDim(0, 10),
  PaddingRight: new UDim(0.1, 0),
  PaddingTop: new UDim(0, 5),
  PaddingBottom: new UDim(0, 15)
});
assert.deepEqual(padding.contentOrigin, new Vector2(10, 5));
assert.deepEqual(padding.contentSize, new Vector2(260, 180));

const children = [
  { name: "Second", layoutOrder: 2, size: new Vector2(40, 20) },
  { name: "First", layoutOrder: 1, size: new Vector2(60, 30) }
];
const vertical = computeUIListLayout(children, new Vector2(200, 120), {
  FillDirection: "Vertical",
  SortOrder: "LayoutOrder",
  HorizontalAlignment: "Center",
  Padding: new UDim(0, 10),
  uiPadding: { PaddingLeft: new UDim(0, 5), PaddingTop: new UDim(0, 7) }
});
assert.equal(vertical.placements[0].child.name, "First");
assert.deepEqual(vertical.placements[0].position, new Vector2(72.5, 7));
assert.deepEqual(vertical.placements[1].position, new Vector2(82.5, 47));
assert.deepEqual(vertical.absoluteContentSize, new Vector2(60, 60));
assert.equal(vertical.overflow, false);

const horizontal = computeUIListLayout(children, new Vector2(100, 80), {
  FillDirection: "Horizontal",
  SortOrder: "Name",
  VerticalAlignment: "Center",
  Padding: new UDim(0, 5)
});
assert.equal(horizontal.placements[0].child.name, "First");
assert.deepEqual(horizontal.placements[0].position, new Vector2(0, 25));
assert.deepEqual(horizontal.placements[1].position, new Vector2(65, 30));
assert.equal(horizontal.overflow, true);

assert.throws(() => computeUIListLayout(children, new Vector2(10, 10), { FillDirection: "Diagonal" }), /FillDirection/);
assert.throws(() => computeUIListLayout([{ name: "bad", size: { x: -1, y: 2 } }], new Vector2(10, 10)), /negative/);
assert.throws(() => resolveUIPadding(new Vector2(10, 10), { PaddingLeft: "10px" }), /UDim/);

console.log("Fairwell UI layout component tests passed.");
