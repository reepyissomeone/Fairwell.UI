import assert from "node:assert/strict";
import { getCompletions, getEditorDiagnostics } from "./editor-service.mjs";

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
