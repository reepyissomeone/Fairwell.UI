# Fairwell.UI

A standalone Luau development client foundation for Fairwell projects: isolated script execution, Roblox API-aware editor tooling, and a Roblox-style UI preview. It does not inject into or modify the official Roblox client.

## Start here

- [Roblox mobile workflow](docs/ROBLOX_MOBILE_WORKFLOW.md) — install the reusable runtime once, publish an experience, then use its Fairwell UI in the Roblox Android app.
- [Roblox Studio bridge setup](docs/STUDIO_BRIDGE.md) — import a Fairwell Luau script into a Studio LocalScript and test it with Play.
- [Roblox experience runtime](roblox/FairwellUI.luau) — reusable ModuleScript API for Frames, Text, Buttons, themes, and cleanup.
- [Mobile demo LocalScript](roblox/examples/BasicMobileDemo.client.luau) — touch-ready example for a Roblox experience.
- [Studio bridge plugin source](studio-plugin/FairwellStudioPlugin.lua)
- [Full Roblox API inventory](docs/ROBLOX_API_COVERAGE.md) — dataset scope, source provenance, coverage counts, restrictions, and refresh process.
- [Engine type-difference report](data/roblox-engine-type-differences.json) — exact signature-label differences between the typed baseline and current Studio metadata.
- [Engine API query tool](tools/api-compat/query-api.mjs) — inspect classes, inherited members, enums, official reference pages, and documentation coverage.
- [Open Cloud query tool](tools/api-compat/query-open-cloud.mjs) — search endpoints, inspect security/scopes/stability, and retrieve full operations or schemas.
- [Signature audit tool](tools/api-compat/audit-engine-signatures.mjs) — compare pinned type signatures against official Creator Docs pages.
- [API reference guide](docs/API_REFERENCE_GUIDE.md) — how the stored Engine, datatype, global, library, and Open Cloud references fit together.
- [Reference data schema](docs/REFERENCE_DATA_SCHEMA.md) — JSON dataset structures, metadata fields, and consumer requirements.
- [Client API database](docs/CLIENT_API_DATABASE.md) — client/server/plugin context, security boundaries, and compatibility labels.
- [Client API research notes](docs/CLIENT_API_RESEARCH.md) — behavior findings and implementation implications.
- [API compatibility engine](docs/API_COMPATIBILITY_ENGINE.md) — diagnostic rules, inference behavior, CLI, output contract, and limitations.
- [Luau editor service](docs/LUAU_EDITOR_SERVICE.md) — completions, diagnostics, signature help, and hover information.
- [Declarative compatibility rule metadata](tools/api-compat/rules.json) — context rules, known services, and unsupported executor-global names.
- [Machine-readable client API index](data/client-api-index.json) — compact structured starter index.
- [Open Cloud snapshot sync](tools/api-compat/sync-open-cloud.mjs) — refreshes the official OpenAPI document and manifest.
- [Studio Engine API sync](tools/api-compat/sync-engine-api.mjs) — merges current visibility, scriptability, capability, and release-state metadata without losing precise typed signatures.
- [Official Engine reference sync](tools/api-compat/sync-engine-reference.mjs) — bundles every public class, datatype, enum, global, and library reference page from Creator Docs.

## Fairwell web client

A responsive, installable browser client is available at the repository root. It includes a Luau editor, isolated browser worker, console, initial Roblox-style GUI preview, and local .luau file open/save controls. On narrow screens, use the Code, Preview, and Output tabs to switch between full-height panels; the desktop layout remains side-by-side. Press Ctrl+Enter to run the current script. Start it with `npm run dev` or create a production build with `npm run build`. On Android, open the deployed site in a supported browser and use its Add to Home Screen option. Mobile browser layout, touch-oriented code insertion controls, browser-derived UserInputService capability flags, and PWA registration are covered by narrow-viewport Playwright tests. Navigation is network-first with an offline shell fallback so installed clients can receive updated releases; real-device keyboard, touch, and offline behavior still require device validation. The CI workflow uploads the built site as the `fairwell-luau-web-client` artifact.

## Luau execution foundation

- [Client architecture and compatibility boundaries](docs/FAIRWELL_CLIENT_ARCHITECTURE.md)
- [Exact Roblox preview compatibility status](docs/ROBLOX_COMPATIBILITY_STATUS.md)
- [PC setup and testing guide](docs/PC_TESTING_GUIDE.md)
- [Worker-isolated Luau runner](runtime/luau/runner.mjs)
- [Luau runner tests](runtime/luau/runner.test.mjs)
- [Roblox compatibility shim](runtime/luau/roblox-shim.luau)
- [Fairwell Luau CLI](runtime/luau/cli.mjs)
- [Runnable example](runtime/luau/examples/hello.luau)

