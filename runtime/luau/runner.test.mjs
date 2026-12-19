import assert from "node:assert/strict";
import { runLuau, runtimeLimits } from "./runner.mjs";

const basic = await runLuau('print("Fairwell runtime ready")\nreturn 6 * 7');
assert.equal(basic.ok, true);
assert.deepEqual(basic.output, ["Fairwell runtime ready"]);
assert.deepEqual(basic.values, [42]);
assert.equal(basic.timedOut, false);


const robloxPreview = await runLuau(`
local player = game:GetService("Players").LocalPlayer
local gui = Instance.new("ScreenGui", player.PlayerGui)
local panel = Instance.new("Frame", gui)
panel.Name = "Panel"
local list = Instance.new("UIListLayout", panel)
list.Padding = UDim.new(0, 8)
list.HorizontalAlignment = Enum.HorizontalAlignment.Center
local padding = Instance.new("UIPadding", panel)
padding.PaddingLeft = UDim.new(0, 4)
local label = Instance.new("TextLabel", panel)
label.Name = "Greeting"
label.Text = "Hello"
label.Size = UDim2.new(1, 0, 0, 24)
assert(label:IsA("GuiObject"))
assert(gui:FindFirstChild("Greeting", true) == label)
assert(label.Size.__type == "UDim2")\nassert(label.Size.X.Scale == 1 and label.Size.Y.Offset == 24)
local changes = 0
label:GetPropertyChangedSignal("Text"):Connect(function() changes += 1 end)
label.Text = "Fairwell"
assert(changes == 1)
assert(player ~= nil)
local tween = game:GetService("TweenService"):Create(label, TweenInfo.new(1, Enum.EasingStyle.Quad), { Text = "Tweened" })
local completed = false
tween.Completed:Connect(function() completed = true end)
tween:Play()
assert(completed and label.Text == "Tweened")
print("Roblox preview primitives passed")
`);
assert.equal(robloxPreview.ok, true, robloxPreview.error);
assert.deepEqual(robloxPreview.output, ["Roblox preview primitives passed"]);
assert.equal(robloxPreview.preview.roots[0].className, "ScreenGui");
assert.equal(robloxPreview.preview.roots[0].children[0].properties.Name, "Panel");
assert.equal(robloxPreview.preview.roots[0].children[0].children[0].className, "UIListLayout");
assert.equal(robloxPreview.preview.roots[0].children[0].children[0].properties.Padding.Offset, 8);
assert.equal(robloxPreview.preview.roots[0].children[0].children[1].properties.PaddingLeft.Offset, 4);
assert.equal(robloxPreview.preview.roots[0].children[0].children[2].properties.Text, "Tweened");

const decorations = await runLuau(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local frame = Instance.new("Frame")
frame.Name = "DecoratedPanel"
frame.Size = UDim2.fromOffset(240, 120)
frame.BackgroundColor3 = Color3.fromRGB(10, 20, 40)
frame.Parent = gui
local corner = Instance.new("UICorner")
corner.CornerRadius = UDim.new(0, 12)
corner.Parent = frame
local stroke = Instance.new("UIStroke")
stroke.Color = Color3.fromRGB(40, 150, 255)
stroke.Thickness = 3
stroke.Transparency = 0.25
stroke.Parent = frame
`);
assert.equal(decorations.ok, true, decorations.error);
const decoratedFrame = decorations.preview.roots[0].children[0];
assert.equal(decoratedFrame.children[0].className, "UICorner");
assert.equal(decoratedFrame.children[0].properties.CornerRadius.Offset, 12);
assert.equal(decoratedFrame.children[1].className, "UIStroke");
assert.equal(decoratedFrame.children[1].properties.Thickness, 3);
assert.equal(decoratedFrame.children[1].properties.Transparency, 0.25);
assert.equal(decoratedFrame.children[1].properties.Color.R, 40 / 255);

const screenGuiOrder = await runLuau(`
local playerGui = game:GetService("Players").LocalPlayer.PlayerGui
local low = Instance.new("ScreenGui")
low.Name = "Low"
low.DisplayOrder = 1
low.Parent = playerGui
assert(low.DisplayOrder == 1)
local high = Instance.new("ScreenGui")
high.Name = "High"
high.DisplayOrder = 10
high.Parent = playerGui
assert(high.DisplayOrder == 10)
`);
assert.equal(screenGuiOrder.ok, true, screenGuiOrder.error);
assert.equal(screenGuiOrder.preview.roots[0].properties.DisplayOrder, 1, JSON.stringify(screenGuiOrder.preview));
assert.equal(screenGuiOrder.preview.roots[1].properties.DisplayOrder, 10);


const gridSnapshot = await runLuau(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local panel = Instance.new("Frame")
panel.Size = UDim2.fromOffset(220, 140)
panel.Parent = gui
local grid = Instance.new("UIGridLayout")
grid.CellSize = UDim2.fromOffset(100, 50)
grid.CellPadding = UDim2.fromOffset(10, 10)
grid.Parent = panel
`);
assert.equal(gridSnapshot.ok, true, gridSnapshot.error);
const gridProps = gridSnapshot.preview.roots[0].children[0].children[0].properties;
assert.equal(gridProps.CellSize.X.Offset, 100);
assert.equal(gridProps.CellSize.Y.Offset, 50);
assert.equal(gridProps.CellPadding.X.Offset, 10);
assert.equal(gridProps.StartCorner.Name, "TopLeft");


