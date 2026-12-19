# Reference Data Schema

This document describes the top-level structures and important fields of the JSON reference datasets currently committed to Fairwell.UI. It is intended for tooling authors. The data files are the source of truth; this page must be updated if their schemas change.

## Studio Full API Dump

File: `data/roblox-engine-full-api-dump.json`

Top-level keys:
- `Version`: Studio build/version string represented by the snapshot.
- `Classes`: array of class records.
- `Enums`: array of enum records.

### Class records

Class records currently contain:
- `Name`: class name.
- `Superclass`: parent class name, or the root marker.
- `Tags`: class-level tags such as `Service` and `NotCreatable`.
- `IsPublic`, `IsUserFacing`, and `IsScriptCreatable`: distinct current metadata flags.
- `Capabilities`: class-level capability metadata where supplied.
- `MemoryCategory`: memory category.
- `Members`: array of declared member records.

A class record lists members declared on that class. It does not duplicate inherited members. Resolve inheritance by following `Superclass` until the root marker, with cycle protection. When flattening the hierarchy, preserve the class where each member was declared.

### Member records

Member records use `MemberType` to distinguish `Property`, `Function`, `Event`, and `Callback`. Depending on the member, fields may include:
- `Name`, `Category`, and `Tags`;
- `ValueType` for properties;
- `Parameters` and `ReturnType` for functions/callbacks;
- `Security`, either a single security string or a read/write object;
- `Capabilities`, `WriteCapabilities`, `ThreadSafety`, and `CurrentThreadSafety`;
- `IsPublic`, `IsUserFacing`, `IsScriptable`, `IsReplicated`, and `IsSerialized`;
- `SimulationAccess`, `ReleaseState`, `ReplacedWith`, `Deprecated`, `IsAsync`, `IsYieldable`, and `IsCustom`;
- `Default`, `CanYield`, and other metadata where applicable.

Type objects use `Name` and `Category`. A category can identify a class, enum, primitive, datatype, or another API type. Do not assume every type object has a class name or that every member has every metadata field.

For property security, read and write permissions can differ. A consumer should preserve both values and should not collapse them into one permission.

### Enum records

Enum records contain `Name` and `Items`. Each item has its own name and numeric value, with additional metadata where present. Do not assume enum item ordering is alphabetic; preserve source order when it is semantically relevant.

## Engine API manifest

File: `data/roblox-engine-api-manifest.json`

The manifest contains:
- `schemaVersion` and `generatedAt`;
- `sources.fullApiDump` for the precise typed signature baseline and `sources.currentMetadataOverlay` for newer metadata;
- `description` and `sources`;
- `counts` for the full dump and public documentation;
- `publicDocumentationNames` for published category name indexes;
- `fullDumpClassNames` and `fullDumpEnumNames`;
- `interpretation`, `referenceFiles`, and `coverageNotes`.

The manifest is a generated index and provenance record. It is not a replacement for member-level data in the Full API Dump or the full text in the official reference bundles.

## Engine signature difference report

`data/roblox-engine-type-differences.json` records type-label differences between the precise Full-API-Dump signature baseline and the current API-Dump-2 metadata. It contains source commit references plus two arrays: `primaryTypeDifferences` for property/return types and `parameterTypeDifferences` for argument types. The manifest's `typeComparison` object records the expected counts. Differences are review items, not automatic type replacements. API-Dump-2 argument records do not include parameter names, so named parameter signatures remain sourced from the precise Full-API-Dump baseline. Function members may also contain `ApiDump2ReturnTypes`, the complete raw result-type list from API-Dump-2. This preserves multi-value returns without overwriting the precise baseline `ReturnType`. The difference report includes `returnArityDifferences` for genuine count mismatches and `multiReturnMethods` for methods with multiple returns in both sources. Each difference retains the baseline/current type, the matching official Creator Docs type when present, and a `referenceStatus` (`baseline-matches`, `current-matches`, `matches-neither`, or `not-documented`). It also records whether the class page, member/method, and parameter entry were present. `referenceAudit` summarizes status totals and documentation-entry coverage for both arrays.

## Official Creator Hub reference bundles

The generated bundle list is stored in `manifest.referenceFiles` in `data/roblox-engine-api-manifest.json`. Current shards use these names:

- `data/roblox-engine-reference-classes-NN.json`
- `data/roblox-engine-reference-datatypes-NN.json`
- `data/roblox-engine-reference-enums-NN.json`
- `data/roblox-engine-reference-globals-NN.json`
- `data/roblox-engine-reference-libraries-NN.json`

Each bundle contains `sourceCommit`, `category`, and `items`. The `items` object maps each original YAML filename to the unmodified Creator Docs YAML content. The current snapshot bundles all 649 class pages, 49 datatype pages, 522 enum pages, 2 global reference files, and 11 library pages. Shards contain at most 25 pages each.

Use the manifest's `referenceFiles` list instead of hard-coding shard names. Preserve the original YAML text intact; it is source documentation, not a normalized member database. The sync script fetches all pages from one pinned Creator Docs commit and refuses to write a partial bundle if any page is missing.

## Open Cloud OpenAPI and manifest

Files:
- `data/roblox-open-cloud-openapi.json`
- `data/roblox-open-cloud-api-manifest.json`

The OpenAPI document follows OpenAPI 3.x structure and includes paths, operations, schemas, tags, components, and security declarations.

The manifest contains:
- `schemaVersion`, `generatedAt`, and `source`;
- `counts`, `securitySchemes`, and `scopes`;
- `operations`, a flattened index of operation records.

Operation index records include `path`, `method`, `operationId`, `summary`, `tags`, and `deprecated`, plus stability, scopes, security, rate limits, Engine usability, deprecation details, alternatives, documentation links, and Lua equivalents when supplied. The full OpenAPI document is required to inspect request/response bodies, parameters, schema definitions, and exact security requirements. The compact manifest is intended for search and navigation.

## Consumer requirements

1. Treat absent fields as unknown or not supplied; do not fabricate defaults.
2. Preserve source casing and exact enum/class/member names.
3. Resolve class inheritance explicitly and protect against cycles.
4. Preserve security, capability, thread-safety, deprecation, and hidden metadata.
5. Distinguish published public reference names from the broader Studio dump.
6. Distinguish Engine API operations from Open Cloud operations.
7. Validate regenerated data and update the count tables and source provenance together.

For query commands and interpretation examples, see [the API Reference Guide](API_REFERENCE_GUIDE.md). For the current snapshot counts and sources, see [the Full Roblox API Inventory](ROBLOX_API_COVERAGE.md).
