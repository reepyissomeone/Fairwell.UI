# Fairwell UI Runtime: Geometry Foundation

**Status:** Implemented and regression-tested geometry primitives  
**Module:** `runtime/ui/geometry.mjs`

This is the first executable slice of the Fairwell UI runtime. It implements Roblox-style GUI coordinates, a parent/child GUI node tree, recursive layout, visibility propagation, clipping, and basic hit testing independently of any renderer. It does not yet create native Roblox Instances, draw pixels, measure text, or implement the full Roblox GUI object model.

## Coordinate model

Roblox GUI position and size use a scale-plus-offset model:

```text
resolved axis = parent axis length * scale + offset
```

A `UDim` stores one axis' scale and offset. A `UDim2` stores X and Y `UDim` values. A `Vector2` stores a pair of finite numeric coordinates.

```js
import { UDim, UDim2, Vector2, computeGuiGeometry } from "./geometry.mjs";

const parentSize = new Vector2(800, 600);
const geometry = computeGuiGeometry({
  parentPosition: new Vector2(0, 0),
  parentSize,
  position: new UDim2(0.5, 12, 0.25, 8),
  size: new UDim2(0.5, -24, 0, 120),
  anchorPoint: new Vector2(0.5, 0.5)
});

console.log(geometry.absolutePosition);
console.log(geometry.absoluteSize);
```

## Exported API

| Export | Purpose |
|---|---|
| `UDim` | Immutable scale/offset pair for one axis |
| `UDim2` | Immutable X/Y scale/offset pair |
| `Vector2` | Immutable finite X/Y coordinate |
| `resolveUDim(value, parentLength)` | Resolve one axis to pixels |
| `resolveUDim2(value, parentSize)` | Resolve both axes to pixels |
| `computeGuiGeometry(options)` | Compute absolute top-left and size for a GuiObject-like rectangle |
| `containsPoint(rectangle, point)` | Test a point against a rectangle using a half-open right/bottom edge |
| `intersectRectangles(first, second)` | Compute rectangle intersection and empty state |

### AnchorPoint behavior

The position resolves to an anchor location within the parent. The object's top-left is then:

```text
absolutePosition = parentAbsolutePosition
                 + resolvedPosition
                 - anchorPoint * absoluteSize
```

AnchorPoint components must be in the inclusive range 0 through 1. Size is clamped to zero or the optional `minSize` on each axis. Negative resolved size does not produce a negative rectangle.

### Clipping and hit-test helpers

`intersectRectangles` can be used to propagate clipping bounds through nested containers. `containsPoint` uses a half-open rectangle: left/top edges are included; right/bottom edges are excluded. This prevents adjacent controls from both claiming the same boundary pixel during hit testing.

## GUI node tree and layout

The `runtime/ui/tree.mjs` module exports `GuiNode`, `layoutGuiTree`, and `hitTestGuiTree`.

- `GuiNode` accepts a known Roblox `ScreenGui` or a class inheriting from `GuiObject`. It uses the stored Studio API class hierarchy to reject unrelated classes.
- Nodes own children and have one parent. Reparenting detaches the old parent; cycles and nested ScreenGui nodes are rejected.
- The initial property subset is validated and immutable from outside the node. ScreenGui exposes `Enabled`; GuiObject nodes expose `Position`, `Size`, `AnchorPoint`, `Visible`, `ZIndex`, and `ClipsDescendants`. Other properties are rejected until implemented.
- `destroy()` recursively destroys descendants and detaches the node. Operations on destroyed nodes fail.
- `layoutGuiTree(screenGui, viewportSize)` resolves descendants in preorder using the geometry primitives. It propagates visibility and ancestor clipping, and reports each node's absolute geometry, depth, and ZIndex value.
- `ClipsDescendants` clips descendants to the node's visible intersection; a node itself remains clipped by its ancestors.
- `hitTestGuiTree(layout, point)` searches in reverse tree order, checks visibility and clipping, and returns the deepest last-added matching node.

This first pass does not yet implement Roblox ZIndexBehavior ordering, ScreenGui safe-area insets, UIListLayout, UIPadding, constraints, text measurement, input event dispatch, or renderer adapters. Reverse tree order is a deterministic starter hit-test rule, not a claim of exact Roblox draw ordering.

## Validation

Run:

```sh
node runtime/ui/geometry.test.mjs
node runtime/ui/tree.test.mjs
```

The regression suite covers scale and offset, parent origins, AnchorPoint, minimum size, point containment, rectangle intersection, empty intersections, and invalid numeric inputs.

## Deliberate next stages

This module is only the geometry layer. The next runtime components should build on it in this order:
1. A UI node/instance tree with parent-child ownership, property validation, and destruction.
2. Layout containers and constraints such as UIListLayout, UIPadding, UISizeConstraint, and UIAspectRatioConstraint.
3. ZIndex, visibility, clipping propagation, and deterministic hit testing.
4. Text measurement and wrapping, image sizing, and visual styling.
5. Input dispatch, focus, and event connection lifecycle.
6. A renderer adapter for the ScriptBench preview and a separate Roblox adapter where native Instances are available.

Do not label a Roblox class or property supported until its behavior has an implementation and regression tests in the target adapter.
