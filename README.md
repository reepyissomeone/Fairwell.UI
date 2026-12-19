# Fairwell.UI

A reusable UI library and Roblox API tooling foundation for Fairwell projects. The current repository focuses on a pinned Roblox API knowledge base, Luau editor assistance, and conservative API compatibility analysis. It is not a Roblox executor or a complete Roblox runtime.

## Start here

- [Full Roblox API inventory](docs/ROBLOX_API_COVERAGE.md) — dataset scope, source provenance, coverage counts, restrictions, and refresh process.
- [API reference guide](docs/API_REFERENCE_GUIDE.md) — how the stored Engine, datatype, global, library, and Open Cloud references fit together.
- [Reference data schema](docs/REFERENCE_DATA_SCHEMA.md) — JSON dataset structures, metadata fields, and consumer requirements.
- [Client API database](docs/CLIENT_API_DATABASE.md) — client/server/plugin context, security boundaries, and compatibility labels.
- [Client API research notes](docs/CLIENT_API_RESEARCH.md) — behavior findings and implementation implications.
- [API compatibility engine](docs/API_COMPATIBILITY_ENGINE.md) — diagnostic rules, inference behavior, CLI, output contract, and limitations.
- [Luau editor service](docs/LUAU_EDITOR_SERVICE.md) — completions, diagnostics, signature help, and hover information.
- [Declarative compatibility rule metadata](tools/api-compat/rules.json) — context rules, known services, and unsupported executor-global names.
- [Machine-readable client API index](data/client-api-index.json) — compact structured starter index.

## UI runtime foundation

- [UI runtime geometry](docs/UI_RUNTIME_GEOMETRY.md) — executable UDim, UDim2, Vector2, AnchorPoint, rectangle intersection, and hit-test primitives.
- [Geometry module](runtime/ui/geometry.mjs) — dependency-free implementation.
- [Geometry regression tests](runtime/ui/geometry.test.mjs) — direct Node.js tests.

## Stored reference data

| Dataset | File | Purpose |
|---|---|---|
| Studio Full API Dump | `data/roblox-engine-full-api-dump.json` | Classes, members, signatures, enums, security, capabilities, and thread-safety metadata |
| Engine API manifest | `data/roblox-engine-api-manifest.json` | Name indexes, official reference categories, provenance, and counts |
| Official Engine datatype references | `data/roblox-datatypes-reference-01.json` through `03.json` | Data type reference pages |
| Official globals and libraries | `data/roblox-datatypes-globals-libraries-reference-01.json`, `data/roblox-libraries-reference-02.json` | Global and library reference pages |
| Open Cloud OpenAPI | `data/roblox-open-cloud-openapi.json` | Published Open Cloud paths, operations, schemas, auth declarations, and scopes |
| Open Cloud manifest | `data/roblox-open-cloud-api-manifest.json` | Searchable operation index |

The Studio dump and official public Creator Hub reference are different scopes. The dump includes hidden, internal, deprecated, and restricted metadata; its presence does not make a member publicly scriptable.

## Run the tools

Requires Node.js 18 or newer. Run commands from the repository root.

```sh
# Run analyzer and editor-service regression suites
node tools/api-compat/test.mjs
node tools/api-compat/editor-service.test.mjs
node runtime/ui/geometry.test.mjs
node runtime/ui/tree.test.mjs

# Validate the pinned Studio API dump and manifest
node tools/api-compat/validate-api-dump.mjs

# Query Engine API data
node tools/api-compat/query-api.mjs class UserInputService
node tools/api-compat/query-api.mjs class ScreenGui --inherited
node tools/api-compat/query-api.mjs enum UserInputType
node tools/api-compat/query-api.mjs datatype CFrame
node tools/api-compat/query-api.mjs global LuaGlobals
node tools/api-compat/query-api.mjs library task
node tools/api-compat/query-api.mjs search TouchEnabled

# Query Open Cloud operations
node tools/api-compat/query-open-cloud.mjs search "data store"
node tools/api-compat/query-open-cloud.mjs tag Assets
node tools/api-compat/query-open-cloud.mjs path "/cloud/v2/universes"

# API-backed autocomplete
node tools/api-compat/autocomplete.mjs members Frame an
node tools/api-compat/autocomplete.mjs enum UserInputType Mouse

# Analyze a Luau file in a declared execution context
node tools/api-compat/index.mjs path/to/script.lua --context client
node tools/api-compat/index.mjs path/to/script.lua --context client --json
```

## Current implementation status

The repository currently provides:
- A pinned Studio API metadata database with inherited member lookup.
- API class, enum, datatype, global, library, and Open Cloud query tools.
- Prefix autocomplete for inherited class members and enum items.
- Editor completions, source-ranged diagnostics, signature help, and hover information.
- A conservative analyzer for selected execution-context mistakes, restricted/deprecated members, unknown members/classes, missing required arguments, primitive argument mismatches, and statically known class argument mismatches.

The analyzer performs bounded static inference; it does not execute scripts and is not a full Luau parser or type checker. The API catalogue is a specification and research baseline, not proof of runtime support. Entries marked planned are not implemented runtime features. Only label an API supported after its behavior is implemented and tested in the relevant Fairwell runtime.
