import { parentPort, workerData } from "node:worker_threads";
import { readFile } from "node:fs/promises";
import { LuauState } from "luau-web";
import { serializeWorld } from "../world/snapshot.mjs";

const output = [];
let outputBytes = 0;
let truncated = false;
const maxOutputBytes = workerData.maxOutputBytes;

function writeOutput(values) {
  const line = values.map((value) => {
    if (typeof value === "string") return value;
    if (value === null) return "nil";
    if (typeof value === "object") {
      try { return JSON.stringify(value); } catch { return String(value); }
    }
    return String(value);
  }).join("\t");
  const remaining = maxOutputBytes - outputBytes;
  if (remaining <= 0) { truncated = true; return; }
  const bytes = Buffer.from(line + "\n", "utf8");
  if (bytes.length > remaining) {
    output.push(bytes.subarray(0, remaining).toString("utf8"));
    outputBytes += remaining;
    truncated = true;
    return;
  }
  output.push(line);
  outputBytes += bytes.length;
}

try {
  const state = await LuauState.createAsync({
    print: (...values) => writeOutput(values),
    warn: (...values) => writeOutput(["[WARN]", ...values])
  });
  const shimSource = await readFile(new URL("./roblox-shim.luau", import.meta.url), "utf8");
  const bootstrap = state.loadstring(shimSource, "@FairwellRobloxCompat", true);
  await bootstrap(
    workerData.inputCapabilities.TouchEnabled,
    workerData.inputCapabilities.KeyboardEnabled,
    workerData.inputCapabilities.MouseEnabled
  );
  const chunk = state.loadstring(workerData.source, workerData.chunkName, true);
  if (typeof chunk !== "function") throw new Error(String(chunk));
  const values = await chunk();
  const snapshotChunk = state.loadstring("return __fairwellSnapshot()", "@FairwellSnapshot", true);
  const snapshotValues = await snapshotChunk();
  const preview = JSON.parse(snapshotValues[0]);
  const worldChunk = state.loadstring("return __fairwellWorldSnapshot()", "@FairwellWorldSnapshot", true);
  const worldValues = await worldChunk();
  const worldPayload = JSON.parse(worldValues[0]);
  const world = serializeWorld({ children: worldPayload.roots ?? [] });
    world.truncated = world.truncated || worldPayload.truncated === true;
  parentPort.postMessage({ ok: true, output, values: Array.isArray(values) ? values : [], preview, world, truncated });
} catch (error) {
  parentPort.postMessage({
    ok: false,
    output,
    values: [],
    truncated,
    error: error instanceof Error ? error.message : String(error)
  });
}