const gridDefaults = await runLuau(`
local grid = Instance.new("UIGridLayout")
assert(grid.CellPadding.X.Offset == 5 and grid.CellPadding.Y.Offset == 5)
`);
assert.equal(gridDefaults.ok, true, gridDefaults.error);


const aspectSnapshot = await runLuau(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local frame = Instance.new("Frame")
frame.Size = UDim2.fromOffset(200, 200)
frame.Parent = gui
local constraint = Instance.new("UIAspectRatioConstraint")
constraint.AspectRatio = 2
constraint.Parent = frame
`);
assert.equal(aspectSnapshot.ok, true, aspectSnapshot.error);
const aspectProps = aspectSnapshot.preview.roots[0].children[0].children[0].properties;
assert.equal(aspectProps.AspectRatio, 2);
assert.equal(aspectProps.AspectType.Name, "FitWithinMaxSize");
assert.equal(aspectProps.DominantAxis.Name, "Width");

const syntax = await runLuau("local =");
assert.equal(syntax.ok, false);
assert.match(syntax.error, /syntax|expected|local/i);

const runtimeError = await runLuau('error("intentional test error")');
assert.equal(runtimeError.ok, false);
assert.match(runtimeError.error, /intentional test error/);

const timeout = await runLuau("while true do end", { timeoutMs: 250 });
assert.equal(timeout.ok, false);
assert.equal(timeout.timedOut, true);

const outputLimit = await runLuau('print(string.rep("x", 1000))', { maxOutputBytes: 32 });
assert.equal(outputLimit.ok, true);
assert.equal(outputLimit.truncated, true);
assert.ok(Buffer.byteLength(outputLimit.output.join("\n"), "utf8") <= 32);

await assert.rejects(runLuau("return 1", { timeoutMs: runtimeLimits.maxTimeoutMs + 1 }), RangeError);
await assert.rejects(runLuau("return 1", { maxOutputBytes: 0 }), RangeError);

console.log("Fairwell isolated Luau runtime tests passed.");


const textDefaults = await runLuau(`
local label = Instance.new("TextLabel")
assert(label.Text == "")
assert(label.TextSize == 14)
assert(label.TextWrapped == false and label.TextScaled == false)
assert(label.TextXAlignment == Enum.TextXAlignment.Left)
assert(label.TextYAlignment == Enum.TextYAlignment.Center)
label.TextWrapped = true
label.TextXAlignment = Enum.TextXAlignment.Center
label.TextYAlignment = Enum.TextYAlignment.Top
assert(label.TextWrapped and label.TextXAlignment.Name == "Center")
assert(label.TextYAlignment.Name == "Top")
`);
assert.equal(textDefaults.ok, true, textDefaults.error);



const scrollingDefaults = await runLuau(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local scroll = Instance.new("ScrollingFrame")
scroll.Parent = gui
assert(scroll.CanvasSize.X.Scale == 0 and scroll.CanvasSize.X.Offset == 0)
assert(scroll.CanvasSize.Y.Scale == 0 and scroll.CanvasSize.Y.Offset == 0)
assert(scroll.CanvasPosition.X == 0 and scroll.CanvasPosition.Y == 0)
assert(scroll.ScrollingEnabled == true)
assert(scroll.ScrollingDirection == Enum.ScrollingDirection.XY)
assert(Enum.ScrollingDirection.X.Value == 1)
assert(Enum.ScrollingDirection.Y.Value == 2)
assert(Enum.ScrollingDirection.XY.Value == 4)
`);
assert.equal(scrollingDefaults.ok, true, scrollingDefaults.error);



