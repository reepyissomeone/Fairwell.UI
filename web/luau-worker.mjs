import { LuauState } from "luau-web";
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
  } catch (error) {
    self.postMessage({
      ok: false, output, values: [], preview: { roots: [] }, truncated,
      error: error instanceof Error ? error.message : String(error)
    });
  }
});
