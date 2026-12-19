import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [plugin, page, client, guide] = await Promise.all([
  readFile(new URL("./FairwellStudioPlugin.lua", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../web/main.js", import.meta.url), "utf8"),
  readFile(new URL("../docs/STUDIO_BRIDGE.md", import.meta.url), "utf8")
]);

assert.match(plugin, /CreateToolbar\(["']Fairwell["']\)/);
assert.match(plugin, /CreateDockWidgetPluginGuiAsync/);
assert.match(plugin, /StarterPlayerScripts/);
assert.match(plugin, /Instance\.new\(["']LocalScript["']\)/);
assert.match(plugin, /ScriptEditorService/);
assert.match(plugin, /UpdateSourceAsync/);
assert.match(plugin, /OpenScriptDocumentAsync/);
assert.match(page, /id="copy-for-studio"/);
assert.match(client, /navigator\.clipboard\.writeText\(editor\.value\)/);
assert.ok(guide.includes("**Play**"));
assert.doesNotMatch(plugin, /\bloadstring\b|\bgetgenv\b|\bHttpGet\b|\bsyn\.request\b/);

console.log("Fairwell Studio bridge structure checks passed.");
