import { analyze } from "./index.mjs";
import { hasClass, getMemberType, suggestMembers, getEnum, suggestEnumItems, resolveMember, getMemberAccess } from "./api-database.mjs";

function maskComments(source) {
  const chars = source.split("");
  const blank = (start, end) => {
    for (let p = start; p < end; p++) if (chars[p] !== "\n" && chars[p] !== "\r") chars[p] = " ";
  };
  const longBracket = at => {
    if (source[at] !== "[") return null;
    let p = at + 1;
    while (source[p] === "=") p++;
    return source[p] === "[" ? { end: p + 1, close: "]" + source.slice(at + 1, p) + "]" } : null;
  };
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "'" || ch === '"' || ch === "\`") {
      const quote = ch;
      i++;
      while (i < source.length) {
        if (source[i] === "\\") { i += Math.min(2, source.length - i); continue; }
        if (source[i++] === quote) break;
      }
      continue;
    }
    if (ch === "[") {
      const long = longBracket(i);
      if (long) {
        const close = source.indexOf(long.close, long.end);
        i = close < 0 ? source.length : close + long.close.length;
        continue;
      }
    }
    if (source.startsWith("--", i)) {
      const start = i;
      i += 2;
      const long = longBracket(i);
      if (long) {
        i = long.end;
        const close = source.indexOf(long.close, i);
        i = close < 0 ? source.length : close + long.close.length;
      } else {
        while (i < source.length && source[i] !== "\n") i++;
      }
      blank(start, i);
      continue;
    }
    i++;
  }
  return chars.join("");
}

function tokenize(source) {
  const tokens = [];
  let i = 0;
  let line = 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\n") { line++; i++; continue; }
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === "'" || ch === '"' || ch === "\`") {
      const quote = ch;
      const start = i++;
      let value = "";
      while (i < source.length && source[i] !== quote) {
        if (source[i] === "\\" && i + 1 < source.length) {
          value += source[i + 1];
          i += 2;
        } else value += source[i++];
      }
      if (source[i] === quote) i++;
      tokens.push({ kind: "string", value, start, end: i, line });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i++;
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) i++;
      tokens.push({ kind: "identifier", value: source.slice(start, i), start, end: i, line });
      continue;
    }
    const pair = source.slice(i, i + 2);
    if (["::", "->", "==", "~=", "<=", ">=", ".."].includes(pair)) {
      tokens.push({ kind: "symbol", value: pair, start: i, end: i + 2, line });
      i += 2;
      continue;
    }
    tokens.push({ kind: "symbol", value: ch, start: i, end: i + 1, line });
    i++;
  }
  return tokens;
}

function inferExpressionType(tokens, bindings) {
  if (!tokens.length) return null;
  const values = tokens.map(token => token.value);
  if (values[0] === "game" && values[1] === ":" && values[2] === "GetService" &&
      values[3] === "(" && tokens[4]?.kind === "string") {
    const name = tokens[4].value;
    return hasClass(name) ? name : null;
  }
  if (values[0] === "Instance" && values[1] === "." && values[2] === "new" &&
      values[3] === "(" && tokens[4]?.kind === "string") {
    const name = tokens[4].value;
    return hasClass(name) ? name : null;
  }
  let type = bindings.get(values[0])?.type ?? (values[0] === "workspace" ? "Workspace" : null);
  if (!type) return null;
  let i = 1;
  while (i + 1 < values.length) {
    if ((values[i] !== "." && values[i] !== ":") || tokens[i + 1]?.kind !== "identifier") break;
    const member = getMemberType(type, values[i + 1]);
    if (member?.Category !== "Class" || !hasClass(member.Name)) return null;
    type = member.Name;
    i += 2;
  }
  return type;
}

