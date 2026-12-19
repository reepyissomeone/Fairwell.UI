# Fairwell.UI

A reusable UI library for Fairwell projects, with an initial focus on Roblox-style interfaces and compatibility documentation.

## Documentation

- [Fairwell Client API Database](docs/CLIENT_API_DATABASE.md) — catalog of official Roblox client APIs, execution contexts, compatibility labels, and security boundaries.
- [Client API Research Notes](docs/CLIENT_API_RESEARCH.md) — deeper research findings, behavior details, design implications, and a compatibility test matrix.
- [Machine-readable API index](data/client-api-index.json) — structured starter index for tooling.
- [API Compatibility Engine](docs/API_COMPATIBILITY_ENGINE.md) — database-backed Luau source checker, bounded type inference, CLI, rule catalog, and tests.
- [Luau Editor Service](docs/LUAU_EDITOR_SERVICE.md) — context-aware API and enum completions plus source-ranged diagnostics.\n- [Roblox API autocomplete](tools/api-compat/autocomplete.mjs) — prefix suggestions for inherited class members and enum items.
- [Full Roblox API Inventory](docs/ROBLOX_API_COVERAGE.md) — full Studio API dump, public reference index, query tool, and coverage notes.
- [Full API dump](data/roblox-engine-full-api-dump.json) — structured classes, members, enums, signatures, security, capabilities, and thread-safety metadata.
- [API manifest](data/roblox-engine-api-manifest.json) — class/enum indexes, public reference category names, and provenance.
- [Roblox Open Cloud OpenAPI specification](data/roblox-open-cloud-openapi.json) — 1,184 documented operations and 2,063 schemas.
- [Open Cloud endpoint manifest](data/roblox-open-cloud-api-manifest.json) and [query tool](tools/api-compat/query-open-cloud.mjs).
- [Official data type references](data/roblox-datatypes-reference-01.json) (parts [2](data/roblox-datatypes-reference-02.json), [3](data/roblox-datatypes-reference-03.json), and [remaining types/globals/libraries](data/roblox-datatypes-globals-libraries-reference-01.json), [libraries](data/roblox-libraries-reference-02.json)).

## Run the compatibility checker

Requires Node.js 18 or newer. From the repository root:

```sh
node tools/api-compat/test.mjs
node tools/api-compat/autocomplete.mjs members Frame an
node tools/api-compat/autocomplete.mjs enum UserInputType Mouse
node tools/api-compat/validate-api-dump.mjs
node tools/api-compat/query-api.mjs class UserInputService --inherited
node tools/api-compat/query-api.mjs datatype CFrame
node tools/api-compat/query-open-cloud.mjs search "data store"
node tools/api-compat/index.mjs path/to/script.lua --context client
```

## Status

The API catalog is a pinned research baseline. The compatibility checker resolves inherited class members, inspects security and deprecation metadata, and performs bounded type inference from class annotations, Instance.new(), service aliases, and simple property-return expressions. It checks missing required method arguments and obvious primitive literal mismatches, and exposes member and enum autocomplete. It remains a lexical analyzer, not a full Luau parser, type checker, or Roblox emulator. Entries marked `planned` are not implemented or tested runtime features. Only mark an API `supported` after adding a working implementation and Roblox-side tests.

