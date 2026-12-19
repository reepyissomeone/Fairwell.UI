# Roblox API — Full Published Inventory

**Snapshot date:** 2026-12-19  
**Typed signature baseline:** Roblox Studio build 0.751.0.7511587 (Full-API-Dump, 2026-12-14)  
**Metadata overlay:** Studio build 0.751.0.7511598 (API-Dump-2, 2026-12-18)  
**Official Creator Docs snapshot:** 2026-12-19 for all bundled Engine and Open Cloud references

This inventory describes the broadest engine-level API snapshot currently stored in Fairwell.UI. It combines the full Studio API dump with the official Creator Hub reference index. The snapshot remains pinned to the source versions listed below; it is not a live API feed.

## Dataset

- [Full Engine API dump](../data/roblox-engine-full-api-dump.json) — complete structured class/member/enum snapshot, including member signatures and metadata.
- [API manifest](../data/roblox-engine-api-manifest.json) — class and enum name indexes, public documentation category indexes, source provenance, and coverage counts.
- [Query tool](../tools/api-compat/query-api.mjs) — inspect classes, inherited members, enums, or search the catalog.
- [Validator](../tools/api-compat/validate-api-dump.mjs) — checks structural integrity and snapshot counts.
- [API reference guide](API_REFERENCE_GUIDE.md) — explains API families, security interpretation, and query commands.
- [Reference data schema](REFERENCE_DATA_SCHEMA.md) — documents the JSON structures and metadata fields.

## Coverage in the stored Full API Dump

| API component | Count |
|---|---:|
| Engine classes | 983 |
| Services among those classes | 363 |
| Properties | 4,433 |
| Functions | 3,674 |
| Events | 1,166 |
| Callbacks | 21 |
| Total class members | 9,294 |
| Enums | 682 |
| Enum items | 3,952 |

The merged dump preserves precise named parameter and primary return types from the Full-API-Dump baseline (API-Dump-2 argument entries omit parameter names), while overlaying current API-Dump-2 metadata: public/user-facing/scriptable flags, capabilities and write capabilities, replication, serialization, simulation access, deprecation/replacement, and ephemeral release state. It records 79 ephemeral methods, 3,844 explicitly scriptable members, 589 explicitly non-scriptable members, and 4,861 members without an explicit scriptability flag. It also identifies 586 deprecated, 1,275 hidden, and 1,215 non-replicated members. The API-Dump-2 source uses different primary/return type labels for 365 members and parameter type labels for 567 arguments, including renamed aliases and broader `Instance`/`Object` types. Fairwell retains the more specific Full-API-Dump signatures pending verification against official reference documentation (for example, `TweenService:Create()` continues to resolve to `Tween`, not generic `Instance`). The full difference list is stored in [the Engine type-difference report](../data/roblox-engine-type-differences.json). Four methods have multi-return signatures in both dumps; the older typed dump already preserves both return values. The complete API-Dump-2 return lists contain 3,678 return-type records across 3,674 functions and are preserved separately as `ApiDump2ReturnTypes` for comparison. Official docs describe two of these methods as `Tuple`, while two have no matching published method page. There are no return-arity mismatches in the current snapshot. The official Creator Docs audit currently confirms 240 primary property/return types and 148 parameter types against the precise baseline. Another 124 primary differences and 419 parameter differences have no matching type in the published class reference pages; these remain explicitly marked as undocumented rather than being guessed. The 124 unmatched current primary labels break down into `Instance` (57), `Object` (25), `CoordinateFrame` (21), `Rect2D` (8), `EventInstance` (7), and `Connection` (6). The 419 unmatched current parameter labels are `Instance` (281), `Object` (79), `CoordinateFrame` (52), `Rect2D` (4), and `Property` (3). This confirms that most unresolved current labels are broad base types or aliases, not evidence that the more specific pinned baseline types are wrong. Of the 124 primary gaps, 55 have no class page and 69 have a class page but no matching member entry. One additional primary return difference is documented as a `Tuple` rather than a concrete first return type. Of the 419 parameter gaps, 142 have no class page and 277 have no matching documented method/parameter entry. The audit is regenerated after every API snapshot refresh. Validation checks superclass integrity and inheritance cycles.

