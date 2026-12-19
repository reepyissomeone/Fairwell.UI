import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { injectFairwellSources } from "./inject-place-scripts.mjs";

const [runtime, example, guide] = await Promise.all([
  readFile(new URL("./FairwellUI.luau", import.meta.url), "utf8"),
  readFile(new URL("./examples/BasicMobileDemo.client.luau", import.meta.url), "utf8"),
  readFile(new URL("../docs/ROBLOX_MOBILE_WORKFLOW.md", import.meta.url), "utf8")
]);

const fixture = `<?xml version="1.0" encoding="utf-8"?>
<roblox version="4">
  <Item class="DataModel" referent="RBX0">
    <Properties><string name="Name">Game</string></Properties>
    <Item class="ReplicatedStorage" referent="RBX1">
      <Properties><string name="Name">ReplicatedStorage</string></Properties>
      <Item class="ModuleScript" referent="RBX2">
        <Properties><string name="Name">FairwellUI</string><ProtectedString name="Source"><![CDATA[old module]]></ProtectedString></Properties>
      </Item>
    </Item>
    <Item class="StarterPlayer" referent="RBX3">
      <Properties><string name="Name">StarterPlayer</string></Properties>
      <Item class="StarterPlayerScripts" referent="RBX4">
        <Properties><string name="Name">StarterPlayerScripts</string></Properties>
        <Item class="LocalScript" referent="RBX5">
          <Properties><string name="Name">FairwellClient</string><ProtectedString name="Source"><![CDATA[old client]]></ProtectedString></Properties>
        </Item>
      </Item>
    </Item>
  </Item>
</roblox>`;

const result = injectFairwellSources(fixture, runtime, example);
assert.ok(result.includes(runtime.trim()));
assert.ok(result.includes(example.trim()));
assert.ok(!result.includes("old module"));
assert.ok(!result.includes("old client"));
assert.ok(result.includes('name="Name">ReplicatedStorage</string>'));
assert.throws(
  () => injectFairwellSources(fixture.replace('<string name="Name">FairwellUI</string>', '<string name="Name">OtherModule</string>'), runtime, example),
  /Expected exactly one ModuleScript/
);
assert.match(guide, /inject/i);
console.log("Fairwell place source injection tests passed.");
