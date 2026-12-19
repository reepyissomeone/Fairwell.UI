import assert from "node:assert/strict";
import { analyze } from "./index.mjs";
import { suggestMembers, suggestEnumItems, getMemberType, getMemberAccess, getClassAccess, resolveMember } from "./api-database.mjs";

const clientScript = `
local Players = game:GetService("Players")
local UIS = game:GetService("UserInputService")
local player = Players.LocalPlayer
UIS.InputBegan:Connect(function(input) end)
local touch = UIS.TouchEnabled
`;
const client = analyze(clientScript, { context: "client" });
assert.deepEqual(client.detectedServices, ["Players", "UserInputService"]);
assert.equal(client.summary.errors, 0);

const serverScript = `
local Players = game:GetService("Players")
local UIS = game:GetService("UserInputService")
local player = Players.LocalPlayer
UIS.InputBegan:Connect(function(input) end)
local touch = UIS.TouchEnabled
`;
const server = analyze(serverScript, { context: "server" });
assert.equal(server.summary.errors, 3);
assert.ok(server.diagnostics.every(d => d.code === "FWAPI001" || d.code === "FWAPI002"));

const runPhases = analyze(`
local RunService = game:GetService("RunService")
RunService.PreSimulation:Connect(function() end)
RunService.PreRender:Connect(function() end)
`, { context: "server" });
assert.equal(runPhases.summary.errors, 1);
assert.equal(runPhases.diagnostics[0].code, "FWAPI003");

const oldFrameEvents = analyze(`
local RunService = game:GetService("RunService")
RunService.RenderStepped:Connect(function() end)
RunService.Stepped:Connect(function() end)
`);
assert.equal(oldFrameEvents.summary.warnings, 2);
assert.ok(oldFrameEvents.diagnostics.every(d => d.code === "FWAPI008"));

const unsafe = analyze(`
local env = getgenv()
local object = Instance.new("Tween")
`, { context: "client" });
assert.equal(unsafe.summary.errors, 2);
assert.ok(unsafe.diagnostics.some(d => d.code === "FWAPI100"));
assert.ok(unsafe.diagnostics.some(d => d.code === "FWAPI006"));

const remote = analyze(`
local Remote = Instance.new("RemoteEvent")
Remote:FireServer(function() return true end)
`);
assert.equal(remote.summary.warnings, 1);
assert.equal(remote.diagnostics[0].code, "FWAPI005");

const remoteString = analyze(`
local Remote = Instance.new("RemoteEvent")
Remote:FireServer("function )")
`);
assert.equal(remoteString.summary.warnings, 0);

const cleanText = analyze(`
-- getgenv() and UserInputService are mentioned in a comment only.
local label = "Instance.new('Tween')"
`, { context: "server" });
assert.equal(cleanText.summary.total, 0);

const longStrings = analyze([
  "local text = [[",
  "getgenv()",
  "UserInputService.TouchEnabled",
  "]]",
  "--[=[ identifyexecutor() and saveinstance() ]=]",
  "local interpolated = `gethui()`"
].join("\n"), { context: "server" });
assert.equal(longStrings.summary.total, 0);

const guiTween = analyze(`
local panel = Instance.new("Frame")
panel:TweenPosition(UDim2.new(), Enum.EasingDirection.Out, Enum.EasingStyle.Quad, 1, true)
`);
assert.equal(guiTween.summary.warnings, 1);
assert.equal(guiTween.diagnostics[0].code, "FWAPI004");

const clientHttp = analyze(`
local Http = game:GetService("HttpService")
Http:GetAsync("https://example.com")
`, { context: "client" });
assert.equal(clientHttp.summary.errors, 1);
assert.equal(clientHttp.diagnostics[0].code, "FWAPI007");

const serverHttp = analyze(`
local Http = game:GetService("HttpService")
Http:GetAsync("https://example.com")
`, { context: "server" });
assert.equal(serverHttp.summary.errors, 0);

const pluginContext = analyze(`
local Input = game:GetService("UserInputService")
Input.InputBegan:Connect(function() end)
`, { context: "plugin" });
assert.equal(pluginContext.summary.errors, 1);


const databaseKnownMembers = analyze(`
local panel = Instance.new("Frame")
panel.Visible = true
panel.Name = "Main"
`);
assert.equal(databaseKnownMembers.summary.errors, 0);
assert.equal(databaseKnownMembers.detectedClasses.includes("Frame"), true);
assert.equal(databaseKnownMembers.apiSnapshot.classes, 983);

const databaseUnknownMember = analyze(`
local panel = Instance.new("TextLabel")
panel.NotARealRobloxMember = true
`);
assert.equal(databaseUnknownMember.diagnostics.filter(d => d.code === "FWAPI101").length, 1);
assert.equal(databaseUnknownMember.diagnostics[0].className, "TextLabel");

const databaseUnknownClass = analyze(`
local panel = Instance.new("FairwellImaginaryClass")
`);
assert.equal(databaseUnknownClass.diagnostics.filter(d => d.code === "FWAPI104").length, 1);

const inheritedMember = analyze(`
local panel = Instance.new("Frame")
panel.AnchorPoint = Vector2.new(0.5, 0.5)
`);
assert.equal(inheritedMember.diagnostics.filter(d => d.code === "FWAPI101").length, 0);

const annotatedType = analyze(`
local frame: Frame = Instance.new("Frame")
frame.NotARealProperty = true
`);
assert.equal(annotatedType.diagnostics.filter(d => d.code === "FWAPI101").length, 1);
assert.ok(annotatedType.detectedClasses.includes("Frame"));

