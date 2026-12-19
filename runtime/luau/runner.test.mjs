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
