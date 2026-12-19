# Fairwell API Compatibility Engine

**Status:** Database-backed API analysis with bounded Luau type inference and autocomplete  
**Reviewed:** 2026-12-18  
**Runtime:** Node.js 18+; zero third-party dependencies

The compatibility engine is a conservative, source-level Luau/Roblox API checker backed by the repository’s pinned Full API Dump. It is designed to identify API/context mistakes before a script is run. It is not a Luau compiler, Roblox emulator, security scanner, or proof that a script will behave correctly in Studio.

## Run it

From the repository root:

```sh
node tools/api-compat/index.mjs path/to/script.lua --context client
node tools/api-compat/index.mjs path/to/script.lua --context server --json
node tools/api-compat/index.mjs --help
```

Contexts: `client`, `server`, `plugin`, or `unknown` (default). The process exits with code 1 when errors are found, 0 when no errors are found, and 2 for usage/context errors.

## Current checks

| Code | Severity | Detection |
|---|---|---|
| FWAPI001 | Error | `Players.LocalPlayer` used outside client context |
| FWAPI002 | Error | `UserInputService` or `ContextActionService` used outside client context |
| FWAPI003 | Error | Client-only RunService PreRender/BindToRenderStep APIs used outside client context |
| FWAPI004 | Warning | Deprecated GuiObject tween methods; suggests TweenService |
| FWAPI005 | Warning | Function literal passed to a remote method, where the remote service type is known |
| FWAPI006 | Error | Attempt to construct Tween with `Instance.new("Tween")` |
| FWAPI007 | Error | Server-only HttpService network request method used from client context |
| FWAPI008 | Warning | Superseded RunService frame event used instead of its current replacement |
| FWAPI100 | Error | Known nonstandard executor global used as a global identifier |
| FWAPI101 | Warning | Member not found on a statically inferred Roblox class in the pinned API dump |
| FWAPI102 | Error / warning | Member is restricted by security, NotScriptable, or Hidden metadata |
| FWAPI103 | Warning | Member is tagged Deprecated in the pinned API dump |
| FWAPI104 | Error | `Instance.new()` names an unknown or NotCreatable class |
| FWAPI105 | Error | Known API method called with fewer than its required arguments |
| FWAPI106 | Error | Obvious primitive literal or inferred primitive argument type conflicts with the documented signature |\n| FWAPI107 | Error | Statically known Roblox class argument is incompatible with the documented parameter class, accounting for inheritance |

The engine now loads the pinned Full API Dump through `api-database.mjs`. It resolves inherited members across the class hierarchy and checks metadata for security, Hidden, Deprecated, NotScriptable, and class creation restrictions. The analyzer resolves simple service aliases declared with `game:GetService("ServiceName")`, `Instance.new("ClassName")` aliases, explicit RemoteEvent/RemoteFunction type annotations, plus the `workspace` global. The output includes the API snapshot counts and statically detected classes. The analyzer recognizes explicit class annotations (`local item: Frame`) and propagates class types through simple property-return expressions such as `Players.LocalPlayer`. Database helpers expose property value types, method return types, parameter metadata, and prefix-filtered class/enum suggestions. `autocomplete.mjs` provides a CLI for editor integrations. The analyzer also recognizes explicit class annotations (`local item: Frame`) and propagates class types through simple property-return expressions such as `Players.LocalPlayer`. The exported database helpers expose property value types, method return types, parameter metadata, and prefix-filtered class/enum suggestions. `autocomplete.mjs` provides a CLI for editor integrations. GUI class aliases created with `Instance.new()` are mapped to the `GuiObject` base class for deprecation checks. It ignores line comments, long-bracket comments, quoted strings, long-bracket strings, and backtick strings so embedded examples and text do not trigger symbol checks.

## Output contract

The exported `analyze(source, { context })` function returns a JSON-serializable object with:
- `schemaVersion`, `analyzer`, and selected `context`;
- `detectedServices`;
- summary counts for errors, warnings, and informational diagnostics;
- diagnostics with stable rule code, severity, message, and 1-based line/column.

The analyzer CLI supports human-readable output and `--json` for editor/build integrations. Autocomplete commands:

```sh
node tools/api-compat/autocomplete.mjs members Frame an
node tools/api-compat/autocomplete.mjs enum UserInputType Mouse
```

## Important limitations

- This is a lexical, pattern-based analyzer, not a full Luau parser or type checker.
- Service alias inference is intentionally narrow. Aliases created through helper functions, reassignment, dynamic service names, table indirection, or complex expressions may not be recognized.
- Remote serialization checks require a receiver recognized through `Instance.new("RemoteEvent"|"RemoteFunction")` or an explicit local type annotation. It does not infer types through arbitrary Instance paths such as `WaitForChild()` or complex container traversal.
- Inheritance and member metadata are resolved for statically typed aliases. Type inference currently covers explicit class annotations, `Instance.new()`, service aliases, and short property-return chains; it is not a full Luau type checker. Variables assigned through helper functions, `WaitForChild()`, dynamic names, table indirection, reassignment, or complex expressions are not reliably typed.
- Member existence checks are warnings because a lexical analyzer cannot prove the receiver type in every dynamic Luau program. A warning can be a false positive when a value is a custom table or dynamically typed object.
- Security checks use the metadata in the pinned Studio dump and are conservative; they are not a substitute for testing in the target Roblox execution context. Capabilities, overload resolution, expression-level argument type checking, and full client/server replication semantics are not yet implemented. Parameter and return type metadata is available to editor tooling. The analyzer also checks missing required method arguments and high-confidence primitive literal mismatches; it checks known Roblox class arguments against documented parameter classes with inheritance-aware assignability, but does not yet perform general expression or union/subtype checking.
- The database is a pinned snapshot, not a live Roblox API feed. Refresh the dump and run the validator when Roblox publishes changes.
- No diagnostic means only that none of the implemented rules matched. It does not mean Roblox compatibility.
- The analyzer never executes user code and never attempts executor injection, exploit APIs, or security bypasses.

## Rule maintenance

1. Verify a rule against the current Roblox Creator reference before adding it.
2. Include the exact class/member, context, severity, stable code, and a minimal fixture.
3. Add positive and negative tests to prevent false positives.
4. Keep uncertain or incomplete behavior as a warning, not a hard error.
5. Do not mark an API supported in the runtime merely because the analyzer recognizes its name.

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
