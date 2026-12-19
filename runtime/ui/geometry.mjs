const finite = (value, label) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  return value;
};

const component = (value, label) => finite(value ?? 0, label);

export class UDim {
  constructor(scale = 0, offset = 0) {
    this.scale = finite(scale, "UDim.scale");
    this.offset = finite(offset, "UDim.offset");
    Object.freeze(this);
  }

  resolve(parentLength) {
    return this.scale * finite(parentLength, "parentLength") + this.offset;
  }

  static from(value) {
    if (value instanceof UDim) return value;
    if (Array.isArray(value) && value.length === 2) return new UDim(value[0], value[1]);
    if (value && typeof value === "object") return new UDim(value.scale, value.offset);
    throw new TypeError("Expected a UDim or { scale, offset } value.");
  }
}

export class UDim2 {
  constructor(xScale = 0, xOffset = 0, yScale = 0, yOffset = 0) {
    this.x = new UDim(xScale, xOffset);
    this.y = new UDim(yScale, yOffset);
    Object.freeze(this);
  }

  static from(value) {
    if (value instanceof UDim2) return value;
    if (!value || typeof value !== "object") {
      throw new TypeError("Expected a UDim2 or { x, y } value.");
    }
    return new UDim2(
      component(value.x?.scale, "UDim2.x.scale"),
      component(value.x?.offset, "UDim2.x.offset"),
      component(value.y?.scale, "UDim2.y.scale"),
      component(value.y?.offset, "UDim2.y.offset")
    );
  }
}

export class Vector2 {
  constructor(x = 0, y = 0) {
    this.x = finite(x, "Vector2.x");
    this.y = finite(y, "Vector2.y");
    Object.freeze(this);
  }

  static from(value, label = "Vector2") {
    if (value instanceof Vector2) return value;
    if (!value || typeof value !== "object") {
      throw new TypeError(`Expected ${label} with finite x and y values.`);
    }
    return new Vector2(value.x, value.y);
  }
}

export function resolveUDim(value, parentLength) {
  return UDim.from(value).resolve(parentLength);
}

export function resolveUDim2(value, parentSize) {
  const dimensions = UDim2.from(value);
  const parent = Vector2.from(parentSize, "parentSize");
  return new Vector2(dimensions.x.resolve(parent.x), dimensions.y.resolve(parent.y));
}

/**
 * Resolve Roblox-style GuiObject Position and Size against a parent rectangle.
 * parentPosition is the parent's absolute top-left in viewport coordinates.
 */
export function computeGuiGeometry({
  parentPosition = new Vector2(0, 0),
  parentSize,
  position = new UDim2(),
  size = new UDim2(),
  anchorPoint = new Vector2(0, 0),
  minSize = new Vector2(0, 0)
}) {
  const origin = Vector2.from(parentPosition, "parentPosition");
  const bounds = Vector2.from(parentSize, "parentSize");
  const anchor = Vector2.from(anchorPoint, "anchorPoint");
  const minimum = Vector2.from(minSize, "minSize");
  if (anchor.x < 0 || anchor.x > 1 || anchor.y < 0 || anchor.y > 1) {
    throw new RangeError("anchorPoint components must be between 0 and 1.");
  }
  if (minimum.x < 0 || minimum.y < 0) {
    throw new RangeError("minSize components cannot be negative.");
  }

  const resolvedSize = resolveUDim2(size, bounds);
  const absoluteSize = new Vector2(
    Math.max(minimum.x, resolvedSize.x, 0),
    Math.max(minimum.y, resolvedSize.y, 0)
  );
  const resolvedPosition = resolveUDim2(position, bounds);
  const absolutePosition = new Vector2(
    origin.x + resolvedPosition.x - anchor.x * absoluteSize.x,
    origin.y + resolvedPosition.y - anchor.y * absoluteSize.y
  );

  return Object.freeze({
    absolutePosition,
    absoluteSize,
    anchorPoint: anchor
  });
}

export function containsPoint(rectangle, point) {
  const origin = Vector2.from(rectangle.absolutePosition, "absolutePosition");
  const size = Vector2.from(rectangle.absoluteSize, "absoluteSize");
  const target = Vector2.from(point, "point");
  return target.x >= origin.x && target.y >= origin.y &&
    target.x < origin.x + size.x && target.y < origin.y + size.y;
}

export function intersectRectangles(first, second) {
  const a = {
    position: Vector2.from(first.absolutePosition, "first.absolutePosition"),
    size: Vector2.from(first.absoluteSize, "first.absoluteSize")
  };
  const b = {
    position: Vector2.from(second.absolutePosition, "second.absolutePosition"),
    size: Vector2.from(second.absoluteSize, "second.absoluteSize")
  };
  const left = Math.max(a.position.x, b.position.x);
  const top = Math.max(a.position.y, b.position.y);
  const right = Math.min(a.position.x + a.size.x, b.position.x + b.size.x);
  const bottom = Math.min(a.position.y + a.size.y, b.position.y + b.size.y);
  return Object.freeze({
    absolutePosition: new Vector2(left, top),
    absoluteSize: new Vector2(Math.max(0, right - left), Math.max(0, bottom - top)),
    isEmpty: right <= left || bottom <= top
  });
}