function inferVisibleBindings(source, cursorOffset = source.length) {
  const prefix = maskComments(source.slice(0, cursorOffset));
  const tokens = tokenize(prefix);
  const scopes = [{ id: 0, parent: null, bindings: new Map(), kind: "root" }];
  const active = [0];
  let nextScopeId = 1;
  let pendingLoopNames = [];
  const scopeById = () => scopes.find(scope => scope.id === active[active.length - 1]);
  const pushScope = kind => {
    const scope = { id: nextScopeId++, parent: active[active.length - 1], bindings: new Map(), kind };
    scopes.push(scope);
    active.push(scope.id);
  };
  const popScope = () => { if (active.length > 1) active.pop(); };
  const visibleBindings = () => {
    const result = new Map();
    for (const id of active) {
      const scope = scopes.find(item => item.id === id);
      for (const [name, binding] of scope.bindings) result.set(name, binding);
    }
    return result;
  };
  const resolveScope = name => {
    for (let i = active.length - 1; i >= 0; i--) {
      const scope = scopes.find(item => item.id === active[i]);
      if (scope.bindings.has(name)) return scope;
    }
    return null;
  };
  const addBinding = (scope, name, type, offset) => {
    scope.bindings.set(name, { type: type && hasClass(type) ? type : null, offset });
  };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const value = token.value;

    if (value === "function") {
      pushScope("function");
      let open = i + 1;
      while (open < tokens.length && tokens[open].value !== "(") open++;
      if (tokens[open]?.value === "(") {
        for (let p = open + 1; p < tokens.length && tokens[p].value !== ")"; p++) {
          if (tokens[p].kind === "identifier" && tokens[p + 1]?.value === ":" &&
              tokens[p + 2]?.kind === "identifier") {
            addBinding(scopeById(), tokens[p].value, tokens[p + 2].value, tokens[p].start);
          }
        }
      }
      continue;
    }
    if (value === "then") { pushScope("branch"); continue; }
    if (value === "do") {
      pushScope("loop");
      for (const item of pendingLoopNames) addBinding(scopeById(), item.name, null, item.offset);
      pendingLoopNames = [];
      continue;
    }
    if (value === "repeat") { pushScope("repeat"); continue; }
    if (value === "else" || value === "elseif") {
      if (scopeById()?.kind === "branch") popScope();
      if (value === "else") pushScope("branch");
      continue;
    }
    if (value === "end" || value === "until") { popScope(); continue; }

    if (value === "local") {
      if (tokens[i + 1]?.value === "function") {
        const name = tokens[i + 2];
        if (name?.kind === "identifier") addBinding(scopeById(), name.value, null, name.start);
        continue;
      }
      const names = [];
      const declarationLine = token.line;
      let p = i + 1;
      while (tokens[p]?.kind === "identifier" &&
          (tokens[p].line === declarationLine || tokens[p - 1]?.value === ",")) {
        const name = tokens[p++];
        let annotation = null;
        if (tokens[p]?.value === ":" && tokens[p].line === name.line) {
          if (tokens[p + 1]?.kind === "identifier" && tokens[p + 1].line === name.line) {
            annotation = tokens[p + 1].value;
            p += 2;
          }
        }
        names.push({ name: name.value, annotation, offset: name.start });
        if (tokens[p]?.value !== ",") break;
        p++;
      }
      if (tokens[p]?.value === "=") {
        const expression = [];
        p++;
        const expressionLine = tokens[p]?.line;
        while (p < tokens.length && tokens[p].value !== ";" && tokens[p].line === expressionLine &&
          !(tokens[p].kind === "identifier" && ["end", "then", "else", "elseif", "until"].includes(tokens[p].value))) {
          expression.push(tokens[p++]);
        }
        const inferred = inferExpressionType(expression, visibleBindings());
        for (const [index, item] of names.entries()) {
          addBinding(scopeById(), item.name, item.annotation ?? (index === 0 ? inferred : null), item.offset);
        }
      } else {
        for (const item of names) addBinding(scopeById(), item.name, item.annotation, item.offset);
      }
      continue;
    }

    if (value === "for") {
      pendingLoopNames = [];
      for (let p = i + 1; p < tokens.length && tokens[p].value !== "=" && tokens[p].value !== "in"; p++) {
        if (tokens[p].kind === "identifier" && tokens[p - 1]?.value !== ".") {
          pendingLoopNames.push({ name: tokens[p].value, offset: tokens[p].start });
        }
      }
      continue;
    }

    if (token.kind === "identifier" && tokens[i + 1]?.value === "=") {
      const targetScope = resolveScope(value);
      if (!targetScope) continue;
      const expression = [];
      let p = i + 2;
      const expressionLine = tokens[p]?.line;
      while (p < tokens.length && tokens[p].value !== ";" && tokens[p].line === expressionLine &&
        !(tokens[p].kind === "identifier" && ["end", "then", "else", "elseif", "until"].includes(tokens[p].value))) {
        expression.push(tokens[p++]);
      }
      const inferred = inferExpressionType(expression, visibleBindings());
      if (inferred) targetScope.bindings.set(value, { type: inferred, offset: token.start });
    }
  }
  return visibleBindings();
}
function isCommentOrString(source, offset) {
  const lineStart = source.lastIndexOf("\n", offset - 1) + 1;
  const linePrefix = source.slice(lineStart, offset);
  if (/^\s*--/.test(linePrefix)) return true;
  let quote = null, escaped = false;
  for (const ch of linePrefix) {
    if (escaped) { escaped = false; continue; }
    if (quote && ch === "\\") { escaped = true; continue; }
    if (quote) { if (ch === quote) quote = null; }
    else if (ch === "'" || ch === '"' || ch === "`") quote = ch;
  }
  return quote !== null;
}

