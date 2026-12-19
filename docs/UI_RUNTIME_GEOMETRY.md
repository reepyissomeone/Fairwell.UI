# Fairwell UI Runtime: Geometry and Layout Foundation

**Status:** Implemented and regression-tested geometry, UIPadding, and a non-wrapping UIListLayout calculation pass.

The executable runtime currently provides Roblox-style GUI coordinates, a parent/child GUI node tree, recursive geometry layout, visibility propagation, clipping, basic hit testing, padding resolution, and list layout calculations. It does not yet create native Roblox Instances, draw pixels, measure text, or implement the full Roblox GUI object model.

## Coordinate model

Roblox GUI position and size use a scale-plus-offset model:

```text
resolved axis = parent axis length * scale + offset
```

A `UDim` stores one axis' scale and offset. A `UDim2` stores X and Y `UDim` values. A `Vector2` stores a pair of finite numeric coordinates.

```js
import { UDim, UDim2, Vector2, computeGuiGeometry } from "./geometry.mjs";

const geometry = computeGuiGeometry({
  parentPosition: new Vector2(0, 0),
  parentSize: new Vector2(800, 600),
  position: new UDim2(0.5, 12, 0.25, 8),
  size: new UDim2(0.5, -24, 0, 120),
  anchorPoint: new Vector2(0.5, 0.5)
});
```

## Geometry exports

| Export | Purpose |
|---|---|
| `UDim`, `UDim2`, `Vector2` | Immutable coordinate primitives |
| `resolveUDim`, `resolveUDim2` | Resolve scale/offset values to pixels |
| `computeGuiGeometry` | Compute absolute position and size, including AnchorPoint |
| `containsPoint` | Half-open rectangle point containment |
| `intersectRectangles` | Rectangle intersection and empty-state calculation |

## GUI node tree

The `runtime/ui/tree.mjs` module exports `GuiNode`, `layoutGuiTree`, and `hitTestGuiTree`.

- `GuiNode` accepts a known Roblox `ScreenGui` or a class inheriting from `GuiObject`; class validation uses the pinned Studio API hierarchy.
- Nodes own children and have one parent. Reparenting detaches the old parent; cycles and nested ScreenGui nodes are rejected.
- The initial property subset is validated and immutable from outside. ScreenGui exposes `Enabled`; GuiObject exposes `Position`, `Size`, `AnchorPoint`, `Visible`, `ZIndex`, and `ClipsDescendants`.
- `destroy()` recursively destroys descendants and detaches the node.
- Layout propagates visibility and ancestor clipping. Hit testing searches reverse tree order. This is a deterministic starter rule, not exact Roblox ZIndex ordering.

## UIPadding and UIListLayout calculations

The `runtime/ui/layout.mjs` module exports two calculation helpers.

### `resolveUIPadding(parentSize, padding)`

Resolves `PaddingLeft`, `PaddingRight`, `PaddingTop`, and `PaddingBottom` as `UDim` values against the parent's width or height. It returns the resolved insets, content origin, and non-negative content size.

### `computeUIListLayout(children, parentSize, options)`

Calculates positions for a non-wrapping vertical or horizontal list. Child records have the shape `{ name, size: Vector2, layoutOrder? }`. Supported options are:

- `FillDirection`: `Vertical` or `Horizontal`.
- `HorizontalAlignment`: `Left`, `Center`, or `Right`.
- `VerticalAlignment`: `Top`, `Center`, or `Bottom`.
- `SortOrder`: `Name` or `LayoutOrder`.
- `Padding`: a `UDim` gap resolved against the list's main axis.
- `uiPadding`: the four `UIPadding` values applied to the parent content box.

The result includes ordered child placements, calculated content extent, padded content bounds, and an overflow flag. Equal LayoutOrder values retain their original child order. Name sorting uses a stable original-index tie-breaker.

This is deliberately a calculation layer, not yet an Instance-integrated UIComponent system. It does not implement wrapping, flex sizing, automatic child resizing, UIGridLayout, layout alignment edge cases beyond the listed subset, or Roblox's full AbsoluteContentSize update/event lifecycle. Unsupported options are not silently treated as implemented.

## Validation

Run from the repository root:

```sh
node runtime/ui/geometry.test.mjs
node runtime/ui/tree.test.mjs
node runtime/ui/layout.test.mjs
```

The regression tests cover coordinate resolution, AnchorPoint, clipping, tree ownership, padding scale/offset resolution, vertical and horizontal ordering, alignment, spacing, overflow, and invalid input rejection.

## Next stages

1. Integrate layout components into the GUI node/instance tree.
2. Add UISizeConstraint and UIAspectRatioConstraint with tested Roblox semantics.
3. Implement ZIndexBehavior and correct draw/hit-test ordering.
4. Add text measurement/wrapping, image sizing, and visual styling.
5. Add input dispatch, focus, and event connection lifecycle.
6. Add a renderer adapter for ScriptBench preview and a separate Roblox adapter where native Instances are available.

Do not label a Roblox class or property supported until its behavior has an implementation and regression tests in the target adapter.
