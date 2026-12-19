# Fairwell Simulator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Add a Roblox-compatible standalone world simulator to Fairwell.UI for desktop and Android browsers.

**Architecture:** Keep the isolated Luau worker and add a bounded world snapshot for Workspace objects. Render snapshots in a dedicated 3D viewport with responsive camera controls; preserve the current GUI preview as a separate layer.

**Tech Stack:** Existing JavaScript ES modules, Luau via pinned luau-web, browser WebGL, Vite, Node.js regression tests, and Playwright.

**Spec:** docs/superpowers/specs/2026-12-19-fairwell-simulator-design.md

## Global Constraints
- Preserve the isolated worker and current source/execution limits.
- Do not expose host filesystem, Node.js, process control, or arbitrary JavaScript interop to Luau.
- API metadata does not imply runtime implementation.
- Unsupported APIs must fail clearly rather than silently succeed.
- Keep Android browser workflow responsive and touch-operable.
- Do not connect to or modify the official Roblox client.

## Review Focus
- Empty Workspace and missing snapshot data render a useful empty state without throwing.
- Malformed or oversized world snapshots are rejected or safely bounded.
- Extreme part sizes, positions, transparency, and invalid numeric values do not crash the renderer.
- Camera input does not trap page scrolling or block editor controls on touch devices.
- Re-running scripts clears prior world objects and stale renderer state.

---

### Task 1: World snapshot contract
**Files:** Create runtime/world/snapshot.mjs and runtime/world/snapshot.test.mjs; modify runtime/luau/roblox-shim.luau, runtime/luau/worker.mjs, and web/luau-worker.mjs.

**Interfaces:** serializeWorld(root, options) returns { roots, truncated } with depth and object-count limits. Worker result adds a separate world field beside existing preview.

- [ ] Write snapshot tests for Part properties, nested Models, unsupported values, depth limits, and object-count limits.
- [ ] Run node runtime/world/snapshot.test.mjs and confirm the expected missing-module failure.
- [ ] Implement the bounded JSON-safe serializer.
- [ ] Run the focused test and npm run test:luau.

### Task 2: Roblox spatial objects
**Files:** Modify runtime/luau/roblox-shim.luau, runtime/luau/runner.test.mjs, and docs/ROBLOX_COMPATIBILITY_STATUS.md.

**Interfaces:** Workspace is the world root. Part is a BasePart with documented defaults for Size, Position, CFrame, Color, Anchored, Transparency, and Material. Snapshot excludes services and GUI objects from the world tree.

- [ ] Add failing Luau tests for Part defaults, property assignment, Model parenting, and Workspace descendants.
- [ ] Run tests and confirm missing behavior.
- [ ] Implement the minimum tested object behavior and world serialization hook.
- [ ] Run npm run test:luau.

### Task 3: 3D viewport renderer
**Files:** Create web/world-preview.mjs and web/world-preview.test.mjs; modify index.html and web/style.css.

**Interfaces:** renderWorld(snapshot, canvas, options) returns a controller with render(), dispose(), and camera state. Render Part boxes with color, transparency, size, and position. Support orbit and zoom with mouse and touch; cap device-pixel ratio and object count.

- [ ] Write tests for snapshot validation, scene bounds, and empty-state handling.
- [ ] Run the focused test and confirm missing-module failure.
- [ ] Implement the renderer and controls.
- [ ] Run node --check web/world-preview.mjs, npm run build, and browser tests.

### Task 4: Integrate Play workflow
**Files:** Modify web/main.js, web/luau-worker.mjs, web/preview.mjs, index.html, and web/style.css.

**Interfaces:** A completed run updates both GUI and 3D world previews. Every new run replaces the previous world snapshot. Mobile navigation exposes Code, World, UI, and Output without shrinking the viewport.

- [ ] Add browser regression tests for world rendering and mobile panel switching.
- [ ] Run focused Playwright tests and confirm missing behavior.
- [ ] Integrate world rendering with the current worker result.
- [ ] Run all runtime, compatibility, build, and Playwright checks.

### Task 5: Documentation and compatibility status
**Files:** Modify README.md, docs/ROBLOX_COMPATIBILITY_STATUS.md, and docs/FAIRWELL_CLIENT_ARCHITECTURE.md.

- [ ] Document simulator workflow, supported world properties, controls, and limitations.
- [ ] Run complete CI-equivalent checks.
- [ ] Record deferred engine behavior explicitly.
