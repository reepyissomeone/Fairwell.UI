import { renderPreview } from "./preview.mjs";
import { collectWorldParts, renderWorld } from "./world-preview.mjs";
import { createWorldPhysics } from "../runtime/world/physics.mjs";

const editor = document.querySelector("#source-editor");
const lineNumbers = document.querySelector("#line-numbers");
const runButton = document.querySelector("#run-script");
const status = document.querySelector("#runtime-status");
const output = document.querySelector("#output-log");
const stage = document.querySelector("#preview-stage");
const worldCanvas = document.querySelector("#world-canvas");
const worldEmpty = document.querySelector("#world-empty");
const worldCount = document.querySelector("#world-count");
const worldModeTab = document.querySelector("#world-mode-tab");
const uiModeTab = document.querySelector("#ui-mode-tab");
const physicsToggle = document.querySelector("#physics-toggle");
let worldRenderer = null;
let physicsFrame = 0;
let worldPhysics = null;
let physicsPaused = false;
let latestPreview = { roots: [] };
const previewCount = document.querySelector("#preview-count");
const sourceCount = document.querySelector("#source-count");
const fileInput = document.querySelector("#file-input");
const filenameLabel = document.querySelector("#script-filename");
let currentFilename = "main.luau";

const workspaceTabs = [...document.querySelectorAll("[data-workspace-panel]")];
const workspacePanels = {
  editor: document.querySelector("#editor-panel"),
  preview: document.querySelector("#preview-panel"),
  output: document.querySelector("#output-panel")
};
function activateWorkspaceTab(tab, moveFocus = false) {
  const selected = tab.dataset.workspacePanel;
  for (const candidate of workspaceTabs) {
    const active = candidate === tab;
    candidate.setAttribute("aria-selected", String(active));
    candidate.tabIndex = active ? 0 : -1;
  }
  for (const [name, panel] of Object.entries(workspacePanels)) {
    panel.classList.toggle("is-active", name === selected);
  }
  if (moveFocus) tab.focus();
}
for (const tab of workspaceTabs) {
  tab.addEventListener("click", () => activateWorkspaceTab(tab));
  tab.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const current = workspaceTabs.indexOf(tab);
    const next = event.key === "Home" ? 0
      : event.key === "End" ? workspaceTabs.length - 1
      : (current + (event.key === "ArrowRight" ? 1 : -1) + workspaceTabs.length) % workspaceTabs.length;
    activateWorkspaceTab(workspaceTabs[next], true);
  });
}

function activatePreviewMode(mode) {
  const worldActive = mode === "world";
  worldModeTab.setAttribute("aria-selected", String(worldActive));
  uiModeTab.setAttribute("aria-selected", String(!worldActive));
  document.querySelector("#world-stage").classList.toggle("is-active", worldActive);
  stage.classList.toggle("is-active", !worldActive);
  if (worldActive) worldRenderer?.render();
  else {
    const count = renderPreview(latestPreview, stage);
    previewCount.textContent = count ? `${count} UI roots` : "No UI yet";
  }
}
worldModeTab.addEventListener("click", () => activatePreviewMode("world"));
uiModeTab.addEventListener("click", () => activatePreviewMode("ui"));
physicsToggle.addEventListener("click", () => {
  physicsPaused = !physicsPaused;
  physicsToggle.textContent = physicsPaused ? "Resume physics" : "Pause physics";
  physicsToggle.setAttribute("aria-pressed", String(physicsPaused));
});

