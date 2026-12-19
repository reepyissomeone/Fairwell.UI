import shimSource from "../runtime/luau/roblox-shim.luau?raw";
import { serializeWorld } from "../runtime/world/snapshot.mjs";

self.addEventListener("message", async (event) => {
  const { source, maxOutputBytes = 65536, inputCapabilities = {} } = event.data ?? {};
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

  let state;
  try {
    // luau-web's browser WASM host rejects WorkerGlobalScope, although its
    // WEB branch uses fetch and has no DOM dependency. Adapt the globals before
    // importing the package so it selects that browser host branch.
    const workerGlobal = globalThis;
    if (typeof workerGlobal.window === "undefined") {
      workerGlobal.window = workerGlobal;
    }
    Object.defineProperty(workerGlobal, "WorkerGlobalScope", {
      configurable: true,
      value: undefined
    });

    // Force Asyncify during luau-web feature detection. Its JSPI build has a
    // known protected-call inconsistency in current upstream releases.
    const originalWebAssembly = globalThis.WebAssembly;
    const asyncifyWebAssembly = new Proxy(originalWebAssembly, {
      has(target, property) {
        if (property === "Suspending" || property === "promising") return false;
        return Reflect.has(target, property);
      },
      get(target, property) {
        const value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      }
    });

    self.postMessage({ type: "stage", stage: "loading Luau WebAssembly module" });
    let LuauState;
    try {
      globalThis.WebAssembly = asyncifyWebAssembly;
      ({ LuauState } = await import("luau-web"));
    } finally {
      globalThis.WebAssembly = originalWebAssembly;
    }

    self.postMessage({ type: "stage", stage: "creating Luau state" });
    state = await LuauState.createAsync({
      print: (...values) => writeOutput(values),
      warn: (...values) => writeOutput(["[WARN]", ...values])
    });
    self.postMessage({ type: "stage", stage: "loading Roblox compatibility shim" });
    const bootstrap = state.loadstring(shimSource, "@FairwellRobloxCompat", true);
    await bootstrap(
      inputCapabilities.TouchEnabled === true,
      inputCapabilities.KeyboardEnabled !== false,
      inputCapabilities.MouseEnabled !== false
    );

    // The host starts the user-script execution deadline only after this signal.
    self.postMessage({ type: "ready" });

    const chunk = state.loadstring(source, "FairwellWebScript", true);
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
    self.postMessage({ ok: true, output, values, preview, world, truncated });
  } catch (error) {
    self.postMessage({
      ok: false, output, values: [], preview: { roots: [] }, truncated,
      error: error instanceof Error ? error.message : String(error)
    });
  } finally {
    if (state && !state.destroyed) state.destroy();
  }
});
