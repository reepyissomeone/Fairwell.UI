import assert from "node:assert/strict";
import { serializeWorld } from "./snapshot.mjs";

const world = {
  className: "Workspace",
  properties: { Name: "Workspace" },
  children: [
    {
      className: "Part",
      properties: {
        Name: "Spawn",
        Size: { __type: "Vector3", X: 4, Y: 1, Z: 4 },
        Position: { __type: "Vector3", X: 0, Y: 2, Z: 0 },
        Color: { __type: "Color3", R: 0.2, G: 0.4, B: 0.8 },
        Transparency: 0.25,
        Anchored: true,
        InternalHostValue: { secret: true }
      },
      children: []
    },
    {
      className: "Model",
      properties: { Name: "Building" },
      children: [
        {
          className: "Part",
          properties: { Name: "Wall", Size: { __type: "Vector3", X: 8, Y: 5, Z: 1 } },
          children: []
        }
      ]
    }
  ]
};

const result = serializeWorld(world);
assert.equal(result.truncated, false);
assert.equal(result.roots.length, 2);
assert.equal(result.roots[0].className, "Part");
assert.equal(result.roots[0].properties.Name, "Spawn");
assert.equal(result.roots[0].properties.Size.Z, 4);
assert.equal("InternalHostValue" in result.roots[0].properties, false);
assert.equal(result.roots[1].children[0].properties.Name, "Wall");

const objectLimited = serializeWorld(world, { maxObjects: 2 });
assert.equal(objectLimited.roots.length, 2);
assert.equal(objectLimited.roots[1].children.length, 0);
assert.equal(objectLimited.truncated, true);

const depthLimited = serializeWorld(world, { maxDepth: 1 });
assert.equal(depthLimited.roots[1].children.length, 0);
assert.equal(depthLimited.truncated, true);

const invalid = serializeWorld({
  className: "Workspace",
  properties: {},
  children: [{
    className: "Part",
    properties: {
      Name: "Bad",
      Position: { __type: "Vector3", X: Number.NaN, Y: 0, Z: 0 },
      Transparency: 2
    },
    children: []
  }]
});
assert.equal(invalid.roots[0].properties.Position, undefined);
assert.equal(invalid.roots[0].properties.Transparency, undefined);


const folderWorld = serializeWorld({
  className: "Workspace", properties: {}, children: [{
    className: "Folder", properties: { Name: "Props" }, children: [{
      className: "Part", properties: { Name: "Crate" }, children: []
    }]
  }]
});
assert.equal(folderWorld.roots[0].className, "Folder");
assert.equal(folderWorld.roots[0].children[0].properties.Name, "Crate");

console.log("Fairwell world snapshot tests passed.");
