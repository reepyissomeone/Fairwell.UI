# Roblox API Reference Guide

This guide explains the reference datasets stored in Fairwell.UI, how to query them, and how to interpret their availability. It is a navigation and data-usage guide; the source snapshots remain the authoritative content within this repository.

## 1. API families are not interchangeable

| Family | Main use | Where it runs |
|---|---|---|
| Engine API | Roblox instances, services, datatypes, enums, globals, and libraries used by experience scripts | Roblox client/server runtime, subject to each member's context and security |
| Studio plugin API | Studio authoring and plugin operations | Studio plugin process with plugin permissions |
| Open Cloud API | External management and automation of Roblox resources | External application or authorized backend using the operation's declared authentication |
| Nonstandard executor APIs | Functions supplied by third-party exploit/executor environments | Not part of the official documented Roblox API; not implemented by this project |

An API name appearing in one family does not imply it is available in another. In particular, Open Cloud operations are not LocalScript methods, and Studio plugin permissions are not player-client permissions.

## 2. Engine API data

The merged Full API Dump is stored at `data/roblox-engine-full-api-dump.json`. It combines precise parameter/return types from the pinned Full-API-Dump with current API-Dump-2 visibility, scriptability, capability, replication, serialization, deprecation, replacement, and release-state metadata. The current API-Dump-2 uses different primary/return type labels for 365 members and parameter type labels for 567 arguments, including renamed aliases and broader `Instance`/`Object` types. Four methods have multi-return signatures in both sources; the precise baseline arrays remain primary, while raw API-Dump-2 return lists are retained separately for comparison. Fairwell retains the more specific typed signatures pending verification against official reference documentation. The complete difference list is stored in `data/roblox-engine-type-differences.json` and can be filtered with the `differences` query. Use it to inspect exact members and their metadata, not as a blanket allow-list.

The public Creator Hub reference index is stored in `data/roblox-engine-api-manifest.json`. It indexes the published reference categories and records provenance. All official class, datatype, enum, global, and library YAML pages are preserved in the 51 generated reference shards listed by the manifest and linked from [the coverage inventory](ROBLOX_API_COVERAGE.md).

### Query commands

```sh
# Class members and signatures
node tools/api-compat/query-api.mjs class Players
node tools/api-compat/query-api.mjs class GuiObject --inherited

# Attach full official Creator Docs YAML to class or enum output
node tools/api-compat/query-api.mjs class Frame --docs
node tools/api-compat/query-api.mjs enum UserInputType --docs

# Retrieve any official Engine reference page by category and name
node tools/api-compat/query-api.mjs reference class Frame
node tools/api-compat/query-api.mjs reference enum ZIndexBehavior
node tools/api-compat/query-api.mjs reference datatype CFrame
node tools/api-compat/query-api.mjs reference global LuaGlobals
node tools/api-compat/query-api.mjs reference library task

# Search class/member/enum/reference names
node tools/api-compat/query-api.mjs search RenderStepped --limit 30

# Inspect signature labels that differ between the pinned dump and current metadata
node tools/api-compat/query-api.mjs differences TweenService
```

Class output includes the superclass, class tags, current visibility/scriptability metadata, and declared members. Add `--docs` to attach the full official YAML reference page. The scheduled API refresh workflow updates the Open Cloud specification, Engine metadata, and all public Creator Docs reference pages. Add `--inherited` to include members declared on ancestor classes. Member records may include:
- parameter and return types, including optional arguments and return classes;
- read/write security and scriptability flags;
- tags such as Hidden, Deprecated, and NotScriptable;
- capabilities and write capabilities;
- thread-safety, replication, serialization, and simulation-access metadata;
- `ReleaseState` and `ReplacedWith` metadata for ephemeral or superseded methods.

### Filter members by availability metadata

The member query supports exact or partial filters over the stored member metadata:

```sh
node tools/api-compat/query-api.mjs members --class DataStore --security RobloxScriptSecurity
node tools/api-compat/query-api.mjs members --class-user-facing true
node tools/api-compat/query-api.mjs members --class-public true
node tools/api-compat/query-api.mjs members --class-creatable true
node tools/api-compat/query-api.mjs members --tag NotScriptable
node tools/api-compat/query-api.mjs members --capability Assistant
node tools/api-compat/query-api.mjs members --write-capability InternalTest
node tools/api-compat/query-api.mjs members --scriptable unknown
node tools/api-compat/query-api.mjs members --thread-safety Unsafe
node tools/api-compat/query-api.mjs members --multi-return
node tools/api-compat/query-api.mjs members --context client --accessible-only
node tools/api-compat/query-api.mjs members --context plugin
node tools/api-compat/query-api.mjs members --release-state Ephemeral
node tools/api-compat/query-api.mjs members --not-scriptable --limit 100
```

