# Fairwell Luau Editor Service

The editor service is a dependency-free Node.js module built on the pinned Roblox API database and compatibility analyzer. It provides API-aware editor features without executing Luau. It is an editor assistance layer, not a complete Luau language server.

## Context-aware completions

```js
import { getCompletions } from "./tools/api-compat/editor-service.mjs";

const result = getCompletions(source, cursorOffset, { limit: 50 });
```

Supported completion contexts:
- Roblox class members after a known receiver, such as `Players.`, `frame.An`, or `player.`;
- colon-form method completion, such as `player:Ki`;
- enum items after `Enum.EnumName.`;
- receiver types inferred from `game:GetService()`, `Instance.new()`, explicit class annotations, typed function parameters, and selected documented property/method return expressions;
- lexical block scopes for `do`, `if`/`else`, loops, `repeat`, and functions, including local-variable shadowing and loop-variable lifetime.

The result includes a `kind`, receiver or enum name, inferred class, current prefix, and API-backed suggestions. Unknown or dynamic receiver types return an empty result rather than guessed members. Suggestions are drawn from the stored API snapshot and can include inherited members.

## Editor diagnostics

```js
import { getEditorDiagnostics } from "./tools/api-compat/editor-service.mjs";

const result = getEditorDiagnostics(source, { context: "client" });
```

This wraps the compatibility analyzer and adds a source range to every diagnostic:
- 1-based line and column positions;
- zero-based UTF-16 source offsets;
- start and end positions suitable for editor underlines and navigation.

Diagnostic codes, severities, and limitations are documented in [API Compatibility Engine](API_COMPATIBILITY_ENGINE.md). The editor service does not independently reclassify the underlying diagnostics.

## API-backed signature help

```js
import { getSignatureHelp } from "./tools/api-compat/editor-service.mjs";

const result = getSignatureHelp(source, cursorOffset, { context: "client" });
```

For a statically inferred receiver inside a method call, signature help returns:
- the documented method signature and parameter names/types;
- optional/default metadata and parameter descriptions where present;
- return type, the complete available return-type list, and API tags; multi-value signatures are preserved from API-Dump-2 where available;
- the currently active parameter index;
- whether the member is accessible in the requested context and the access reason.

Nested calls and table/array literals are accounted for when identifying the active argument. The current implementation returns a single database signature; it does not resolve multiple overload candidates. Unknown receivers and non-method calls return `{ kind: "none", signatures: [] }`.

## API-backed hover information

```js
import { getHoverInfo } from "./tools/api-compat/editor-service.mjs";

const result = getHoverInfo(source, cursorOffset, { context: "client" });
```

Hover information resolves a statically inferred receiver and returns:
- receiver and class name;
- member name, kind, and declaring class;
- property value type or method return type, including the complete available return-type list for multi-value methods;
- method parameters, optional/default metadata;
- API tags and access/security metadata.

Unknown receivers and unknown members return `{ kind: "none" }`. Hover information describes the pinned API metadata; it does not prove that a member is usable in the current live Roblox environment.

## Suggested editor integration

1. Call `getCompletions` when the user types after a recognized member separator or enum path.
2. Call `getSignatureHelp` while the cursor is inside a method argument list.
3. Call `getHoverInfo` when the cursor is on a recognized member expression.
4. Call `getEditorDiagnostics` after edits or on a debounced validation pass.
5. Pass the actual execution context (`client`, `server`, or `plugin`) when known; use `unknown` when the editor cannot determine it.
6. Treat unresolved receiver types as unknown instead of fabricating completion items.

All cursor offsets are JavaScript string offsets (UTF-16 code units), matching common editor APIs. Clamp offsets to the source bounds before calling the service.

## Limitations

- Binding inference tracks common lexical block scopes and shadowing but does not fully model control-flow narrowing, arbitrary expressions, generic types, or complete Luau syntax. Signature help preserves known multi-return lists, but tuple types are not propagated through arbitrary expressions.
- Completion, hover, and signature help require a receiver that can be inferred from the implemented patterns. Dynamic access and helper-returned values may not resolve.
- Signature help currently exposes the stored signature rather than selecting among overloads. Active-argument calculation handles nested delimiter groups but is not a full parser.
- Source ranges are derived from analyzer token locations and the associated member/symbol text. They are practical editor ranges, not a complete syntax tree.
- API metadata is pinned. New or changed Roblox members are not available until the repository's reference snapshots are refreshed.
- This service must not be treated as a replacement for the official Luau parser/type checker or Studio diagnostics.

## Tests

Run the editor-service regression suite from the repository root:

```sh
node tools/api-compat/editor-service.test.mjs
```

Run the analyzer suite as well:

```sh
node tools/api-compat/test.mjs
```
