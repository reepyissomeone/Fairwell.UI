# Fairwell Simulator Design

## Intent
Turn Fairwell.UI from a Luau editor with a limited GUI preview into a standalone, Roblox-compatible experience simulator for modern desktop and Android browsers. Users should be able to create a world, write Roblox-style Luau, press Play, and inspect the simulated result without connecting to or modifying the official Roblox client.

## Goals
- Preserve the existing Luau WebAssembly runner, editor, API metadata, GUI preview, and mobile workspace.
- Add a deterministic world model for Workspace, Models, Parts, and core spatial datatypes.
- Render a navigable 3D scene in the browser with touch and mouse camera controls.
- Expand Roblox API behavior incrementally, with automated tests for every implemented behavior.
- Keep unsupported API calls explicit; never infer runtime support from API catalogue presence.
- Keep the browser app usable on Android and desktop without desktop-only tooling.

## Non-goals
- Injecting into, replacing, or attaching to the official Roblox client.
- Running scripts inside unrelated live Roblox experiences.
- Implementing anti-cheat bypass, private client APIs, or exploit executor globals.
- Claiming full Roblox engine parity or treating local simulation as authoritative multiplayer behavior.

## Compatibility approach
Roblox-compatible first: implement documented Roblox Luau APIs and object behavior in a standalone runtime. Fairwell-specific extensions may be added only behind clearly named namespaces and must not alter Roblox API semantics.

## Architecture
1. Luau execution retains the existing isolated worker and per-run time/output limits.
2. Compatibility runtime extends the current shim with tested Instance classes, datatypes, services, and behavior.
3. World model exposes Workspace, Model, BasePart, Part, and spatial properties through the compatibility runtime; serializes a bounded world snapshot after execution.
4. 3D viewport renders the world snapshot in a dedicated browser viewport. Camera interaction is local presentation.
5. Existing UI preview remains a separate viewport layer; GUI objects are not mixed into the 3D world tree.
6. Android and PC use responsive browser/PWA delivery. Native packaging is optional later.

## Initial world-model contract
- Workspace is the root for world objects.
- Model is a container and supports hierarchy methods already implemented by the shared Instance model.
- Part is a BasePart with explicit Name, Size, Position, CFrame, Color, Anchored, Transparency, and Material behavior.
- Renderer consumes a JSON-safe snapshot and never receives live Luau objects.
- Unsupported physics and networking behavior must fail or be marked unsupported rather than pretending to simulate Roblox.

## Quality and safety constraints
- Preserve worker isolation; do not expose filesystem, Node globals, network access, or arbitrary host interop to Luau.
- Enforce snapshot limits for object count and nesting depth.
- Treat API metadata as reference data, not runtime implementation.
- Add regression tests before implementation changes.
- Validate desktop and narrow mobile layouts in CI.
- Document visual and behavioral approximations.

## Delivery sequence
1. World foundation: spatial datatype support, world object defaults, Workspace tree snapshot, and a testable world model.
2. 3D viewport: deterministic renderer for Parts and Models, camera orbit/zoom, and desktop/touch input.
3. Play workflow: clear/reset world between runs, render world snapshots alongside the existing UI preview, and expose run status.
4. Gameplay primitives: add Humanoid/character, basic gravity/collision, and frame stepping only after the world foundation is stable and tested.
5. Compatibility expansion: add further Roblox services and APIs from the reference catalogue with explicit compatibility labels and tests.

## Acceptance criteria for the first milestone
- A Luau script can create and parent Parts under Workspace and assign supported spatial/visual properties.
- Runtime returns a bounded, JSON-safe world snapshot separate from GUI roots.
- Browser viewport displays those Parts as a navigable 3D scene on desktop and Android-sized screens.
- Re-running a script replaces the previous simulated world rather than accumulating stale objects.
- Existing Luau, UI preview, API compatibility, build, and browser tests remain green.
