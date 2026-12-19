import { analyze } from "./index.mjs";
import { hasClass, getMemberType, suggestMembers, getEnum, suggestEnumItems } from "./api-database.mjs";

function maskComments(source) {
  return source.replace(/--\[(=*)\[[\s\S]*?\]\1\]/g, match => match.replace(/[^\r\n]/g, " "))
    .replace(/--[^\r\n]*/g, match => " ".repeat(match.length));
}

function inferBindings(source) {
  source = maskComments(source);
  const bindings = new Map();
  const servicePattern = /(?:\blocal\s+)?([A-Za-z_]\w*)\s*=\s*game\s*:\s*GetService\s*\(\s*["']([A-Za-z_]\w*)["']\s*\)/g;
  const instancePattern = /(?:\blocal\s+)?([A-Za-z_]\w*)\s*=\s*Instance\s*\.\s*new\s*\(\s*["']([A-Za-z_]\w*)["']/g;
  const annotationPattern = /(?:\blocal\s+)?([A-Za-z_]\w*)\s*:\s*([A-Za-z_]\w*)/g;
  for (const [pattern, group] of [[servicePattern, 2], [instancePattern, 2], [annotationPattern, 2]]) {
    for (const match of source.matchAll(pattern)) {
      const name = match[1], type = match[group];
      if (hasClass(type)) bindings.set(name, type);
    }
  }

  const assignmentPattern = /(?:local\s+)?([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)\s*[.:]\s*([A-Za-z_]\w*)/g;
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    for (const match of source.matchAll(assignmentPattern)) {
      const [, target, receiver, member] = match;
      const receiverType = bindings.get(receiver);
      if (!receiverType) continue;
      const valueType = getMemberType(receiverType, member);
      if (valueType?.Category === "Class" && hasClass(valueType.Name) && bindings.get(target) !== valueType.Name) {
        bindings.set(target, valueType.Name);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return bindings;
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
  const bindings = inferBindings(source.slice(0, offset));
  const className = bindings.get(receiver) ?? (receiver === "workspace" ? "Workspace" : null);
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
