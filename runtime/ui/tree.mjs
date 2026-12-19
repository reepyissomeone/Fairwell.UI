import { hasClass, isClassAssignableTo } from "../../tools/api-compat/api-database.mjs";
import { UDim2, Vector2, computeGuiGeometry, intersectRectangles } from "./geometry.mjs";

const guiObjectClass = "GuiObject";
const screenGuiClass = "ScreenGui";

function normalizeProperties(className, properties = {}) {
  if (!properties || typeof properties !== "object" || Array.isArray(properties)) {
    throw new TypeError("GuiNode properties must be an object.");
  }
  const normalized = {
    Name: typeof properties.Name === "string" ? properties.Name : className,
    Position: UDim2.from(properties.Position ?? new UDim2()),
    Size: UDim2.from(properties.Size ?? new UDim2(0, 100, 0, 100)),
    AnchorPoint: Vector2.from(properties.AnchorPoint ?? new Vector2()),
    Visible: properties.Visible ?? true,
    ZIndex: properties.ZIndex ?? 1,
    ClipsDescendants: properties.ClipsDescendants ?? false
  };
  if (typeof normalized.Visible !== "boolean") throw new TypeError("Visible must be a boolean.");
  if (typeof normalized.ClipsDescendants !== "boolean") throw new TypeError("ClipsDescendants must be a boolean.");
  if (!Number.isInteger(normalized.ZIndex)) throw new TypeError("ZIndex must be an integer.");
  return normalized;
}

export class GuiNode {
  #children = [];
  #parent = null;
  #destroyed = false;

  constructor(className, properties = {}) {
    if (!hasClass(className)) throw new RangeError(`Unknown Roblox class: ${className}`);
    if (className !== screenGuiClass && !isClassAssignableTo(className, guiObjectClass)) {
      throw new TypeError(`${className} is not a ScreenGui or GuiObject class.`);
    }
    this.className = className;
    this.properties = normalizeProperties(className, properties);
  }

  get parent() { return this.#parent; }
  get children() { return [...this.#children]; }
  get destroyed() { return this.#destroyed; }

  setProperty(name, value) {
    this.#assertAlive();
    const next = normalizeProperties(this.className, { ...this.properties, [name]: value });
    this.properties = next;
    return this;
  }

  getProperty(name) {
    this.#assertAlive();
    return this.properties[name];
  }

  addChild(child) {
    this.#assertAlive();
    if (!(child instanceof GuiNode)) throw new TypeError("Child must be a GuiNode.");
    child.#assertAlive();
    if (this.className !== screenGuiClass && !isClassAssignableTo(this.className, guiObjectClass)) {
      throw new TypeError("Only ScreenGui and GuiObject nodes can contain GUI children.");
    }
    if (child.className === screenGuiClass) throw new TypeError("ScreenGui cannot be parented under another GUI node.");
    if (child === this || child.#contains(this)) throw new RangeError("Adding this child would create a cycle.");
    if (child.#parent) child.#parent.removeChild(child);
    child.#parent = this;
    this.#children.push(child);
    return child;
  }

  removeChild(child) {
    this.#assertAlive();
    const index = this.#children.indexOf(child);
    if (index < 0) return false;
    this.#children.splice(index, 1);
    child.#parent = null;
    return true;
  }

  destroy() {
    if (this.#destroyed) return;
    if (this.#parent) this.#parent.removeChild(this);
    for (const child of [...this.#children]) child.destroy();
    this.#children = [];
    this.#parent = null;
    this.#destroyed = true;
  }

  #contains(candidate) {
    if (this === candidate) return true;
    return this.#children.some(child => child.#contains(candidate));
  }

  #assertAlive() {
    if (this.#destroyed) throw new Error("GuiNode has been destroyed.");
  }
}

export function layoutGuiTree(screenGui, viewportSize) {
  if (!(screenGui instanceof GuiNode) || screenGui.className !== screenGuiClass) {
    throw new TypeError("layoutGuiTree requires a ScreenGui root GuiNode.");
  }
  if (screenGui.parent) throw new Error("ScreenGui root must not have a parent.");
  const viewport = Vector2.from(viewportSize, "viewportSize");
  if (viewport.x < 0 || viewport.y < 0) throw new RangeError("viewportSize cannot be negative.");

  const viewportRect = Object.freeze({
    absolutePosition: new Vector2(0, 0),
    absoluteSize: viewport,
    isEmpty: viewport.x === 0 || viewport.y === 0
  });
  const records = [];

  const visit = (node, parentGeometry, inheritedClip, parentVisible, depth) => {
    const geometry = computeGuiGeometry({
      parentPosition: parentGeometry.absolutePosition,
      parentSize: parentGeometry.absoluteSize,
      position: node.properties.Position,
      size: node.properties.Size,
      anchorPoint: node.properties.AnchorPoint
    });
    const visible = parentVisible && node.properties.Visible;
    const visibleRect = intersectRectangles(inheritedClip, geometry);
    const childClip = node.properties.ClipsDescendants ? visibleRect : inheritedClip;
    const record = Object.freeze({
      node,
      className: node.className,
      geometry,
      visible,
      depth,
      zIndex: node.properties.ZIndex,
      clipRect: visibleRect,
      clippedOut: visibleRect.isEmpty
    });
    records.push(record);
    for (const child of node.children) {
      visit(child, geometry, childClip, visible, depth + 1);
    }
  };

  for (const child of screenGui.children) {
    visit(child, {
      absolutePosition: new Vector2(0, 0),
      absoluteSize: viewport
    }, viewportRect, true, 1);
  }
  return records;
}

export function hitTestGuiTree(layout, point) {
  const target = Vector2.from(point, "point");
  for (let index = layout.length - 1; index >= 0; index--) {
    const record = layout[index];
    if (!record.visible || record.clippedOut) continue;
    if (record.className === screenGuiClass) continue;
    if (target.x < record.clipRect.absolutePosition.x ||
        target.y < record.clipRect.absolutePosition.y ||
        target.x >= record.clipRect.absolutePosition.x + record.clipRect.absoluteSize.x ||
        target.y >= record.clipRect.absolutePosition.y + record.clipRect.absoluteSize.y) continue;
    const rect = record.geometry;
    if (target.x >= rect.absolutePosition.x && target.y >= rect.absolutePosition.y &&
        target.x < rect.absolutePosition.x + rect.absoluteSize.x &&
        target.y < rect.absolutePosition.y + rect.absoluteSize.y) return record;
  }
  return null;
}