The runner executes Luau in a fresh worker, captures print/warn output, bounds output size, and terminates scripts that exceed the wall-clock limit. An initial preview shim provides a limited Instance tree, selected GUI classes, signals, basic datatypes/enums, selected services, and immediate tweens; it is not a full Roblox engine.

## UI runtime foundation

- [UI runtime geometry and layout](docs/UI_RUNTIME_GEOMETRY.md) — UDim/UDim2/Vector2, GUI tree, clipping, UIPadding, and UIListLayout calculations.
- [Geometry module](runtime/ui/geometry.mjs)
- [GUI tree module](runtime/ui/tree.mjs)
- [Layout calculation module](runtime/ui/layout.mjs)
- [UI runtime regression tests](runtime/ui/)

## Stored reference data

| Dataset | File | Purpose |
|---|---|---|
| Studio Full API Dump | `data/roblox-engine-full-api-dump.json` | Classes, members, precise named signatures, multi-value return lists, enums, security, capabilities, and thread-safety metadata |
| Engine API manifest | `data/roblox-engine-api-manifest.json` | Name indexes, official reference categories, provenance, and counts |
| Official Creator Docs reference pages | `data/roblox-engine-reference-*.json` | 51 shards containing all published class, datatype, enum, global, and library reference pages |
| Open Cloud OpenAPI | `data/roblox-open-cloud-openapi.json` | Published Open Cloud paths, operations, schemas, auth declarations, and scopes |
| Open Cloud manifest | `data/roblox-open-cloud-api-manifest.json` | Searchable operation index with security, scopes, stability, rate limits, Engine usability, and alternatives |

The Studio dump and official public Creator Hub reference are different scopes. The dump includes hidden, internal, deprecated, and restricted metadata; its presence does not make a member publicly scriptable.

## Fairwell Simulator

The browser client now has the first world-simulation layer alongside the existing GUI preview. Luau scripts can create Parts and Models under Workspace; completed runs return a separate bounded world snapshot and the World preview renders Part boxes in a WebGL scene. Drag the scene to orbit and use the wheel or a touch gesture to zoom. The UI tab keeps the existing ScreenGui preview separate from the 3D world.

The current world renderer supports Part and MeshPart boxes, basic size, position, orientation, color, and transparency. Unanchored Parts receive a local gravity simulation and can land on the ground plane or anchored axis-aligned Parts. This is a deliberately simplified physics approximation: dynamic-vs-dynamic collisions, rotated collision shapes, friction, elasticity, constraints, forces, Humanoid movement, animation, networking, replication, and automatic RunService stepping remain unsupported. The compatibility status document remains the source of truth for implemented behavior.

## Run the tools

Requires Node.js 20 or newer. Run commands from the repository root. Install dependencies with `npm install`.

```sh
npm run test:luau
node tools/api-compat/test.mjs
node tools/api-compat/editor-service.test.mjs
node runtime/ui/geometry.test.mjs
node runtime/ui/tree.test.mjs
node runtime/ui/layout.test.mjs
npm run test:studio-bridge
node tools/api-compat/validate-api-dump.mjs
```

Additional API query and autocomplete commands are documented in their respective guides.

## Current implementation status

The repository currently provides:
- A pinned Studio API metadata database with inherited member lookup.
- API class, enum, datatype, global, library, and Open Cloud query tools.
- Prefix autocomplete for inherited class members and enum items.
- Editor completions, source-ranged diagnostics, signature help, and hover information.
- A conservative analyzer for selected execution-context mistakes, restricted/deprecated members, unknown members/classes, missing required arguments, primitive argument mismatches, and statically known class argument mismatches.
- An executable UI geometry foundation, GUI node tree, clipping/hit-test primitives, UIPadding resolution, and non-wrapping UIListLayout calculations.

The analyzer performs bounded static inference; it does not execute scripts and is not a full Luau parser or type checker. The UI runtime is a partial implementation and does not yet draw pixels or implement all Roblox GUI semantics. The API catalogue is a specification and research baseline, not proof of runtime support. Only label an API supported after its behavior is implemented and tested in the relevant Fairwell runtime.