export function getCompletions(source, cursorOffset = source.length, options = {}) {
  const offset = Math.max(0, Math.min(source.length, cursorOffset));
  const before = source.slice(0, offset);
  if (isCommentOrString(source, offset)) return { kind: "none", prefix: "", results: [] };
  const limit = Math.max(1, Math.min(100, options.limit ?? 50));
  const maskedBefore = maskComments(before);
  const lineBefore = maskedBefore.slice(maskedBefore.lastIndexOf("\n") + 1);

  const enumMatch = lineBefore.match(/\bEnum\.([A-Za-z_]\w*)\.([A-Za-z_]\w*)?$/);
  if (enumMatch) {
    const [, enumName, prefix = ""] = enumMatch;
    if (!getEnum(enumName)) return { kind: "enum", enumName, prefix, results: [] };
    return { kind: "enum", enumName, prefix, results: suggestEnumItems(enumName, prefix, limit) };
  }

  const memberMatch = lineBefore.match(/\b([A-Za-z_]\w*)\s*([.:])\s*([A-Za-z_]\w*)?$/);
  if (!memberMatch) return { kind: "none", prefix: "", results: [] };
  const [, receiver, separator, prefix = ""] = memberMatch;
  const bindings = inferVisibleBindings(source, offset);
  const className = bindings.get(receiver)?.type ?? (receiver === "workspace" ? "Workspace" : null);
  if (!className) return { kind: "member", receiver, prefix, className: null, results: [] };
  return { kind: "member", receiver, separator, className, prefix, results: suggestMembers(className, prefix, { limit }) ?? [] };
}

export function getEditorDiagnostics(source, options = {}) {
  const result = analyze(source, options);
  const lineStarts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === "\n") lineStarts.push(i + 1);
  const diagnostics = result.diagnostics.map(item => {
    const startOffset = (lineStarts[item.line - 1] ?? 0) + item.column - 1;
    const tokenText = item.member ?? item.symbol ?? item.className ?? "";
    const endOffset = Math.min(source.length, startOffset + Math.max(1, tokenText.length));
    const endLine = source.slice(0, endOffset).split("\n").length;
    const lastNewline = source.lastIndexOf("\n", endOffset - 1);
    const endColumn = endOffset - lastNewline;
    return {
      ...item,
      range: {
        start: { line: item.line, column: item.column, offset: startOffset },
        end: { line: endLine, column: endColumn, offset: endOffset }
      }
    };
  });
  return { ...result, diagnostics };
}


