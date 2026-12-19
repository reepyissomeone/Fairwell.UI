import { renderPreview } from "./preview.mjs";

const editor = document.querySelector("#source-editor");
const runButton = document.querySelector("#run-script");
const status = document.querySelector("#runtime-status");
const output = document.querySelector("#output-log");
const stage = document.querySelector("#preview-stage");
const previewCount = document.querySelector("#preview-count");
const sourceCount = document.querySelector("#source-count");

const example = `local Players = game:GetService("Players")
local player = Players.LocalPlayer

local screen = Instance.new("ScreenGui")
screen.Name = "FairwellDemo"
screen.Parent = player.PlayerGui

local panel = Instance.new("Frame")
panel.Name = "Panel"
panel.Size = UDim2.new(0, 320, 0, 180)
panel.Position = UDim2.new(0.5, -160, 0.5, -90)
panel.BackgroundColor3 = Color3.fromRGB(10, 24, 48)
panel.Parent = screen

local title = Instance.new("TextLabel")
title.Name = "Title"
title.Text = "Fairwell Luau is running"
title.TextColor3 = Color3.fromRGB(220, 238, 255)
title.Size = UDim2.new(1, 0, 0, 40)
title.Parent = panel

local button = Instance.new("TextButton")
button.Name = "Action"
button.Text = "Preview button"
button.Position = UDim2.new(0, 16, 0, 70)
button.Size = UDim2.new(0, 180, 0, 36)
button.Parent = panel

print("Created", screen.Name, "with", #panel:GetChildren(), "children")
return player.Name, panel.Name
`;

editor.value = example;
function updateCount() { sourceCount.textContent = `${editor.value.length.toLocaleString()} chars`; }
updateCount();
editor.addEventListener("input", updateCount);

function appendOutput(lines) {
  output.textContent = lines.length ? lines.join("\n") : "(no output)";
}
function setStatus(text, kind = "") {
  status.textContent = text;
  status.className = `status-pill ${kind}`.trim();
}

runButton.addEventListener("click", () => {
  if (runButton.disabled) return;
  const source = editor.value;
  runButton.disabled = true;
  setStatus("Running…", "busy");
  output.textContent = "Starting isolated Luau worker…";
  const worker = new Worker(new URL("./luau-worker.mjs", import.meta.url), { type: "module" });
  let settled = false;
  const finish = (result) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    worker.terminate();
    runButton.disabled = false;
    setStatus(result.ok ? "Run complete" : result.timedOut ? "Timed out" : "Runtime error", result.ok ? "" : "error");
    appendOutput([
      ...(result.output ?? []),
      ...(result.values?.length ? [`[return] ${result.values.map(String).join(", ")}`] : []),
      ...(result.error ? [`[error] ${result.error}`] : []),
      `[Fairwell] ${result.durationMs ?? 0} ms`,
      ...(result.truncated ? ["[Fairwell] Output truncated"] : [])
    ]);
    const count = renderPreview(result.preview, stage);
    previewCount.textContent = count ? `${count} root objects` : "No UI yet";
  };
  const started = performance.now();
  const timer = setTimeout(() => finish({
    ok: false, timedOut: true, error: "Execution exceeded 2500 ms; worker terminated.",
    output: [], values: [], preview: { roots: [] }, durationMs: Math.round(performance.now() - started)
  }), 2500);
  worker.addEventListener("message", event => finish({
    ...event.data, durationMs: Math.round(performance.now() - started)
  }), { once: true });
  worker.addEventListener("error", event => finish({
    ok: false, error: event.message, output: [], values: [], preview: { roots: [] },
    durationMs: Math.round(performance.now() - started)
  }), { once: true });
  worker.postMessage({ source, maxOutputBytes: 65536 });
});

document.querySelector("#load-example").addEventListener("click", () => {
  editor.value = example;
  updateCount();
});
document.querySelector("#clear-output").addEventListener("click", () => {
  output.textContent = "";
});
document.querySelector("#copy-output").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(output.textContent);
    setStatus("Output copied");
  } catch {
    setStatus("Copy unavailable", "error");
  }
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(new URL("../sw.js", import.meta.url)).catch(() => {
      setStatus("Offline install unavailable");
    });
  });
}
