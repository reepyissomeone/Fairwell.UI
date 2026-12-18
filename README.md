# Fairwell.UI

A reusable UI library for Fairwell projects, with an initial focus on Roblox-style interfaces and compatibility documentation.

## Documentation

- [Fairwell Client API Database](docs/CLIENT_API_DATABASE.md) — catalog of official Roblox client APIs, execution contexts, compatibility labels, and security boundaries.
- [Client API Research Notes](docs/CLIENT_API_RESEARCH.md) — deeper research findings, behavior details, design implications, and a compatibility test matrix.
- [Machine-readable API index](data/client-api-index.json) — structured starter index for tooling.\n- [API Compatibility Engine](docs/API_COMPATIBILITY_ENGINE.md) — dependency-free Luau source checker, CLI, rule catalog, and tests.\n\n## Run the compatibility checker\n\nRequires Node.js 18 or newer. From the repository root:\n\n```sh\nnode tools/api-compat/test.mjs\nnode tools/api-compat/index.mjs path/to/script.lua --context client\n```

## Status

The API catalog remains a research baseline. The compatibility engine is a first-pass lexical checker with regression tests and CI configuration; it is not a Luau parser or Roblox emulator. Entries marked `planned` are not implemented or tested runtime features. Only mark an API `supported` after adding a working implementation and Roblox-side tests.

