const WORLD_CLASSES = new Set(["Folder", "Model", "Part", "MeshPart"]);
const PART_CLASSES = new Set(["Part", "MeshPart"]);
const PART_PROPERTIES = new Set([
  "Name", "Size", "Position", "CFrame", "Color", "Transparency", "Anchored",
  "Material", "CanCollide", "CanTouch", "CanQuery", "CastShadow", "Orientation"
]);
const MODEL_PROPERTIES = new Set(["Name"]);
const DEFAULT_MAX_DEPTH = 32;
const DEFAULT_MAX_OBJECTS = 2_000;

function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function cloneValue(value, depth = 0) {
  if (depth > 4) return undefined;
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (finiteNumber(value)) return value;
  if (Array.isArray(value)) {
    const result = value.map(item => cloneValue(item, depth + 1));
    return result.every(item => item !== undefined) ? result : undefined;
  }
  if (!value || typeof value !== "object") return undefined;
  const type = value.__type;
  if (type === "Color3" || type === "Vector3") {
    const fields = type === "Color3" ? ["R", "G", "B"] : ["X", "Y", "Z"];
    if (!fields.every(key => finiteNumber(value[key]))) return undefined;
    return Object.fromEntries([["__type", type], ...fields.map(key => [key, value[key]])]);
  }
  if (type === "CFrame") {
    const position = cloneValue(value.Position, depth + 1);
    return position?.__type === "Vector3" ? { __type: "CFrame", Position: position } : undefined;
  }
  return undefined;
}

/** Serialize a Workspace-like tree into a bounded, JSON-safe world snapshot. */
export function serializeWorld(root, options = {}) {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxObjects = options.maxObjects ?? DEFAULT_MAX_OBJECTS;
  if (!Number.isInteger(maxDepth) || maxDepth < 1 || maxDepth > 128) {
    throw new RangeError("maxDepth must be an integer from 1 to 128.");
  }
  if (!Number.isInteger(maxObjects) || maxObjects < 1 || maxObjects > 100_000) {
    throw new RangeError("maxObjects must be an integer from 1 to 100000.");
  }
  if (!root || typeof root !== "object" || !Array.isArray(root.children)) {
    return { roots: [], truncated: false };
  }

  let count = 0;
  let truncated = false;
  const visit = (node, depth) => {
    if (depth > maxDepth || count >= maxObjects) {
      truncated = true;
      return null;
    }
    if (!node || !WORLD_CLASSES.has(node.className)) return null;
    count += 1;
    const allowed = PART_CLASSES.has(node.className) ? PART_PROPERTIES : MODEL_PROPERTIES;
    const properties = {};
    for (const key of allowed) {
      if (!Object.hasOwn(node.properties ?? {}, key)) continue;
      const value = cloneValue(node.properties[key]);
      if (value === undefined) continue;
      if (key === "Transparency" && (value < 0 || value > 1)) continue;
      if (key === "Size" && value.__type === "Vector3" &&
          (value.X < 0 || value.Y < 0 || value.Z < 0)) continue;
      if (key === "Color" && value.__type === "Color3" &&
          [value.R, value.G, value.B].some(channel => channel < 0 || channel > 1)) continue;
      properties[key] = value;
    }
    if (typeof properties.Name !== "string") properties.Name = node.className;
    const children = [];
    for (const child of Array.isArray(node.children) ? node.children : []) {
      if (count >= maxObjects) {
        truncated = true;
        break;
      }
      const serialized = visit(child, depth + 1);
      if (serialized) children.push(serialized);
    }
    return { className: node.className, properties, children };
  };

  const roots = [];
  for (const child of root.children) {
    if (count >= maxObjects) {
      truncated = true;
      break;
    }
    const serialized = visit(child, 1);
    if (serialized) roots.push(serialized);
  }
  return { roots, truncated };
}

export const worldSnapshotLimits = Object.freeze({
  defaultMaxDepth: DEFAULT_MAX_DEPTH,
  defaultMaxObjects: DEFAULT_MAX_OBJECTS
});
