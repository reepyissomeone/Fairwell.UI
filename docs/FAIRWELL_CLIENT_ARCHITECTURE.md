# Fairwell Client Architecture

## Goal

Fairwell is a standalone Luau development client: an editor, API-aware diagnostics surface, isolated script runner, and Roblox-style UI preview. It is not an executor for the official Roblox game client.

## Current layers

1. **Luau execution** — runtime/luau/runner.mjs starts one worker per run. The worker loads the WebAssembly Luau VM, captures output, returns values, and is terminated after a bounded wall-clock timeout.
2. **API knowledge** — tools/api-compat/ and data/roblox-*.json provide metadata for completions, hover, signature help, and static diagnostics. Metadata alone never implies runtime support.
3. **World simulation** — runtime/world/ bounds Workspace snapshots; the compatibility shim supplies Model, Part, and MeshPart objects. web/world-preview.mjs renders Part boxes in a WebGL scene with local orbit/zoom controls.
4. **UI simulation** — runtime/ui/ contains GUI tree and geometry/layout primitives; web/preview.mjs renders the existing ScreenGui preview separately.
5. **Studio bridge (future)** — a separately installed Roblox Studio plugin can exchange source, diagnostics, and explicitly requested test data through supported Studio/plugin interfaces. This bridge must be opt-in and documented.

## Execution contract

- Each execution receives a fresh worker and fresh Luau state.
- The initial host environment exposes only output callbacks. It does not expose Node.js globals, filesystem, process control, network access, browser objects, or arbitrary JavaScript interop.
- Wall-clock execution is bounded and the worker is terminated on timeout.
- Captured output is bounded; oversized output is truncated and marked.
- Syntax and runtime errors are returned as structured results.
- The runner loads a deliberately small Luau compatibility shim. It models a limited Instance tree, selected GUI classes, Model/Part/MeshPart world objects, signals, basic datatypes/enums, a few services, and immediate TweenService property application. Workspace world snapshots are bounded and JSON-safe. The WebGL renderer draws basic Part geometry and supports local camera orbit/zoom. This is a deterministic preview model, not full Roblox behavior: task scheduling, physics, networking, replication, real Roblox input, and most engine APIs are not implemented. The API catalogue is not treated as executable support.

## Compatibility labels

Every future API entry exposed by the client must be classified separately:
- **Implemented** — behavior exists in Fairwell and has passing runtime tests.
- **Studio-only** — requires a real Studio/plugin host.
- **Server-only / client-only** — valid only in the corresponding Roblox execution context.
- **Metadata-only** — documented by the API database but not implemented in Fairwell.
- **Unknown** — insufficient evidence to classify.

Do not silently stub unsupported methods as successful no-ops. Unsupported calls should produce a clear diagnostic.

## Explicit boundary

Fairwell will not inject into, modify, inspect private memory of, or bypass protections in the official Roblox client. It will not implement anti-cheat evasion or unauthorized remote execution. Supported integration is through Roblox Studio plugins and documented Roblox APIs.

## Next implementation milestones

1. Complete the base Luau runner and test harness. **In progress.**
2. Extend the Roblox compatibility package (Instance tree, signals, datatypes, enums, selected services, and spatial objects) with conformance tests. **Initial Workspace/Model/Part snapshot support implemented.**
3. Connect editor diagnostics and API metadata to the compatibility package without conflating metadata with runtime support.
4. Extend the world renderer with physics and character simulation, and continue improving the GUI tree into a deterministic renderer and preview surface.
5. Build the responsive web client shell: editor, output, diagnostics, API explorer, and preview panes. **Initial desktop and narrow-screen shell implemented; mobile interaction and device validation remain in progress.**
6. Add an opt-in Studio plugin bridge using supported plugin APIs and a documented message schema.

## Running

Requires Node.js 20 or newer.

```sh
npm install
npm run test:luau
```
