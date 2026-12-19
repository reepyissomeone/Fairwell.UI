import { UDim, UDim2, Vector2, resolveUDim2 } from "./geometry.mjs";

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


const gridStartCorners = new Set(["TopLeft", "TopRight", "BottomLeft", "BottomRight"]);

/**
 * Compute a fixed-cell UIGridLayout pass.
 * Child records require { name, layoutOrder? }; the grid determines cell size.
 * This intentionally models regular, non-flexible Roblox grid cells only.
 */
export function computeUIGridLayout(children, parentSize, options = {}) {
  if (!Array.isArray(children)) throw new TypeError("children must be an array.");
  const direction = options.FillDirection ?? "Horizontal";
  if (!directions.has(direction)) throw new RangeError("FillDirection must be Vertical or Horizontal.");
  const sortOrder = options.SortOrder ?? "Name";
  if (!sortOrders.has(sortOrder)) throw new RangeError("SortOrder must be Name or LayoutOrder.");
  const startCorner = options.StartCorner ?? "TopLeft";
  if (!gridStartCorners.has(startCorner)) throw new RangeError("Invalid StartCorner.");

  const parent = Vector2.from(parentSize, "parentSize");
  const inset = resolveUIPadding(parent, options.uiPadding ?? {});
  const cellSize = resolveUDim2(options.CellSize ?? new UDim2(0, 100, 0, 100), inset.contentSize);
  const cellPadding = resolveUDim2(options.CellPadding ?? new UDim2(), inset.contentSize);
  if (cellSize.x <= 0 || cellSize.y <= 0) throw new RangeError("Grid cell dimensions must be positive.");
  if (cellPadding.x < 0 || cellPadding.y < 0) throw new RangeError("Grid cell padding cannot be negative.");

  const maxCells = options.FillDirectionMaxCells ?? 0;
  if (!Number.isInteger(maxCells) || maxCells < 0) {
    throw new RangeError("FillDirectionMaxCells must be a non-negative integer.");
  }
  const available = direction === "Horizontal" ? inset.contentSize.x : inset.contentSize.y;
  const cellMain = direction === "Horizontal" ? cellSize.x : cellSize.y;
  const paddingMain = direction === "Horizontal" ? cellPadding.x : cellPadding.y;
  const naturalCells = Math.max(1, Math.floor((available + paddingMain) / (cellMain + paddingMain)));
  const cellsPerLine = maxCells > 0 ? maxCells : naturalCells;

  const ordered = children.map((child, index) => {
    if (!child || typeof child !== "object" || typeof child.name !== "string") {
      throw new TypeError("Each child requires a string name.");
    }
    return { child, index, order: finite(child.layoutOrder ?? 0, "LayoutOrder") };
  });
  ordered.sort((a, b) => sortOrder === "LayoutOrder"
    ? a.order - b.order || a.index - b.index
    : a.child.name.localeCompare(b.child.name) || a.index - b.index);

  const horizontal = direction === "Horizontal";
  const fromRight = startCorner.endsWith("Right");
  const fromBottom = startCorner.startsWith("Bottom");
  const placements = ordered.map((item, index) => {
    const main = index % cellsPerLine;
    const cross = Math.floor(index / cellsPerLine);
    const column = horizontal ? main : cross;
    const row = horizontal ? cross : main;
    const x = fromRight
      ? inset.contentSize.x - cellSize.x - column * (cellSize.x + cellPadding.x)
      : column * (cellSize.x + cellPadding.x);
    const y = fromBottom
      ? inset.contentSize.y - cellSize.y - row * (cellSize.y + cellPadding.y)
      : row * (cellSize.y + cellPadding.y);
    return Object.freeze({
      child: item.child,
      position: new Vector2(inset.contentOrigin.x + x, inset.contentOrigin.y + y),
      size: cellSize
    });
  });
  return Object.freeze({
    placements: Object.freeze(placements),
    cellSize,
    cellPadding,
    cellsPerLine,
    overflow: ordered.length > 0 && (
      (horizontal ? Math.ceil(ordered.length / cellsPerLine) * (cellSize.y + cellPadding.y) - cellPadding.y > inset.contentSize.y
        : Math.ceil(ordered.length / cellsPerLine) * (cellSize.x + cellPadding.x) - cellPadding.x > inset.contentSize.x)
    )
  });
}
