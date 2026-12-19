# Fairwell API Compatibility Engine

**Status:** Database-backed API analysis with bounded Luau type inference  
**Reviewed:** 2026-12-19  
**Runtime:** Node.js 18+; zero third-party dependencies

The compatibility engine is a conservative, source-level Luau/Roblox API checker backed by the repository's pinned Studio Full API Dump. It identifies selected API and execution-context mistakes before a script is run. It is not a Luau compiler, complete type checker, Roblox emulator, security scanner, or proof that a script will behave correctly in Studio.

## Run it

From the repository root:

```sh
node tools/api-compat/index.mjs path/to/script.lua --context client
node tools/api-compat/index.mjs path/to/script.lua --context server --json
node tools/api-compat/index.mjs --help
```

Contexts: `client`, `server`, `plugin`, or `unknown` (default). The process exits with code 1 when errors are found, 0 when no errors are found, and 2 for usage or context errors.

## Diagnostic rule catalog

| Code | Severity | Detection |
|---|---|---|
| FWAPI001 | Error | `Players.LocalPlayer` used outside client context |
| FWAPI002 | Error | `UserInputService` or `ContextActionService` used outside client context |
| FWAPI003 | Error | Client-only RunService PreRender/BindToRenderStep APIs used outside client context |
| FWAPI004 | Warning | Deprecated GuiObject tween methods; suggests TweenService |
| FWAPI005 | Warning | Function literal passed to a known remote method |
| FWAPI006 | Error | Attempt to construct Tween with `Instance.new("Tween")` |
| FWAPI007 | Error | Server-only HttpService network request method used from client context |
| FWAPI008 | Warning | Superseded RunService frame event used instead of its current replacement |
| FWAPI100 | Error | Known nonstandard executor global used as a global identifier |
| FWAPI101 | Warning | Member not found on a statically inferred Roblox class in the pinned API dump |
| FWAPI102 | Error / warning | Member is restricted by security, NotScriptable, Hidden, or non-public/non-user-facing metadata |
| FWAPI103 | Warning | Member is tagged Deprecated in the pinned API dump |
| FWAPI104 | Error | `Instance.new()` names an unknown or NotCreatable class |
| FWAPI105 | Error | Known API method called with fewer than its required arguments |
| FWAPI106 | Error | Obvious primitive literal or inferred primitive argument type conflicts with the documented signature |
| FWAPI107 | Error | Statically known Roblox class argument is incompatible with the documented parameter class, accounting for inheritance |
| FWAPI108 | Warning | Method is marked Ephemeral and may change or be removed without a deprecation period |

Severity is rule-defined and may be downgraded for some context-sensitive metadata checks. A diagnostic is emitted only when the analyzer has enough evidence for the implemented rule.

The file `tools/api-compat/rules.json` stores the declarative service/member context rules, unsupported-global names, and known-service list used by the analyzer. It is not the complete diagnostic catalog: rules that require token parsing, API metadata, argument inference, or class assignability are implemented in `index.mjs`. Keep this distinction clear when extending the rule set.

## Type and receiver inference

The analyzer uses token-based patterns and the API database. Current inference includes:
- service aliases from `game:GetService("ServiceName")`;
- class aliases from `Instance.new("ClassName")`;
- explicit local class annotations, such as `local panel: Frame`;
- the `workspace` global;
- selected property-return chains, such as `Players.LocalPlayer`;
- selected method return types when the receiver and method are statically known;
- simple primitive literal types and known primitive aliases for method arguments.

Class argument checks use the stored superclass chain. A value whose inferred class is a subclass of the documented parameter class is accepted. For example, a `Frame` can satisfy a parameter expecting `Instance`. Unknown types are not treated as incompatible.

The database resolves inherited members and retains the class on which each member was declared. It also exposes precise parameter/return types, public/user-facing/scriptable flags, capabilities, thread safety, replication/serialization metadata, release state, replacement hints, enum suggestions, access/security details, and class creation tags.

## Output contract

