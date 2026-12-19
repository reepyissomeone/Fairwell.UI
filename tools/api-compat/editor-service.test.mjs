import assert from "node:assert/strict";
import { getCompletions, getEditorDiagnostics, getSignatureHelp, getHoverInfo } from "./editor-service.mjs";

const source = `
local Players = game:GetService("Players")
local player = Players.Local
`.trimEnd();
const completion = getCompletions(source);
assert.equal(completion.kind, "member");
assert.equal(completion.className, "Players");
assert.ok(completion.results.some(item => item.name === "LocalPlayer"));

const prefixCompletion = getCompletions(`
local panel = Instance.new("Frame")
panel.An
`.trimEnd());
assert.equal(prefixCompletion.className, "Frame");
assert.equal(prefixCompletion.prefix, "An");
assert.ok(prefixCompletion.results.some(item => item.name === "AnchorPoint"));

const chainedCompletion = getCompletions(`
local Players = game:GetService("Players")
local player = Players.LocalPlayer
player.
`.trimEnd());
assert.equal(chainedCompletion.className, "Player");
assert.ok(chainedCompletion.results.length > 0);


const methodCompletion = getCompletions(`
local Players = game:GetService("Players")
local player = Players.LocalPlayer
player:Ki
`.trimEnd());
assert.equal(methodCompletion.className, "Player");
assert.equal(methodCompletion.separator, ":");
assert.ok(methodCompletion.results.some(item => item.name === "Kick"));

const commentIsolation = getCompletions(`
-- local Players = game:GetService("Players")
Players.
`.trimEnd());
assert.equal(commentIsolation.className, null);


const stringCommentMarker = getCompletions(`
local note = "-- this is text, not a comment"
local Players = game:GetService("Players")
Players.Loc
`.trimEnd());
assert.equal(stringCommentMarker.className, "Players");
assert.ok(stringCommentMarker.results.some(item => item.name === "LocalPlayer"));


const scopedShadowing = getCompletions(`
local Players = game:GetService("Players")
local player = Players.LocalPlayer
do
  local player = Instance.new("Frame")
  player.An
end
player:Ki
`.trimEnd());
assert.equal(scopedShadowing.className, "Player");
assert.ok(scopedShadowing.results.some(item => item.name === "Kick"));

const scopedFrame = getCompletions(`
local Players = game:GetService("Players")
local player = Players.LocalPlayer
do
  local player = Instance.new("Frame")
  player.An
`.trimEnd());
assert.equal(scopedFrame.className, "Frame");
assert.ok(scopedFrame.results.some(item => item.name === "AnchorPoint"));

const unknownShadowing = getCompletions(`
local Players = game:GetService("Players")
local player = Players.LocalPlayer
do
  local player = nil
  player.
`.trimEnd());
assert.equal(unknownShadowing.className, null);

const typedParameter = getCompletions(`
local function inspect(player: Player)
  player:Ki
`.trimEnd());
assert.equal(typedParameter.className, "Player");
assert.ok(typedParameter.results.some(item => item.name === "Kick"));

const statementBoundary = getCompletions(`
local Players = game:GetService("Players")
local player = Players.LocalPlayer
local panel = Instance.new("Frame")
panel.An
`.trimEnd());
assert.equal(statementBoundary.className, "Frame");
assert.ok(statementBoundary.results.some(item => item.name === "AnchorPoint"));


const loopScope = getCompletions(`
for index = 1, 3 do
  local panel = Instance.new("Frame")
  panel.An
end
index.
`.trimEnd());
assert.equal(loopScope.className, null);

const loopBody = getCompletions(`
for index = 1, 3 do
  local panel = Instance.new("Frame")
  panel.An
`.trimEnd());
assert.equal(loopBody.className, "Frame");

const enumCompletion = getCompletions("local input = Enum.UserInputType.Mouse");
assert.equal(enumCompletion.kind, "enum");
assert.ok(enumCompletion.results.some(item => item.Name === "MouseButton1"));

assert.equal(getCompletions("-- Players.\n").kind, "none");
assert.equal(getCompletions('local text = "Players.').kind, "none");

