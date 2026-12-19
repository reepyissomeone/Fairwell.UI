import assert from "node:assert/strict";
import { GuiNode, layoutGuiTree, hitTestGuiTree } from "./tree.mjs";
import { UDim2, Vector2 } from "./geometry.mjs";

const screen = new GuiNode("ScreenGui");
const panel = new GuiNode("Frame", {
  Name: "Panel",
  Position: new UDim2(0, 20, 0, 30),
  Size: new UDim2(0, 200, 0, 100),
  ClipsDescendants: true
});
const button = new GuiNode("TextButton", {
  Name: "Action",
  Position: new UDim2(0, 50, 0, 30),
  Size: new UDim2(0, 50, 0, 20)
});
screen.addChild(panel);
panel.addChild(button);

const layout = layoutGuiTree(screen, new Vector2(400, 300));
assert.equal(layout.length, 2);
assert.deepEqual(layout[0].geometry.absolutePosition, new Vector2(20, 30));
assert.deepEqual(layout[0].geometry.absoluteSize, new Vector2(200, 100));
assert.deepEqual(layout[1].geometry.absolutePosition, new Vector2(70, 60));
assert.deepEqual(layout[1].geometry.absoluteSize, new Vector2(50, 20));
assert.equal(layout[1].depth, 2);
assert.equal(layout[1].visible, true);
assert.equal(hitTestGuiTree(layout, new Vector2(100, 70)).node, button);
assert.equal(hitTestGuiTree(layout, new Vector2(250, 80)), null);

panel.setProperty("Visible", false);
const hiddenLayout = layoutGuiTree(screen, new Vector2(400, 300));
assert.equal(hiddenLayout[1].visible, false);
assert.equal(hitTestGuiTree(hiddenLayout, new Vector2(100, 80)), null);

panel.setProperty("Visible", true);
screen.setProperty("Enabled", false);
assert.equal(layoutGuiTree(screen, new Vector2(400, 300))[0].visible, false);
screen.setProperty("Enabled", true);
panel.setProperty("Size", new UDim2(0, 60, 0, 40));
const clippedLayout = layoutGuiTree(screen, new Vector2(400, 300));
assert.equal(clippedLayout[1].clippedOut, false);
assert.deepEqual(clippedLayout[1].clipRect.absoluteSize, new Vector2(10, 10));
assert.equal(hitTestGuiTree(clippedLayout, new Vector2(75, 65)).node, button);
assert.equal(hitTestGuiTree(clippedLayout, new Vector2(100, 65)), null);

const replacement = new GuiNode("Frame", { Name: "Replacement" });
screen.addChild(replacement);
assert.equal(replacement.parent, screen);
assert.equal(screen.removeChild(replacement), true);
assert.equal(replacement.parent, null);

assert.throws(() => new GuiNode("Players"), /not a ScreenGui or GuiObject/);
assert.throws(() => panel.setProperty("BackgroundColor3", "blue"), /Unsupported Frame property/);
assert.equal(Object.isFrozen(panel.properties), true);
assert.throws(() => screen.addChild(new GuiNode("ScreenGui")), /cannot be parented/);
assert.throws(() => panel.addChild(screen), /cycle|ScreenGui/);

const other = new GuiNode("Frame");
screen.addChild(other);
other.addChild(panel);
assert.equal(panel.parent, other);
assert.equal(screen.children.includes(panel), false);

other.destroy();
assert.equal(other.destroyed, true);
assert.equal(panel.destroyed, true);
assert.equal(button.destroyed, true);
assert.equal(other.parent, null);
assert.throws(() => other.addChild(new GuiNode("Frame")), /destroyed/);

console.log("Fairwell UI tree and layout tests passed.");
