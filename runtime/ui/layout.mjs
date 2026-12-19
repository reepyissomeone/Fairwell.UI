import { UDim, Vector2 } from "./geometry.mjs";

const directions = new Set(["Vertical", "Horizontal"]);
const horizontalAlignments = new Set(["Left", "Center", "Right"]);
const verticalAlignments = new Set(["Top", "Center", "Bottom"]);
const sortOrders = new Set(["Name", "LayoutOrder"]);

function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  return value;
}

/**
 * Resolve UIPadding's four UDim properties against the GuiObject content box.
 * Negative padding is retained as Roblox UDim values can be signed.
 */
export function resolveUIPadding(parentSize, padding = {}) {
  const size = Vector2.from(parentSize, "parentSize");
  const left = UDim.from(padding.PaddingLeft ?? new UDim()).resolve(size.x);
  const right = UDim.from(padding.PaddingRight ?? new UDim()).resolve(size.x);
  const top = UDim.from(padding.PaddingTop ?? new UDim()).resolve(size.y);
  const bottom = UDim.from(padding.PaddingBottom ?? new UDim()).resolve(size.y);
  return Object.freeze({
    left, right, top, bottom,
    contentSize: new Vector2(Math.max(0, size.x - left - right), Math.max(0, size.y - top - bottom)),
    contentOrigin: new Vector2(left, top)
  });
}

/**
 * Compute a non-wrapping UIListLayout pass.
 * Child records require { name, size: Vector2, layoutOrder? }.
 * Returns positions relative to the padded content origin and the content extent.
 */
export function computeUIListLayout(children, parentSize, options = {}) {
  if (!Array.isArray(children)) throw new TypeError("children must be an array.");
  const direction = options.FillDirection ?? "Vertical";
  const horizontalAlignment = options.HorizontalAlignment ?? "Left";
  const verticalAlignment = options.VerticalAlignment ?? "Top";
  const sortOrder = options.SortOrder ?? "Name";
  if (!directions.has(direction)) throw new RangeError("FillDirection must be Vertical or Horizontal.");
  if (!horizontalAlignments.has(horizontalAlignment)) throw new RangeError("Invalid HorizontalAlignment.");
  if (!verticalAlignments.has(verticalAlignment)) throw new RangeError("Invalid VerticalAlignment.");
  if (!sortOrders.has(sortOrder)) throw new RangeError("SortOrder must be Name or LayoutOrder.");
  const parent = Vector2.from(parentSize, "parentSize");
  const padding = UDim.from(options.Padding ?? new UDim()).resolve(direction === "Vertical" ? parent.y : parent.x);
  const gap = finite(padding, "Padding");
  const inset = resolveUIPadding(parent, options.uiPadding ?? {});
  const content = inset.contentSize;
  const ordered = children.map((child, index) => {
    if (!child || typeof child !== "object" || typeof child.name !== "string") {
      throw new TypeError("Each child requires a string name.");
    }
    const size = Vector2.from(child.size, `children[${index}].size`);
    if (size.x < 0 || size.y < 0) throw new RangeError("Child sizes cannot be negative.");
    return { child, index, size, order: finite(child.layoutOrder ?? 0, "LayoutOrder") };
  });
  ordered.sort((a, b) => sortOrder === "LayoutOrder"
    ? a.order - b.order || a.index - b.index
    : a.child.name.localeCompare(b.child.name) || a.index - b.index);

  const horizontal = direction === "Horizontal";
  const mainLength = item => horizontal ? item.size.x : item.size.y;
  const crossLength = item => horizontal ? item.size.y : item.size.x;
  const availableMain = horizontal ? content.x : content.y;
  const availableCross = horizontal ? content.y : content.x;
  const totalMain = ordered.reduce((sum, item) => sum + mainLength(item), 0) +
    Math.max(0, ordered.length - 1) * gap;
  let mainCursor = 0;
  const placements = ordered.map(item => {
    const cross = crossLength(item);
    const alignment = horizontal ? verticalAlignment : horizontalAlignment;
    const crossOffset = alignment === "Center" ? (availableCross - cross) / 2
      : alignment === "Right" || alignment === "Bottom" ? availableCross - cross : 0;
    const position = horizontal
      ? new Vector2(inset.left + mainCursor, inset.top + crossOffset)
      : new Vector2(inset.left + crossOffset, inset.top + mainCursor);
    mainCursor += mainLength(item) + gap;
    return Object.freeze({ child: item.child, position, size: item.size });
  });
  const contentExtent = horizontal
    ? new Vector2(totalMain, ordered.reduce((m, item) => Math.max(m, item.size.y), 0))
    : new Vector2(ordered.reduce((m, item) => Math.max(m, item.size.x), 0), totalMain);
  return Object.freeze({
    placements: Object.freeze(placements),
    absoluteContentSize: contentExtent,
    contentBounds: content,
    padding: gap,
    overflow: totalMain > availableMain
  });
}