Results retain security, tags, capabilities, write capabilities, scriptability, release state, replacement metadata, thread safety, parameters, and return type. A filter match is descriptive metadata, not a runtime permission grant. The optional `--context` filter uses Fairwell's current security/scriptability model to attach an access decision; it does not fully enforce every capability grant or all client/server execution-context rules.

### Published documentation coverage

The Studio dump and Creator Hub reference index have different scopes. Use the coverage query to identify classes in the full dump that do not have a matching public class reference page:

```sh
node tools/api-compat/query-api.mjs coverage
node tools/api-compat/query-api.mjs coverage --missing --limit 100
node tools/api-compat/query-api.mjs coverage --missing-details --limit 100
node tools/api-compat/query-api.mjs coverage --services --limit 100
node tools/api-compat/query-api.mjs coverage --missing-enums --limit 100
node tools/api-compat/query-api.mjs coverage --missing-enum-details --limit 100
node tools/api-compat/query-api.mjs coverage --docs-only-enums --limit 100
```

The report separates undocumented classes from undocumented services, counts members attached to undocumented classes, breaks down their `IsPublic`, `IsUserFacing`, `IsScriptCreatable`, `Deprecated`, and `NotCreatable` metadata, and compares the Studio dump's enums with the published enum index. It also identifies documentation-only enums absent from the pinned Studio dump. It also summarizes all member-level scriptability metadata (`scriptable`, `notScriptable`, and unspecified), plus deprecated, hidden, non-replicated, and ephemeral member counts. The `--missing-enum-details` option also lists each missing enum's numeric/name values and references from class members, making it possible to distinguish unused dump entries from enums that are part of an exposed member signature. The same summary reports multi-return method counts and the total preserved API-Dump-2 return-type records. Use `coverage --missing-details` to list each unmatched class with its superclass, tags, public/user-facing/script-creatable flags, service status, and declared member counts by kind. The missing-page comparison uses exact class names against all 26 bundled class-reference shards; it does not infer aliases or treat a similarly named page as a match. These flags are distinct: a class marked public is not necessarily intended for ordinary experience scripts. Many entries are internal, hidden, plugin-only, deprecated, or otherwise restricted. Treat the report as a documentation-coverage gap list, not an availability allowlist.

### Inheritance

A class can use members declared by its superclasses. For example, a `Frame` inherits GUI behavior from its ancestor classes. Fairwell's database helper resolves the inheritance chain and prefers the member declared closest to the queried class. When a member is inherited, the helper reports its declaring class.

### Security and availability

Interpret member metadata before presenting an API as available:
- `NotScriptable` and `NotAccessible` indicate that ordinary script access is unavailable.
- `PluginSecurity` indicates Studio plugin-only access, not general player-client access.
- `RobloxScriptSecurity`, `RobloxSecurity`, `LocalUserSecurity`, and `NotAccessibleSecurity` are restricted security levels.
- `Hidden`, `Deprecated`, and `NotScriptable` tags must be surfaced to tooling and should not be treated as normal public APIs.
- `ReleaseState: Ephemeral` means a method can change or be removed without the normal deprecation guarantee; do not treat it as a stable API contract.
- Read and write security can differ for properties.
- Capabilities and thread-safety metadata are relevant to sandboxed and parallel execution and must not be discarded.

Class tags also matter. For example, `NotCreatable` means the class cannot be constructed with `Instance.new()`; it does not necessarily mean that instances of that class can never be encountered.

## 3. Open Cloud data

The official OpenAPI document is stored at `data/roblox-open-cloud-openapi.json`; the searchable operation index is `data/roblox-open-cloud-api-manifest.json`. The index retains operation security alternatives, OAuth scopes, Roblox permission-scope metadata, stability labels, rate limits, Engine usability, deprecation information, alternatives, documentation references, and Lua equivalents when present.

```sh
node tools/api-compat/query-open-cloud.mjs search "data store"
node tools/api-compat/query-open-cloud.mjs tag Assets
node tools/api-compat/query-open-cloud.mjs path "/cloud/v2/universes"
node tools/api-compat/query-open-cloud.mjs stability STABLE
node tools/api-compat/query-open-cloud.mjs stability missing
node tools/api-compat/query-open-cloud.mjs operation-id missing
node tools/api-compat/query-open-cloud.mjs scope ad.campaign:read
node tools/api-compat/query-open-cloud.mjs auth roblox-api-key
node tools/api-compat/query-open-cloud.mjs engine-usable true
node tools/api-compat/query-open-cloud.mjs deprecated
```

