# Fairwell Luau Editor Service

The editor service is a dependency-free Node.js module built on the pinned Roblox API database and compatibility analyzer. It provides editor-facing operations without executing Luau.

## Context-aware completions

```js
import { getCompletions } from "./tools/api-compat/editor-service.mjs";

const result = getCompletions(source, cursorOffset, { limit: 50 });
```

Supported completion contexts:
- Roblox class members after a known receiver, such as `Players.`, `frame.An`, or `player.`, including colon-form method completion such as `player:Ki`.
- Enum items after `Enum.EnumName.`.
- Receiver types inferred from `game:GetService()`, `Instance.new()`, explicit class annotations, typed function parameters, and short documented property-return chains.
- Lexical block scopes for `do`, `if`/`else`, loops, `repeat`, and functions, including local-variable shadowing and loop-variable lifetime.

The result includes a `kind`, the receiver or enum name, the inferred class, the current prefix, and API-backed suggestions. Unknown or dynamic receiver types return an empty result rather than guessed members.

## Editor diagnostics

```js
import { getEditorDiagnostics } from "./tools/api-compat/editor-service.mjs";

const result = getEditorDiagnostics(source, { context: "client" });
```

This wraps the compatibility analyzer and adds a source range to every diagnostic:
- 1-based line and column positions;
- zero-based UTF-16 source offsets;
- start and end positions suitable for editor underlines and navigation.

## API-backed signature help

```js
import { getSignatureHelp } from "./tools/api-compat/editor-service.mjs";

const result = getSignatureHelp(source, cursorOffset, { context: "client" });
```

For a statically inferred receiver inside a method call, signature help returns the documented parameter names and types, optional/default metadata, return type, API tags, access status, and the currently active parameter. Nested calls and table/array literals are accounted for when identifying the active argument. Unknown receivers and non-method calls return `{ kind: "none", signatures: [] }`.

## API-backed hover information

```js
import { getHoverInfo } from "./tools/api-compat/editor-service.mjs";

const result = getHoverInfo(source, cursorOffset, { context: "client" });
```

Hover information resolves a statically inferred receiver and returns the member kind, declaring class, property or return type, method parameters, deprecation/other API tags, and access/security metadata. Unknown receivers and unknown members return `{ kind: "none" }`.

## Limitations

This is an editor integration layer, not a full Luau language server. Binding inference is deliberately bounded: it tracks common lexical block scopes and shadowing, but does not fully model control-flow narrowing, arbitrary expressions, generic types, multiple-return semantics, or complete Luau syntax. It must not be treated as a replacement for the official Luau parser/type checker. The existing analyzer's documented false-positive and coverage limitations still apply.

Run its regression tests with:

```sh
node tools/api-compat/editor-service.test.mjs
```
