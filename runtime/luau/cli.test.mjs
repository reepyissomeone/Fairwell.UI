import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = await mkdtemp(join(tmpdir(), "fairwell-luau-"));
const script = join(directory, "cli-test.luau");
try {
  await writeFile(script, 'print("CLI works")\\nreturn 42', "utf8");
  const run = spawnSync(process.execPath, ["runtime/luau/cli.mjs", script], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /CLI works/);
  assert.match(run.stdout, /42/);

  const json = spawnSync(process.execPath, ["runtime/luau/cli.mjs", script, "--json"], { encoding: "utf8" });
  assert.equal(json.status, 0, json.stderr);
  const result = JSON.parse(json.stdout);
  assert.equal(result.ok, true);
  assert.deepEqual(result.values, [42]);

  const invalid = spawnSync(process.execPath, ["runtime/luau/cli.mjs"], { encoding: "utf8" });
  assert.equal(invalid.status, 2);
} finally {
  await rm(directory, { recursive: true, force: true });
}

console.log("Fairwell Luau CLI tests passed.");
