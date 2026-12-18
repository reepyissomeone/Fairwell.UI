# Fairwell API Compatibility Engine

**Status:** Initial static-analysis implementation  
**Reviewed:** 2026-12-18  
**Runtime:** Node.js 18+; zero third-party dependencies

The compatibility engine is a conservative, source-level Luau/Roblox API checker. It is designed to identify a small set of high-confidence API/context mistakes before a script is run. It is not a Luau compiler, Roblox emulator, security scanner, or proof that a script will behave correctly in Studio.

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

The engine currently resolves simple service aliases declared with `game:GetService("ServiceName")`, a limited set of `Instance.new("ClassName")` aliases, explicit RemoteEvent/RemoteFunction type annotations, plus the `workspace` global. GUI class aliases created with `Instance.new()` are mapped to the `GuiObject` base class for deprecation checks. It ignores line comments, long-bracket comments, quoted strings, long-bracket strings, and backtick strings so embedded examples and text do not trigger symbol checks.

## Output contract

The exported `analyze(source, { context })` function returns a JSON-serializable object with:
- `schemaVersion`, `analyzer`, and selected `context`;
- `detectedServices`;
- summary counts for errors, warnings, and informational diagnostics;
- diagnostics with stable rule code, severity, message, and 1-based line/column.

The CLI supports human-readable output and `--json` for editor/build integrations.

## Important limitations

- This is a lexical, pattern-based analyzer, not a full Luau parser or type checker.
- Service alias inference is intentionally narrow. Aliases created through helper functions, reassignment, dynamic service names, table indirection, or complex expressions may not be recognized.
- Remote serialization checks require a receiver recognized through `Instance.new("RemoteEvent"|"RemoteFunction")` or an explicit local type annotation. It does not infer types through arbitrary Instance paths such as `WaitForChild()` or complex container traversal.
- It does not resolve arbitrary class inheritance, property types, method overloads, capabilities, security tags, or all execution-context restrictions.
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


- [RunService](https://create.roblox.com/docs/reference/engine/classes/RunService)
- [UserInputService](https://create.roblox.com/docs/reference/engine/classes/UserInputService)
- [ContextActionService](https://create.roblox.com/docs/reference/engine/classes/ContextActionService)
- [TweenService](https://create.roblox.com/docs/reference/engine/classes/TweenService)
- [GuiObject](https://create.roblox.com/docs/reference/engine/classes/GuiObject)
- [Client-server boundary](https://create.roblox.com/docs/scripting/security/client-server-boundary)