## Official public reference index

The Roblox Creator Hub Engine API reference currently lists:

| Category | Published reference entries |
|---|---:|
| Classes | 649 |
| Data types | 49 |
| Enums | 522 |
| Globals | 50 |
| Libraries | 11 |

The exact names for each category are in the manifest. Full official YAML reference pages for all 649 classes, 49 datatypes, 522 enums, 2 global reference files, and 11 libraries are bundled in 51 generated shards. Of the 334 Studio classes without an exact-name match in the 26 bundled public class-reference shards, 287 are marked `IsPublic`, 88 `IsUserFacing`, 54 `IsScriptCreatable`, 290 `NotCreatable`, 212 are service classes, and 10 carry `NotBrowsable`; these metadata categories overlap. They contain 1,840 declared members: 424 are explicitly marked scriptable, 62 explicitly non-scriptable, and 1,354 have no explicit scriptability flag. Among those members, 275 carry `Hidden`, 27 `Deprecated`, and 17 have ephemeral release state. These are metadata counts, not proof that every public/user-facing class is available to ordinary experience scripts; member security and other restrictions still apply. Thirty missing-page classes simultaneously carry all three flags `IsPublic`, `IsUserFacing`, and `IsScriptCreatable`, but some of those still have `NotCreatable` class tags or members guarded by Roblox security levels. A further 282 of the 334 classes inherit directly from `Instance`, so the missing-page set is not limited to service types or obscure superclass branches. The detailed class-level list is available with `node tools/api-compat/query-api.mjs coverage --missing-details`. Exact-name absence does not prove that Roblox has no related or differently named documentation; the audit does not infer aliases. The bundles preserve original Creator Docs YAML content, including summaries, descriptions, member documentation, code samples, and deprecation notes. The public reference is the documentation baseline. The Studio Full API Dump is broader and includes additional internal, hidden, deprecated, non-scriptable, and otherwise undocumented entries. These two counts are intentionally not treated as contradictory: they describe different scopes. A direct enum-name comparison finds 520 of the 682 dump enums in the published enum index, 162 dump enums without a matching public reference page, and two documentation-only entries (`FileMode` and `FileSystemWalkMode`) absent from the pinned Studio dump. The 162 unmatched dump enums contain 795 values in total; 110 are referenced by at least one class member's property, parameter, or return signature, while 52 have no direct class-member signature reference in this snapshot. Two unmatched enums (`AudioCaptureMode` and `IntentReplicability`) currently have no items in the dump. Use `node tools/api-compat/query-api.mjs coverage --missing-enum-details` to inspect each enum's values and member references. The reference count is limited to class-member signatures and does not claim that the enum is unused elsewhere in Studio.

## Open Cloud and documented web API reference

The official Roblox OpenAPI document is also stored separately:

- [OpenAPI 3.0.4 specification](../data/roblox-open-cloud-openapi.json)
- [Open Cloud endpoint manifest](../data/roblox-open-cloud-api-manifest.json)
- [Open Cloud query tool](../tools/api-compat/query-open-cloud.mjs)

The current snapshot is sourced from official `Roblox/creator-docs` commit `ee698cc691486d4f20a726559c1bcf5b1940e3ef` (2026-12-19). It contains **1,066 paths, 1,251 operations, 2,247 schemas, 41 API categories, and 35 deprecated operations**. The OpenAPI security declarations include API-key authentication (734 operation declarations), OAuth 2.0 (280), and legacy cookie authentication (950); these counts overlap because an operation can declare multiple alternatives. The snapshot records 47 distinct OAuth scopes and 181 distinct names in the `x-roblox-scopes` vendor extension. Do not assume all endpoints accept every authentication method; inspect each operation's `security` declaration and scope metadata. The manifest also preserves per-operation stability (168 BETA, 700 EXPERIMENTAL, 65 STABLE declarations; 318 operations have no stability label), rate-limit metadata, engine-usability metadata, deprecation details, recommended alternatives, documentation links, and Lua equivalents where published. All 1,251 operations retain an OpenAPI security declaration, although some declare an empty security requirement; 524 have no explicit scope metadata. The Engine-usability extension marks 104 operations as usable with an API key through `HttpService` and 1,147 as not usable that way. Absence of a stability label is not equivalent to STABLE, and the existence of a security declaration does not mean every authentication scheme is valid for that operation. Some 318 operations also lack an `operationId`; the query tool can now retrieve their full OpenAPI details by exact HTTP method and path.