const example = `local Players = game:GetService("Players")
local player = Players.LocalPlayer
local world = game:GetService("Workspace")

-- Build a small 3D scene in Workspace.
local platform = Instance.new("Part")
platform.Name = "Platform"
platform.Size = Vector3.new(24, 1, 24)
platform.Position = Vector3.new(0, -0.5, 0)
platform.Color = Color3.fromRGB(18, 40, 72)
platform.Anchored = true
platform.Parent = world

local blueBlock = Instance.new("Part")
blueBlock.Name = "BlueBlock"
blueBlock.Size = Vector3.new(4, 4, 4)
blueBlock.Position = Vector3.new(-4, 2, 0)
blueBlock.Color = Color3.fromRGB(35, 145, 235)
blueBlock.Anchored = true
blueBlock.Parent = world

local lightBlock = Instance.new("Part")
lightBlock.Name = "LightBlock"
lightBlock.Size = Vector3.new(3, 6, 3)
lightBlock.Position = Vector3.new(4, 3, 0)
lightBlock.Color = Color3.fromRGB(95, 190, 255)
lightBlock.Transparency = 0.15
lightBlock.Anchored = true
lightBlock.Parent = world

-- This block is intentionally unanchored so Play demonstrates gravity.
local fallingBlock = Instance.new("Part")
fallingBlock.Name = "FallingBlock"
fallingBlock.Size = Vector3.new(2, 2, 2)
fallingBlock.Position = Vector3.new(0, 10, 5)
fallingBlock.Color = Color3.fromRGB(255, 190, 75)
fallingBlock.Anchored = false
fallingBlock.Parent = world

local screen = Instance.new("ScreenGui")
screen.Name = "FairwellDemo"
screen.Parent = player.PlayerGui

local panel = Instance.new("Frame")
panel.Name = "Panel"
panel.Size = UDim2.new(0, 320, 0, 180)
panel.Position = UDim2.new(0.5, -160, 0.5, -90)
panel.BackgroundColor3 = Color3.fromRGB(10, 24, 48)
panel.Parent = screen

local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 8)
layout.HorizontalAlignment = Enum.HorizontalAlignment.Center
layout.Parent = panel

local title = Instance.new("TextLabel")
title.Name = "Title"
title.Text = "Fairwell Luau is running"
title.TextColor3 = Color3.fromRGB(220, 238, 255)
title.Size = UDim2.new(1, 0, 0, 40)
title.Parent = panel

local button = Instance.new("TextButton")
button.Name = "Action"
button.Text = "Preview button"
button.Size = UDim2.new(0, 180, 0, 36)
button.Parent = panel

print("Created", screen.Name, "with", #panel:GetChildren(), "children and 4 world parts")
return player.Name, panel.Name
`;

editor.value = example;
function updateCount() {
  sourceCount.textContent = `${editor.value.length.toLocaleString()} chars`;
  const lineCount = editor.value.split("\n").length;
  lineNumbers.textContent = Array.from({ length: lineCount }, (_, index) => index + 1).join("\n");
  lineNumbers.scrollTop = editor.scrollTop;
}
updateCount();
editor.addEventListener("input", updateCount);
editor.addEventListener("scroll", () => { lineNumbers.scrollTop = editor.scrollTop; });

function insertAtSelection(value, selectInside = false) {
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  editor.setRangeText(value, start, end, "end");
  if (selectInside) editor.setSelectionRange(start + 1, start + value.length - 1);
  updateCount();
  editor.focus();
}

document.querySelectorAll("[data-editor-insert]").forEach(button => {
  button.addEventListener("click", () => insertAtSelection(button.dataset.editorInsert));
});
document.querySelectorAll("[data-editor-pair]").forEach(button => {
  button.addEventListener("click", () => insertAtSelection(button.dataset.editorPair, true));
});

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
  if (new TextEncoder().encode(source).length > 1_000_000) {
    setStatus("Script is over 1 MB", "error");
    output.textContent = "This preview client accepts scripts up to 1 MB per run.";
    return;
  }
  runButton.disabled = true;
  setStatus("Starting runtime…", "busy");
  output.textContent = "Initializing isolated Luau WebAssembly runtime…";
  const worker = new Worker(new URL("./luau-worker.mjs", import.meta.url), { type: "module" });
  let settled = false;
  let timer;
  let startupStage = "worker module loading";
  const started = performance.now();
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
    latestPreview = result.preview ?? { roots: [] };
    const count = renderPreview(latestPreview, stage);
    previewCount.textContent = count ? `${count} UI roots` : "No UI yet";
    const worldSnapshot = result.world ?? { roots: [] };
    if (physicsFrame) cancelAnimationFrame(physicsFrame);
    physicsFrame = 0;
    worldPhysics = null;
    physicsPaused = false;
    physicsToggle.disabled = true;
    physicsToggle.textContent = "Pause physics";
    physicsToggle.setAttribute("aria-pressed", "false");
    worldRenderer?.dispose();
    worldRenderer = null;
    let partCount = 0;
    try {
      partCount = collectWorldParts(worldSnapshot).length;
      worldCount.textContent = `${partCount} world parts`;
      worldEmpty.hidden = partCount > 0;
    } catch (error) {
      worldCount.textContent = "World snapshot invalid";
      worldEmpty.hidden = false;
      worldEmpty.querySelector("strong").textContent = "World snapshot unavailable";
      worldEmpty.querySelector("span").textContent = error instanceof Error ? error.message : String(error);
    }
    try {
      worldRenderer = renderWorld(worldSnapshot, worldCanvas);
      const initialParts = collectWorldParts(worldSnapshot);
      if (initialParts.some(part => !part.anchored)) {
        worldPhysics = createWorldPhysics(initialParts);
        physicsToggle.disabled = false;
        let previousFrame = 0;
        const animate = timestamp => {
          if (!worldPhysics || !worldRenderer) return;
          const delta = previousFrame ? Math.min((timestamp - previousFrame) / 1000, 0.1) : 0;
          previousFrame = timestamp;
          if (!physicsPaused) {
            worldPhysics.step(delta);
            worldRenderer.setRenderParts(worldPhysics.getParts());
          }
          physicsFrame = requestAnimationFrame(animate);
        };
        physicsFrame = requestAnimationFrame(animate);
      }
    } catch (error) {
      worldEmpty.hidden = false;
      worldEmpty.querySelector("strong").textContent = "3D preview unavailable";
      worldEmpty.querySelector("span").textContent = error instanceof Error ? error.message : String(error);
    }
  };

  // Runtime startup (module loading + WASM compilation + compatibility bootstrap)
  // is separate from the bounded time allowed for user script execution.
  timer = setTimeout(() => finish({
    ok: false, timedOut: true,
    error: `Luau runtime initialization exceeded 20000 ms during ${startupStage}; worker terminated.`,
    output: [], values: [], preview: { roots: [] },
    durationMs: Math.round(performance.now() - started)
  }), 20_000);

  worker.addEventListener("message", event => {
    if (event.data?.type === "stage") {
      startupStage = event.data.stage;
      output.textContent = `Initializing Luau runtime: ${startupStage}…`;
      return;
    }
    if (event.data?.type === "ready") {
      clearTimeout(timer);
      setStatus("Running…", "busy");
      output.textContent = "Luau runtime ready. Executing script…";
      timer = setTimeout(() => finish({
        ok: false, timedOut: true,
        error: "Script execution exceeded 2500 ms; worker terminated.",
        output: [], values: [], preview: { roots: [] },
        durationMs: Math.round(performance.now() - started)
      }), 2500);
      return;
    }
    finish({ ...event.data, durationMs: Math.round(performance.now() - started) });
  });
  worker.addEventListener("error", event => finish({
    ok: false, error: event.message, output: [], values: [], preview: { roots: [] },
    durationMs: Math.round(performance.now() - started)
  }));
  const mediaMatches = query => window.matchMedia?.(query).matches ?? false;
  const touchEnabled = navigator.maxTouchPoints > 0 || mediaMatches("(pointer: coarse)");
  const finePointer = mediaMatches("(any-pointer: fine)");
  const inputCapabilities = {
    TouchEnabled: touchEnabled,
    KeyboardEnabled: !touchEnabled || finePointer,
    MouseEnabled: finePointer
  };
  worker.postMessage({ source, maxOutputBytes: 65536, inputCapabilities });
});