The query tool supports:
- `search`: matches path, HTTP method, operation ID, summary, and tags;
- `tag`: matches an exact API category/tag;
- `path`: matches a path fragment;
- `stability`: filters STABLE, BETA, or EXPERIMENTAL operations, or `missing` to find entries without a declared stability label;\n- `operation-id`: finds entries with or without an OpenAPI `operationId`;
- `scope`: matches a Roblox permission scope or OAuth scope;
- `auth`: filters by declared security scheme;
- `engine-usable`: filters operations by the `HttpService` API-key usability flag;
- `feature`: matches the primary feature label;
- `deprecated`: lists operations marked deprecated.

Results are limited for display; use `--limit` to change the number returned. The OpenAPI source contains each operation's security declaration and scope requirements. Authentication counts in the inventory overlap because one operation can declare multiple security schemes. Roblox also publishes vendor extensions for endpoint stability, rate limits, required permissions, and whether an operation is usable from the Engine. Always inspect the individual operation rather than assuming a single authentication method or stability level applies to every endpoint.

Open Cloud is an external API family. It requires an authorized external client and the authentication scopes declared by the operation. It does not grant a LocalScript access to server-owned data or bypass experience security.

### Inspect full Open Cloud operations and schemas

Use the operation ID to retrieve the full OpenAPI operation, including query/path parameters, request bodies, responses, schema references, security, and Roblox-specific extensions. Some legacy OpenAPI entries have no `operationId`; retrieve those by exact HTTP method and path with `operation-path`. Retrieve a component schema by its exact name:

```sh
node tools/api-compat/query-open-cloud.mjs operation ListAdvertisableUniverses
node tools/api-compat/query-open-cloud.mjs operation-path GET /legacy-followings/v1/users/{userId}/universes
node tools/api-compat/query-open-cloud.mjs schema AdvertisableUniverse
```

## 4. How Fairwell tools use the data

| Tool | Reads | Provides |
|---|---|---|
| `api-database.mjs` | Studio Full API Dump | Class/member lookup, inheritance, type metadata, security metadata, enum suggestions |
| `query-api.mjs` | Studio dump and Creator Hub reference bundles | CLI reference lookup |
| `query-open-cloud.mjs` | Open Cloud manifest | Operation search |
| `autocomplete.mjs` | API database | Class-member and enum prefix suggestions |
| `index.mjs` | API database | Source-level compatibility diagnostics |
| `editor-service.mjs` | API database and analyzer | Completions, diagnostics, signature help, and hover information |
| `validate-api-dump.mjs` | Stored dump and manifest | Structural and count validation |

The editor and analyzer use a deliberately limited set of static inference patterns. Unknown or dynamic types should remain unknown; tooling must not invent a type or claim an API is invalid merely because the analyzer cannot resolve it.

## 5. Compatibility labels

Use the labels in [the client API database](CLIENT_API_DATABASE.md) consistently:
- **Supported**: implemented in a named Fairwell runtime and covered by behavior tests.
- **Partial**: only the documented subset is implemented.
- **Planned**: a target, not a working feature.
- **Unsupported**: intentionally unavailable.
- **Context-restricted**: valid only in a specific execution context or permission boundary.
- **Deprecated**: Roblox marks the API or pattern as deprecated.

A documentation record, autocomplete result, signature display, or successful static analysis is not evidence of runtime implementation.

## 6. Updating the snapshots

When refreshing the reference data:

1. Record the source URL, retrieval date, and exact source commit/build where available.
2. Keep official Creator Hub reference data separate from the broader Studio dump.
3. Regenerate manifests and update every documented count from the actual files.
4. Preserve security, capabilities, thread-safety, deprecation, and inheritance metadata.
5. Run `node tools/api-compat/validate-api-dump.mjs`.
6. Run both analyzer and editor-service test suites.
7. Review diffs for unexpected deletions, count changes, or newly restricted members.
8. Update [the coverage inventory](ROBLOX_API_COVERAGE.md) with the new provenance and snapshot date. The Open Cloud specification and manifest are refreshed automatically by `tools/api-compat/sync-open-cloud.mjs` through the scheduled GitHub Actions workflow.

Do not replace missing metadata with guessed values. If a source is unavailable or a category is not covered, document the gap explicitly.

## 7. Scope limits

This repository contains the stored published reference snapshots described in [the coverage inventory](ROBLOX_API_COVERAGE.md). It does not claim to contain every undocumented backend route, private protocol, internal engine interface, or third-party executor function. The snapshots are pinned research artifacts, not a live feed. Their completeness is relative to the named sources and snapshot versions.