const diagnostic = getEditorDiagnostics(`
local Players = game:GetService("Players")
Players.NotARealMember = true
`).diagnostics.find(item => item.code === "FWAPI101");
assert.ok(diagnostic);
assert.ok(diagnostic.range.start.offset >= 0);
assert.ok(diagnostic.range.end.offset > diagnostic.range.start.offset);
assert.equal(diagnostic.range.start.line, diagnostic.line);

console.log("Fairwell Luau editor-service tests passed.");

const signatureSource = `
local TweenService = game:GetService("TweenService")
TweenService:Create(Instance.new("Frame"), 
`.trimEnd();
const signature = getSignatureHelp(signatureSource);
assert.equal(signature.kind, "signature");
assert.equal(signature.className, "TweenService");
assert.equal(signature.member, "Create");
assert.equal(signature.activeParameter, 1);
assert.ok(signature.signature.label.includes("TweenService:Create("));
assert.equal(signature.signature.parameters[0].name, "instance");

const nestedSignature = getSignatureHelp(`
local TweenService = game:GetService("TweenService")
TweenService:Create(string.format("%s, %s", "a", "b"), 
`.trimEnd());
assert.equal(nestedSignature.activeParameter, 1);

assert.equal(getSignatureHelp("-- player:Kick(\n").kind, "none");

const hover = getHoverInfo(`
local Players = game:GetService("Players")
local player = Players.LocalPlayer
player.Character
`.trimEnd());
assert.equal(hover.kind, "hover");
assert.equal(hover.className, "Player");
assert.equal(hover.member, "Character");
assert.equal(hover.memberType, "Property");
assert.equal(hover.valueType.Name, "Model");

const methodHover = getHoverInfo(`
local Players = game:GetService("Players")
local player = Players.LocalPlayer
player.Kick
`.trimEnd());
assert.equal(methodHover.memberType, "Function");
assert.equal(methodHover.parameters[0].name, "message");
const multiReturnHover = getHoverInfo(`
local model: Model
model.GetBoundingBox
`.trimEnd());
assert.equal(multiReturnHover.returnTypes.length, 2);
assert.equal(multiReturnHover.returnTypes[1].Name, "Vector3");
assert.equal(multiReturnHover.apiDump2ReturnTypes[1].type, "Vector3");
const multiReturnSignature = getSignatureHelp(`
local model: Model
model:GetBoundingBox(
`.trimEnd());
assert.equal(multiReturnSignature.signature.returnType, "CFrame");
assert.equal(multiReturnSignature.signature.returnTypes.length, 2);
assert.equal(multiReturnSignature.signature.returnTypes[0].Name, "CFrame");
assert.equal(multiReturnSignature.signature.apiDump2ReturnTypes[0].type, "CoordinateFrame");
assert.equal(multiReturnSignature.signature.returnTypes[1].Name, "Vector3");

const smoothDampSignature = getSignatureHelp(`
local service = game:GetService("TweenService")
service:SmoothDamp(
`.trimEnd());
assert.equal(smoothDampSignature.signature.returnTypes.length, 2);
assert.equal(smoothDampSignature.signature.returnTypes[0].Name, "Variant");
assert.equal(smoothDampSignature.signature.returnTypes[1].Name, "Variant");
const ephemeralCompletion = getCompletions(`
local service: BranchService
service:Archive
`.trimEnd());
const archiveCompletion = ephemeralCompletion.results.find(item => item.name === "ArchiveBranchAsync");
assert.equal(archiveCompletion?.releaseState, "Ephemeral");

const ephemeralHover = getHoverInfo(`
local service: BranchService
service.ArchiveBranchAsync
`.trimEnd());
assert.equal(ephemeralHover.releaseState, "Ephemeral");
assert.ok(ephemeralHover.capabilities.includes("Assistant"));
assert.equal(ephemeralHover.isUserFacing, true);

const ephemeralSignature = getSignatureHelp(`
local service: BranchService
service:ArchiveBranchAsync(
`.trimEnd());
assert.equal(ephemeralSignature.signature.releaseState, "Ephemeral");

