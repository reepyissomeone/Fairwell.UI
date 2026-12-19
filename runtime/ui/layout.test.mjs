import assert from "node:assert/strict";
import { UDim, UDim2, Vector2 } from "./geometry.mjs";
import { resolveUIPadding, computeUIListLayout, computeUIGridLayout } from "./layout.mjs";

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


const grid = computeUIGridLayout([
  { name: "C", layoutOrder: 3 },
  { name: "A", layoutOrder: 1 },
  { name: "B", layoutOrder: 2 }
], new Vector2(220, 140), {
  FillDirection: "Horizontal",
  SortOrder: "LayoutOrder",
  CellSize: new UDim2(0, 100, 0, 50),
  CellPadding: new UDim2(0, 10, 0, 10)
});
assert.equal(grid.placements[0].child.name, "A");
assert.deepEqual(grid.placements[0].position, new Vector2(0, 0));
assert.deepEqual(grid.placements[1].position, new Vector2(110, 0));
assert.deepEqual(grid.placements[2].position, new Vector2(0, 60));
assert.deepEqual(grid.placements[0].size, new Vector2(100, 50));

const verticalGrid = computeUIGridLayout([
  { name: "A" }, { name: "B" }, { name: "C" }
], new Vector2(220, 140), {
  FillDirection: "Vertical",
  FillDirectionMaxCells: 2,
  StartCorner: "BottomRight",
  CellSize: new UDim2(0, 100, 0, 50),
  CellPadding: new UDim2(0, 10, 0, 10)
});
assert.deepEqual(verticalGrid.placements[0].position, new Vector2(120, 90));
assert.deepEqual(verticalGrid.placements[1].position, new Vector2(120, 30));
assert.deepEqual(verticalGrid.placements[2].position, new Vector2(10, 90));

assert.throws(() => computeUIListLayout(children, new Vector2(10, 10), { FillDirection: "Diagonal" }), /FillDirection/);
assert.throws(() => computeUIListLayout([{ name: "bad", size: { x: -1, y: 2 } }], new Vector2(10, 10)), /negative/);
assert.throws(() => resolveUIPadding(new Vector2(10, 10), { PaddingLeft: "10px" }), /UDim/);

console.log("Fairwell UI layout component tests passed.");