const inferredPropertyType = analyze(`
local Players = game:GetService("Players")
local player = Players.LocalPlayer
player.NotARealPlayerMember = true
`);
assert.equal(inferredPropertyType.diagnostics.filter(d => d.code === "FWAPI101").length, 1);
assert.equal(inferredPropertyType.diagnostics.find(d => d.code === "FWAPI101").className, "Player");
assert.ok(inferredPropertyType.detectedClasses.includes("Player"));

const autocompleteMembers = suggestMembers("Frame", "an");
assert.ok(autocompleteMembers.some(item => item.name === "AnchorPoint"));
assert.ok(autocompleteMembers.some(item => item.name === "AnchorPoint" && item.valueType?.Name === "Vector2"));

const autocompleteEnums = suggestEnumItems("UserInputType", "Mouse");
assert.ok(autocompleteEnums.some(item => item.Name === "MouseButton1"));
assert.equal(getMemberType("Players", "LocalPlayer")?.Name, "Player");


const missingArguments = analyze(`
local TweenService = game:GetService("TweenService")
local frame = Instance.new("Frame")
TweenService:Create(frame)
`);
assert.equal(missingArguments.diagnostics.filter(d => d.code === "FWAPI105").length, 1);

const wrongLiteralArgument = analyze(`
local Players = game:GetService("Players")
Players:GetUserIdFromNameAsync(123)
`);
assert.equal(wrongLiteralArgument.diagnostics.filter(d => d.code === "FWAPI106").length, 1);
assert.equal(wrongLiteralArgument.diagnostics.find(d => d.code === "FWAPI106").expectedType, "string");

const correctLiteralArgument = analyze(`
local Players = game:GetService("Players")
Players:GetUserIdFromNameAsync("Fairwell")
`);
assert.equal(correctLiteralArgument.diagnostics.filter(d => d.code === "FWAPI106").length, 0);


const notReplicatedClass = analyze(`
local camera = Instance.new("Camera")
`);
assert.equal(notReplicatedClass.diagnostics.filter(d => d.code === "FWAPI104").length, 0);

const nonCreatableClass = analyze(`
local image = Instance.new("EditableImage")
`);
assert.equal(nonCreatableClass.diagnostics.filter(d => d.code === "FWAPI104").length, 1);


const inferredMethodReturn = analyze(`
local TweenService = game:GetService("TweenService")
local frame = Instance.new("Frame")
local tween = TweenService:Create(frame, TweenInfo.new(1), {})
tween.NotARealTweenMember = true
`);
assert.equal(inferredMethodReturn.diagnostics.filter(d => d.code === "FWAPI101").length, 1);
assert.equal(inferredMethodReturn.diagnostics.find(d => d.code === "FWAPI101").className, "Tween");

const blockedByScriptability = getMemberAccess({
  Name: "InternalFlag",
  MemberType: "Property",
  IsScriptable: false,
  Security: { Read: "None", Write: "None" }
}, "client");
assert.equal(blockedByScriptability.allowed, false);
assert.match(blockedByScriptability.reason, /non-scriptable/);

const ephemeralApi = getMemberAccess({
  Name: "TemporaryMethod",
  MemberType: "Function",
  IsScriptable: true,
  ReleaseState: "Ephemeral",
  ReplacedWith: "ReplacementMethod"
}, "client");
assert.equal(ephemeralApi.allowed, true);
assert.equal(ephemeralApi.releaseState, "Ephemeral");
assert.equal(ephemeralApi.replacedWith, "ReplacementMethod");

const nonCreatableMetadata = getClassAccess("EditableImage");
assert.equal(nonCreatableMetadata.allowed, false);
const branchMethod = resolveMember("BranchService", "ArchiveBranchAsync");
assert.equal(branchMethod?.ReleaseState, "Ephemeral");
const ephemeralDiagnostic = analyze(`
local BranchService = game:GetService("BranchService")
BranchService:ArchiveBranchAsync(123)
`);
assert.ok(ephemeralDiagnostic.diagnostics.some(d => d.code === "FWAPI108"));


console.log("Fairwell API compatibility engine tests passed.");

const wrongClassArgument = analyze(`
local Players = game:GetService("Players")
local frame = Instance.new("Frame")
Players:GetPlayerFromCharacter(frame)
`);
assert.equal(wrongClassArgument.diagnostics.filter(d => d.code === "FWAPI107").length, 1);
assert.equal(wrongClassArgument.diagnostics.find(d => d.code === "FWAPI107").expectedType, "Model");
assert.equal(wrongClassArgument.diagnostics.find(d => d.code === "FWAPI107").actualType, "Frame");

const correctSubclassArgument = analyze(`
local Players = game:GetService("Players")
local model = Instance.new("Model")
Players:GetPlayerFromCharacter(model)
`);
assert.equal(correctSubclassArgument.diagnostics.filter(d => d.code === "FWAPI107").length, 0);

const inheritedClassArgument = analyze(`
local CollectionService = game:GetService("CollectionService")
local frame = Instance.new("Frame")
CollectionService:AddTag(frame, "managed")
`);
assert.equal(inheritedClassArgument.diagnostics.filter(d => d.code === "FWAPI107").length, 0);

const returnedClassArgument = analyze(`
local Players = game:GetService("Players")
local CollectionService = game:GetService("CollectionService")
local model = Instance.new("Model")
local player = Players:GetPlayerFromCharacter(model)
CollectionService:AddTag(player, "managed")
`);
assert.equal(returnedClassArgument.diagnostics.filter(d => d.code === "FWAPI107").length, 0);