document.querySelector("#load-example").addEventListener("click", () => {
  editor.value = example;
  currentFilename = "main.luau";
  filenameLabel.textContent = currentFilename;
  updateCount();
});
document.querySelector("#open-file").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  if (file.size > 1_000_000) {
    setStatus("File is over 1 MB", "error");
    return;
  }
  editor.value = await file.text();
  fileInput.value = "";
  currentFilename = file.name.endsWith(".luau") || file.name.endsWith(".lua") ? file.name : `${file.name}.luau`;
  filenameLabel.textContent = currentFilename;
  updateCount();
  setStatus("Script loaded");
});
document.querySelector("#save-file").addEventListener("click", () => {
  const blob = new Blob([editor.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = currentFilename.endsWith(".luau") || currentFilename.endsWith(".lua") ? currentFilename : `${currentFilename}.luau`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});
editor.addEventListener("keydown", event => {
  if (event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    if (event.shiftKey) {
      const lineStart = editor.value.lastIndexOf("\n", editor.selectionStart - 1) + 1;
      const indent = editor.value.slice(lineStart).match(/^ {1,4}/)?.[0] ?? "";
      if (indent) {
        editor.setRangeText("", lineStart, lineStart + indent.length, "preserve");
        updateCount();
      }
    } else {
      insertAtSelection("    ");
    }
    return;
  }
  if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    const lineStart = editor.value.lastIndexOf("\n", editor.selectionStart - 1) + 1;
    const beforeCursor = editor.value.slice(lineStart, editor.selectionStart);
    const trimmed = beforeCursor.trim();
    const indent = beforeCursor.match(/^\s*/)?.[0] ?? "";
    const closesBlock = /^(?:end|until)\b/.test(trimmed);
    const changesBranch = /^(?:else|elseif)\b/.test(trimmed);
    const baseIndent = closesBlock || changesBranch ? indent.slice(0, Math.max(0, indent.length - 4)) : indent;
    const opensBlock = /(?:\bthen|\bdo|\bfunction\b|\brepeat|\{)\s*$/.test(beforeCursor.trimEnd());
    insertAtSelection("\n" + baseIndent + (opensBlock || changesBranch ? "    " : ""));
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    runButton.click();
  }
});
document.querySelector("#clear-output").addEventListener("click", () => {
  output.textContent = "";
});
document.querySelector("#copy-for-studio").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(editor.value);
    setStatus("Copied for Studio");
  } catch {
    setStatus("Copy unavailable — use Save .luau", "error");
  }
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