Search examples:

```sh
node tools/api-compat/query-open-cloud.mjs search "data store"
node tools/api-compat/query-open-cloud.mjs tag Assets
node tools/api-compat/query-open-cloud.mjs path "/cloud/v2/universes"
```

Open Cloud is a separate family from in-experience Engine APIs. It is generally used by external tools and authorized backend services, not as a replacement for LocalScript APIs.

## Query examples

Run from the repository root with Node.js 18 or newer:

```sh
node tools/api-compat/query-api.mjs class UserInputService
node tools/api-compat/query-api.mjs class ScreenGui --inherited
node tools/api-compat/query-api.mjs enum UserInputType
node tools/api-compat/query-api.mjs datatype CFrame
node tools/api-compat/query-api.mjs global LuaGlobals
node tools/api-compat/query-api.mjs library task
node tools/api-compat/query-api.mjs search TouchEnabled
node tools/api-compat/validate-api-dump.mjs
```

## Critical availability rules

**A member existing in this dump does not mean an ordinary LocalScript can use it.** Fairwell must interpret metadata and execution context before offering an API:

- `Security`: distinguish ordinary script access from `PluginSecurity`, `RobloxScriptSecurity`, `RobloxSecurity`, `LocalUserSecurity`, and `NotAccessibleSecurity`.
- `Capabilities`: sandboxed scripts may require capabilities beyond ordinary script permissions.
- `Tags`: respect `Hidden`, `Deprecated`, `NotScriptable`, `ReadOnly`, `NotReplicated`, and yielding annotations.
- `ThreadSafety`: preserve `Unsafe`, `ReadSafe`, and `Safe` distinctions for parallel Luau and Actor contexts.
- `Superclass`: resolve inherited members instead of treating every class as an isolated API.
- `RunContext` and replication behavior: client, server, and plugin execution are different environments.

Do not turn restricted or hidden engine members into Fairwell-exposed APIs just because they appear in a full dump.

## How to use this inventory

Use the [API reference guide](API_REFERENCE_GUIDE.md) to query classes, inherited members, enums, datatypes, globals, libraries, and Open Cloud operations. Use the [reference data schema](REFERENCE_DATA_SCHEMA.md) when writing tools that consume the stored JSON. The [compatibility engine](API_COMPATIBILITY_ENGINE.md) and [editor service](LUAU_EDITOR_SERVICE.md) consume selected parts of the Studio dump; they do not expose every documented API as an implemented runtime feature.

## Provenance and limitations

The precise typed signature baseline is `Full-API-Dump.json` from [MaximumADHD/Roblox-Client-Tracker](https://github.com/MaximumADHD/Roblox-Client-Tracker), pinned to commit `ddcf74d555ced9240abd534f421ea8d9449a86e2`. Current visibility, scriptability, capability, replication, serialization, deprecation, and release-state metadata is overlaid from `API-Dump-2.json` at commit `b044d34a6e6a5e39fc524ae7ced86f0786fc6311`. The tracker is a third-party automated mirror, not a Roblox-operated repository. All official class, datatype, enum, global, and library reference pages are bundled from Creator Docs commit `ee698cc691486d4f20a726559c1bcf5b1940e3ef`.

This is an engine API inventory, not proof of runtime implementation. It does not include undocumented private backend endpoints or every platform-internal protocol. The official documented OpenAPI specification is separately included for Roblox's Cloud API, but undocumented legacy web endpoints may exist outside that published contract. The stored snapshot is pinned, not live; update it when Roblox publishes a new Studio API dump and refresh the manifest and validator counts together.
