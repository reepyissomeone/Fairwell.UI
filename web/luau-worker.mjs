// luau-web 1.5.1 ships its browser WASM host with a guard that rejects
// WorkerGlobalScope, even though its WEB host branch only needs fetch and has
// no DOM dependency. Adapt the worker globals before importing the package so
// it selects that browser host branch while execution remains worker-isolated.
const workerGlobal = globalThis;
if (typeof workerGlobal.window === "undefined") {
  workerGlobal.window = workerGlobal;
}
try {
  Object.defineProperty(workerGlobal, "WorkerGlobalScope", {
    configurable: true,
    value: undefined
  });
} catch {
  throw new Error("Unable to configure the Luau WebAssembly host for worker execution.");
}

const { LuauState } = await import("luau-web");
import shimSource from "../runtime/luau/roblox-shim.luau?raw";

self.addEventListener("message", async (event) => {
  const { source, maxOutputBytes = 65536 } = event.data ?? {};
  const output = [];
  let outputBytes = 0;
  let truncated = false;
  const writeOutput = (values) => {
    const line = values.map(value => typeof value === "string" ? value : String(value)).join("\t");
    const bytes = new TextEncoder().encode(line + "\n");
    const remaining = maxOutputBytes - outputBytes;
    if (remaining <= 0) { truncated = true; return; }
    if (bytes.length > remaining) {
      output.push(new TextDecoder().decode(bytes.slice(0, remaining)));
      outputBytes += remaining;
      truncated = true;
    } else {
      output.push(line);
      outputBytes += bytes.length;
    }
  };

  try {
    const state = await LuauState.createAsync({
      print: (...values) => writeOutput(values),
      warn: (...values) => writeOutput(["[WARN]", ...values])
    });
    const bootstrap = state.loadstring(shimSource, "@FairwellRobloxCompat", true);
    await bootstrap();

    // Tell the host that WASM initialization and the compatibility bootstrap
    // are complete. The host now starts the separate script execution deadline.
    self.postMessage({ type: "ready" });

    const chunk = state.loadstring(source, "FairwellWebScript", true);
    if (typeof chunk !== "function") throw new Error(String(chunk));
    const values = await chunk();
    const snapshotChunk = state.loadstring("return __fairwellSnapshot()", "@FairwellSnapshot", true);
    const snapshotValues = await snapshotChunk();
    const preview = JSON.parse(snapshotValues[0]);
    self.postMessage({ ok: true, output, values, preview, truncated });
    state.destroy();
  } catch (error) {
    self.postMessage({
      ok: false, output, values: [], preview: { roots: [] }, truncated,
      error: error instanceof Error ? error.message : String(error)
    });
  }
});