export function getSignatureHelp(source, cursorOffset = source.length, options = {}) {
  const offset = Math.max(0, Math.min(source.length, cursorOffset));
  if (isCommentOrString(source, offset)) return { kind: "none", signatures: [] };
  const tokens = tokenize(maskComments(source.slice(0, offset)));
  const stack = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].value === "(") stack.push(i);
    else if (tokens[i].value === ")") stack.pop();
  }
  const bindings = inferVisibleBindings(source, offset);
  let selected = null;
  for (let s = stack.length - 1; s >= 0; s--) {
    const openIndex = stack[s];
    const memberToken = tokens[openIndex - 1];
    const separatorToken = tokens[openIndex - 2];
    const receiverToken = tokens[openIndex - 3];
    if (memberToken?.kind !== "identifier" ||
        (separatorToken?.value !== "." && separatorToken?.value !== ":") ||
        receiverToken?.kind !== "identifier") continue;
    const receiver = receiverToken.value;
    const className = bindings.get(receiver)?.type ?? (receiver === "workspace" ? "Workspace" : null);
    if (!className) continue;
    const member = resolveMember(className, memberToken.value);
    if (!member || member.MemberType !== "Function") continue;
    selected = { openIndex, className, memberName: memberToken.value, separator: separatorToken.value, member };
    break;
  }
  if (!selected) return { kind: "none", signatures: [] };

  let activeParameter = 0, depth = 0;
  for (let i = selected.openIndex + 1; i < tokens.length; i++) {
    const value = tokens[i].value;
    if (value === "(" || value === "{" || value === "[") depth++;
    else if (value === ")" || value === "}" || value === "]") depth--;
    else if (value === "," && depth === 0) activeParameter++;
  }

  const { className, memberName, separator, member } = selected;
  const access = getMemberAccess(member, options.context ?? "unknown");
  const parameters = (member.Parameters ?? []).map((parameter, index) => ({
    index,
    name: parameter.Name,
    type: parameter.Type?.Name ?? parameter.Type?.Category ?? "unknown",
    optional: Object.prototype.hasOwnProperty.call(parameter, "Default"),
    defaultValue: parameter.Default ?? null,
    description: parameter.Description ?? null
  }));
  const baselineReturnTypes = Array.isArray(member.ReturnType) ? member.ReturnType : member.ReturnType ? [member.ReturnType] : [];
  const signature = {
    label: `${className}${separator}${memberName}(${parameters.map(parameter => `${parameter.name}: ${parameter.type}${parameter.optional ? "?" : ""}`).join(", ")})`,
    parameters,
    returnType: baselineReturnTypes[0]?.Name ?? baselineReturnTypes[0]?.Category ?? "unknown",
    returnTypes: baselineReturnTypes.length ? baselineReturnTypes : (member.ApiDump2ReturnTypes ?? member.ReturnTypes ?? []),
    apiDump2ReturnTypes: member.ApiDump2ReturnTypes ?? [],
    tags: Array.isArray(member.Tags) ? member.Tags : [],
    isPublic: member.IsPublic ?? null,
    isUserFacing: member.IsUserFacing ?? null,
    isScriptable: member.IsScriptable ?? null,
    capabilities: member.Capabilities ?? [],
    writeCapabilities: member.WriteCapabilities ?? [],
    threadSafety: member.ThreadSafety ?? null,
    currentThreadSafety: member.CurrentThreadSafety ?? null,
    releaseState: member.ReleaseState ?? null,
    replacedWith: member.ReplacedWith ?? null,
    deprecated: member.Deprecated === true
  };
  return {
    kind: "signature",
    className,
    member: memberName,
    separator,
    activeParameter: Math.min(activeParameter, Math.max(0, parameters.length - 1)),
    accessible: access.allowed,
    accessReason: access.reason,
    signature,
    signatures: [signature]
  };
}


export function getHoverInfo(source, cursorOffset = source.length, options = {}) {
  const offset = Math.max(0, Math.min(source.length, cursorOffset));
  if (isCommentOrString(source, offset)) return { kind: "none" };
  const before = maskComments(source.slice(0, offset));
  const lineBefore = before.slice(before.lastIndexOf("\n") + 1);
  const match = lineBefore.match(/\b([A-Za-z_]\w*)\s*([.:])\s*([A-Za-z_]\w*)$/);
  if (!match) return { kind: "none" };
  const [, receiver, separator, memberName] = match;
  const bindings = inferVisibleBindings(source, offset);
  const className = bindings.get(receiver)?.type ?? (receiver === "workspace" ? "Workspace" : null);
  if (!className) return { kind: "none" };
  const member = resolveMember(className, memberName);
  if (!member) return { kind: "none" };
  const access = getMemberAccess(member, options.context ?? "unknown");
  const baselineReturnTypes = Array.isArray(member.ReturnType) ? member.ReturnType : member.ReturnType ? [member.ReturnType] : [];
  const type = member.MemberType === "Property" ? member.ValueType : baselineReturnTypes[0] ?? null;
  return {
    kind: "hover",
    receiver,
    separator,
    className,
    member: memberName,
    memberType: member.MemberType,
    definedOn: member.DefinedOn ?? className,
    valueType: member.MemberType === "Property" ? type ?? null : null,
    returnType: member.MemberType === "Function" ? type ?? null : null,
    returnTypes: member.MemberType === "Function" ? (baselineReturnTypes.length ? baselineReturnTypes : (member.ApiDump2ReturnTypes ?? member.ReturnTypes ?? [])) : [],
    apiDump2ReturnTypes: member.MemberType === "Function" ? (member.ApiDump2ReturnTypes ?? []) : [],
    parameters: (member.Parameters ?? []).map(parameter => ({
      name: parameter.Name,
      type: parameter.Type ?? null,
      optional: Object.prototype.hasOwnProperty.call(parameter, "Default"),
      defaultValue: parameter.Default ?? null
    })),
    tags: Array.isArray(member.Tags) ? member.Tags : [],
    isPublic: access.isPublic,
    isUserFacing: access.isUserFacing,
    isScriptable: access.isScriptable,
    capabilities: access.capabilities,
    writeCapabilities: access.writeCapabilities,
    threadSafety: access.threadSafety,
    currentThreadSafety: access.currentThreadSafety,
    releaseState: access.releaseState,
    replacedWith: access.replacedWith,
    deprecated: access.deprecated,
    access: { allowed: access.allowed, reason: access.reason, security: access.security }
  };
}