const sizeConstraintSnapshot = await runLuau(`
local gui = Instance.new("ScreenGui")
gui.Parent = game:GetService("Players").LocalPlayer.PlayerGui
local frame = Instance.new("Frame")
frame.Parent = gui
local constraint = Instance.new("UISizeConstraint")
constraint.MinSize = Vector2.new(80, 50)
constraint.MaxSize = Vector2.new(240, 180)
constraint.Parent = frame
`);
assert.equal(sizeConstraintSnapshot.ok, true, sizeConstraintSnapshot.error);
const sizeConstraintNode = sizeConstraintSnapshot.preview.roots[0].children[0].children[0];
assert.equal(sizeConstraintNode.className, "UISizeConstraint");
assert.equal(sizeConstraintNode.properties.MinSize.X, 80);
assert.equal(sizeConstraintNode.properties.MaxSize.Y, 180);



const defaultInput = await runLuau(`
local input = game:GetService("UserInputService")
return input.TouchEnabled, input.KeyboardEnabled, input.MouseEnabled
`);
assert.equal(defaultInput.ok, true, defaultInput.error);
assert.deepEqual(defaultInput.values, [false, true, true]);

const touchInput = await runLuau(`
local input = game:GetService("UserInputService")
return input.TouchEnabled, input.KeyboardEnabled, input.MouseEnabled
`, {
  inputCapabilities: {
    TouchEnabled: true,
    KeyboardEnabled: false,
    MouseEnabled: false
  }
});
assert.equal(touchInput.ok, true, touchInput.error);
assert.deepEqual(touchInput.values, [true, false, false]);
await assert.rejects(
  runLuau("return true", { inputCapabilities: { TouchEnabled: "yes" } }),
  TypeError
);


const worldSnapshot = await runLuau(`
local model = Instance.new("Model")
model.Name = "Building"
model.Parent = workspace
local part = Instance.new("Part")
part.Name = "Wall"
part.Size = Vector3.new(8, 5, 1)
part.Position = Vector3.new(0, 2.5, -4)
part.CFrame = CFrame.new(12, 3, 4)
assert(part.Position.X == 12 and part.Position.Y == 3 and part.Position.Z == 4)
part.Position = Vector3.new(0, 2.5, -4)
assert(part.CFrame.Position.Z == -4)
part.Color = Color3.fromRGB(20, 80, 160)
part.Anchored = true
part.Parent = model
local spawn = Instance.new("Part")
spawn.Name = "Spawn"
spawn.Parent = workspace
assert(part:IsA("BasePart"))
assert(model:FindFirstChild("Wall") == part)
`);
assert.equal(worldSnapshot.ok, true, worldSnapshot.error);
assert.equal(worldSnapshot.world.roots.length, 2);
assert.equal(worldSnapshot.world.roots[0].className, "Model");
assert.equal(worldSnapshot.world.roots[0].properties.Name, "Building");
assert.equal(worldSnapshot.world.roots[0].children[0].properties.Name, "Wall");
assert.equal(worldSnapshot.world.roots[0].children[0].properties.Size.Z, 1);
assert.equal(worldSnapshot.world.roots[0].children[0].properties.Anchored, true);
assert.equal(worldSnapshot.world.roots[1].properties.Name, "Spawn");
assert.equal(worldSnapshot.world.roots[1].properties.Size.X, 4);