The exported `analyze(source, { context })` function returns a JSON-serializable object with:
- `schemaVersion`, `analyzer`, and selected `context`;
- `detectedServices` and statically detected classes;
- `apiSnapshot` with the class, enum, and member counts loaded by the analyzer;
- summary counts for errors, warnings, and informational diagnostics;
- diagnostics with stable rule code, severity, message, and 1-based line/column;
- rule-specific metadata where available, including receiver class, member, expected type, actual type, and suggestions.

The CLI supports human-readable output and `--json` for editor/build integrations.

## Related API tooling

```sh
# API-backed member and enum suggestions
node tools/api-compat/autocomplete.mjs members Frame an
node tools/api-compat/autocomplete.mjs enum UserInputType Mouse

# Full API lookup
node tools/api-compat/query-api.mjs class Frame --inherited
node tools/api-compat/query-api.mjs enum UserInputType
```

The editor service also exposes source-ranged diagnostics, completions, signature help, and hover information. See [Luau Editor Service](LUAU_EDITOR_SERVICE.md).

## Important limitations

- This is a lexical, pattern-based analyzer, not a full Luau parser or type checker.
- It does not perform complete overload resolution, union/intersection narrowing, generic inference, flow-sensitive type analysis, tuple/multiple-return analysis, or full expression evaluation.
- Service and class alias inference is intentionally narrow. Helper functions, reassignment, dynamic names, table indirection, complex property chains, and arbitrary expressions may not be recognized.
- Remote serialization checks require a receiver recognized through `Instance.new("RemoteEvent"|"RemoteFunction")` or an explicit local type annotation. It does not infer arbitrary Instance paths such as `WaitForChild()` or complex container traversal.
- Missing-argument checks depend on the signature metadata and the analyzer's current call parser. Variadic methods, overload-like signatures, and complex argument syntax can limit certainty.
- Member existence checks are warnings because dynamic Luau programs can use custom tables and metatables. A warning can be a false positive when the receiver is not actually a Roblox instance.
- Primitive and class argument diagnostics are emitted only for high-confidence inferred types. They do not validate every argument expression, enum, union, generic, or custom type.
- Security checks use metadata in the merged Studio dump. Ephemeral methods receive FWAPI108 warnings; non-public/non-user-facing and non-scriptable metadata is surfaced separately. The analyzer does not yet enforce every capability grant, plugin permission configuration, replication rule, or runtime policy.
- The database is a pinned snapshot, not a live Roblox API feed. Refresh it when Roblox publishes changes.
- No diagnostic means only that none of the implemented rules matched. It does not mean the script is Roblox-compatible.
- The analyzer never executes user code and does not implement executor injection, exploit APIs, or security bypasses.

## Rule maintenance

1. Verify the behavior against the current Roblox Creator reference before adding a rule.
2. Record the exact class/member, execution context, security metadata, severity, and stable rule code.
3. Add a minimal negative fixture and at least one positive fixture.
4. Add inheritance and unknown-type cases when a rule depends on inferred types.
5. Keep uncertain behavior as a warning or omit the diagnostic rather than emitting an unsupported hard error.
6. Run `node tools/api-compat/test.mjs` and `node tools/api-compat/editor-service.test.mjs`.
7. Do not mark an API supported in a Fairwell runtime merely because the analyzer recognizes its name.

## Official references

- [HttpService](https://create.roblox.com/docs/reference/engine/classes/HttpService)
- [RemoteEvent](https://create.roblox.com/docs/reference/engine/classes/RemoteEvent)
- [RemoteFunction](https://create.roblox.com/docs/reference/engine/classes/RemoteFunction)
- [RunService](https://create.roblox.com/docs/reference/engine/classes/RunService)
- [UserInputService](https://create.roblox.com/docs/reference/engine/classes/UserInputService)
- [ContextActionService](https://create.roblox.com/docs/reference/engine/classes/ContextActionService)
- [TweenService](https://create.roblox.com/docs/reference/engine/classes/TweenService)
- [GuiObject](https://create.roblox.com/docs/reference/engine/classes/GuiObject)
- [Client-server boundary](https://create.roblox.com/docs/scripting/security/client-server-boundary)
