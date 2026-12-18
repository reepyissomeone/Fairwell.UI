import assert from "node:assert/strict";
import { analyze } from "./index.mjs";

const clientScript = `
local Players = game:GetService("Players")
local UIS = game:GetService("UserInputService")
local player = Players.LocalPlayer
UIS.InputBegan:Connect(function(input) end)
`;
const client = analyze(clientScript, { context: "client" });
assert.deepEqual(client.detectedServices, ["Players", "UserInputService"]);
assert.equal(client.summary.errors, 0);

const serverScript = `
local Players = game:GetService("Players")
local UIS = game:GetService("UserInputService")
local player = Players.LocalPlayer
UIS.InputBegan:Connect(function(input) end)
`;
const server = analyze(serverScript, { context: "server" });
assert.equal(server.summary.errors, 3);

const unsafe = analyze(`
local env = getgenv()
local object = Instance.new("Tween")
`, { context: "client" });
assert.equal(unsafe.summary.errors, 2);
assert.ok(unsafe.diagnostics.some(d => d.code === "FWAPI100"));
assert.ok(unsafe.diagnostics.some(d => d.code === "FWAPI006"));

const remote = analyze(`
local Remote = game:GetService("ReplicatedStorage"):WaitForChild("Remote")
Remote:FireServer(function() return true end)
`);
assert.equal(remote.summary.warnings, 0); // No typed RemoteEvent binding: analyzer must not guess.
console.log("Fairwell API compatibility engine tests passed.");
