import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [runtime, example, guide, readme] = await Promise.all([
  readFile(new URL("./FairwellUI.luau", import.meta.url), "utf8"),
  readFile(new URL("./examples/BasicMobileDemo.client.luau", import.meta.url), "utf8"),
  readFile(new URL("../docs/ROBLOX_MOBILE_WORKFLOW.md", import.meta.url), "utf8"),
  readFile(new URL("../README.md", import.meta.url), "utf8")
]);

for (const api of ["function Fairwell.new", "function Fairwell:Frame", "function Fairwell:Text", "function Fairwell:Button", "function Fairwell:Destroy", "function Fairwell:SetTheme"]) {
  assert.ok(runtime.includes(api), `Missing public runtime API: ${api}`);
}
assert.match(runtime, /Players\.LocalPlayer/);
assert.match(runtime, /Instance\.new\(["']ScreenGui["']\)/);
assert.match(runtime, /button\.Activated:Connect/);
assert.match(example, /ReplicatedStorage:WaitForChild\(["']FairwellUI["']\)/);
assert.match(example, /OnActivated\s*=/);
assert.match(guide, /Roblox Android app/);
assert.match(guide, /cannot install Studio plugins/);
assert.match(readme, /ROBLOX_MOBILE_WORKFLOW\.md/);
assert.doesNotMatch(runtime, /\bloadstring\b|\bgetgenv\b|\bHttpGet\b|\bgetrawmetatable\b/);

console.log("Fairwell Roblox runtime structure checks passed.");
