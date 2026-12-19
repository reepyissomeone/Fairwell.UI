#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { getApiSnapshot, hasClass, resolveMember, getMemberAccess, getClassAccess, getMemberType, isClassAssignableTo } from "./api-database.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const GUI_OBJECT_CLASSES = new Set(["Frame", "TextLabel", "TextButton", "ImageLabel", "ImageButton", "ScrollingFrame", "ViewportFrame", "CanvasGroup"]);
const rules = JSON.parse(await readFile(path.join(here, "rules.json"), "utf8"));

function lex(source) {
  const tokens = [];
  let i = 0, line = 1, column = 1;
  const push = (type, value, startLine, startColumn) => tokens.push({ type, value, line: startLine, column: startColumn });
  const advance = () => {
    const ch = source[i++];
    if (ch === "\n") { line++; column = 1; } else column++;
    return ch;
  };
  const longBracket = () => {
    if (source[i] !== "[") return null;
    let j = i + 1;
    while (source[j] === "=") j++;
    if (source[j] !== "[") return null;
    return { openerLength: j - i + 1, closer: "]" + source.slice(i + 1, j) + "]" };
  };
  const consumeLongBracket = closer => {
    let value = "";
    while (i < source.length && !source.startsWith(closer, i)) value += advance();
    if (source.startsWith(closer, i)) for (let n = 0; n < closer.length; n++) advance();
    return value;
  };
  while (i < source.length) {
    const ch = source[i], next = source[i + 1];
    if (/\s/.test(ch)) { advance(); continue; }
    const startLine = line, startColumn = column;
    if (ch === "-" && next === "-") {
      advance(); advance();
      const long = longBracket();
      if (long) {
        for (let n = 0; n < long.openerLength; n++) advance();
        consumeLongBracket(long.closer);
      } else {
        while (i < source.length && source[i] !== "\n") advance();
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = advance(); let value = "", closed = false;
      while (i < source.length) {
        const c = advance();
        if (c === quote) { closed = true; break; }
        if (c === "\\" && i < source.length) {
          const escaped = advance();
          value += ({ n:"\n", r:"\r", t:"\t" })[escaped] ?? escaped;
        } else value += c;
      }
      push(closed ? "string" : "invalid-string", value, startLine, startColumn);
      continue;
    }
    if (ch === "[") {
      const long = longBracket();
      if (long) {
        for (let n = 0; n < long.openerLength; n++) advance();
        const value = consumeLongBracket(long.closer);
        push("string", value, startLine, startColumn);
        continue;
      }
    }
    if (ch === "`") {
      advance(); let value = "";
      while (i < source.length) {
        const c = advance();
        if (c === "`") break;
        if (c === "\\" && i < source.length) value += advance();
        else value += c;
      }
      push("string", value, startLine, startColumn);
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let value = "";
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) value += advance();
      push("identifier", value, startLine, startColumn);
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let value = "";
      while (i < source.length && /[A-Za-z0-9_.]/.test(source[i])) value += advance();
      push("number", value, startLine, startColumn);
      continue;
    }
    push("punctuation", advance(), startLine, startColumn);
  }
  return tokens;
}

function countCallArguments(tokens, openIndex) {
  let parens = 0, braces = 0, brackets = 0, count = 0, hasValue = false;
  for (let i = openIndex + 1; i < tokens.length; i++) {
    const value = tokens[i].value;
    if (value === "(") parens++;
    else if (value === ")") {
      if (parens === 0 && braces === 0 && brackets === 0) return hasValue ? count + 1 : count;
      parens--;
    } else if (value === "{") braces++;
    else if (value === "}") braces--;
    else if (value === "[") brackets++;
    else if (value === "]") brackets--;
    else if (value === "," && parens === 0 && braces === 0 && brackets === 0) {
      count++;
      hasValue = false;
      continue;
    }
    hasValue = true;
  }
  return hasValue ? count + 1 : count;
}

function primitiveArgumentType(token) {
  if (!token) return null;
  if (token.type === "string") return "string";
  if (token.type === "number") return "number";
  if (token.type === "identifier" && (token.value === "true" || token.value === "false")) return "bool";
  return null;
}


function inferArgumentType(tokens, start, end, aliases) {
  const expression = tokens.slice(start, end);
  if (expression.length === 1) return primitiveArgumentType(expression[0]) ??
    (expression[0].type === "identifier" ? aliases.get(expression[0].value) ?? null : null);
  if (expression[0]?.value === "Instance" && expression[1]?.value === "." &&
      expression[2]?.value === "new" && expression[3]?.value === "(" &&
      expression[4]?.type === "string") return expression[4].value;
  if (expression[0]?.value === "game" && expression[1]?.value === ":" &&
      expression[2]?.value === "GetService" && expression[3]?.value === "(" &&
      expression[4]?.type === "string") return expression[4].value;
  if (expression[0]?.type === "identifier") {
    let type = aliases.get(expression[0].value) ??
      (expression[0].value === "workspace" ? "Workspace" : null);
    for (let i = 1; type && i + 1 < expression.length; i += 2) {
      if (expression[i].value !== "." && expression[i].value !== ":") break;
      const result = getMemberType(type, expression[i + 1].value);
      type = result?.Category === "Class" && hasClass(result.Name) ? result.Name : null;
    }
    return type;
  }
  return null;
}

function matchingParen(tokens, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i++) {
    if (tokens[i].type === "punctuation" && tokens[i].value === "(") depth++;
    if (tokens[i].type === "punctuation" && tokens[i].value === ")" && --depth === 0) return i;
  }
  return tokens.length - 1;
}

export function analyze(source, options = {}) {
  const context = options.context ?? "unknown";
  const tokens = lex(source);
  const diagnostics = [];
  const aliases = new Map();
  const detectedServices = new Set();
  const detectedClasses = new Set();
  const add = (code, severity, message, token, extra = {}) => diagnostics.push({
    code, severity, message, line: token?.line ?? 1, column: token?.column ?? 1, ...extra
  });

  for (let i = 0; i < tokens.length - 6; i++) {
    // local service = game:GetService("ServiceName")
    if (tokens[i].type === "identifier" && tokens[i + 1]?.value === "=" &&
        tokens[i + 2]?.value === "game" && tokens[i + 3]?.value === ":" &&
        tokens[i + 4]?.value === "GetService" && tokens[i + 5]?.value === "(" &&
        tokens[i + 6]?.type === "string") {
      const alias = tokens[i].value, service = tokens[i + 6].value;
      aliases.set(alias, service);
      detectedServices.add(service);
    }
  }

  // Infer a small set of concrete Instance.new() classes and explicit remote type annotations.
  for (let i = 0; i < tokens.length - 6; i++) {
    if (tokens[i].type === "identifier" && tokens[i + 1]?.value === "=" &&
        tokens[i + 2]?.value === "Instance" && tokens[i + 3]?.value === "." &&
        tokens[i + 4]?.value === "new" && tokens[i + 5]?.value === "(" &&
        tokens[i + 6]?.type === "string") {
      aliases.set(tokens[i].value, tokens[i + 6].value);
      detectedClasses.add(tokens[i + 6].value);
    }
    if (tokens[i].type === "identifier" && tokens[i + 1]?.value === ":" &&
        ["RemoteEvent", "RemoteFunction"].includes(tokens[i + 2]?.value) &&
        tokens[i + 3]?.value === "=") {
      aliases.set(tokens[i].value, tokens[i + 2].value);
      detectedClasses.add(tokens[i + 2].value);
    }
  }

  // Recognize explicit Luau class annotations: local frame: Frame = ...
  for (let i = 0; i < tokens.length - 3; i++) {
    if (tokens[i].type === "identifier" && tokens[i + 1]?.value === ":" &&
        tokens[i + 2]?.type === "identifier" && tokens[i + 3]?.value === "=" &&
        hasClass(tokens[i + 2].value)) {
      aliases.set(tokens[i].value, tokens[i + 2].value);
      detectedClasses.add(tokens[i + 2].value);
    }
  }

  // Propagate class types through simple property and method return expressions.
  // Iterate to support short chains such as local character = player.Character.
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let i = 0; i < tokens.length - 4; i++) {
      if (tokens[i].type !== "identifier" || tokens[i + 1]?.value !== "=") continue;
      const receiver = tokens[i + 2];
      const separator = tokens[i + 3]?.value;
      const member = tokens[i + 4];
      if (receiver?.type !== "identifier" || (separator !== "." && separator !== ":") || member?.type !== "identifier") continue;
      const receiverClass = aliases.get(receiver.value);
      if (!receiverClass) continue;
      const valueType = getMemberType(receiverClass, member.value);
      if (valueType?.Category === "Class" && hasClass(valueType.Name) && aliases.get(tokens[i].value) !== valueType.Name) {
        aliases.set(tokens[i].value, valueType.Name);
        detectedClasses.add(valueType.Name);
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Validate statically named Instance.new() classes against the pinned Studio API snapshot.
  for (let i = 0; i < tokens.length - 4; i++) {
    if (tokens[i].value === "Instance" && tokens[i + 1]?.value === "." &&
        tokens[i + 2]?.value === "new" && tokens[i + 3]?.value === "(" &&
        tokens[i + 4]?.type === "string") {
      const className = tokens[i + 4].value;
      if (className === "Tween") continue;
      if (!hasClass(className)) {
        add("FWAPI104", "error", `Instance.new() references unknown Roblox class "${className}".`, tokens[i + 4], { className });
      } else {
        const access = getClassAccess(className, context);
        if (!access.allowed) add("FWAPI104", "error", `Instance.new("${className}") is not available: ${access.reason}`, tokens[i + 4], { className, tags: access.tags });
        else if (access.tags.includes("Hidden")) add("FWAPI104", "warning", `Instance.new("${className}") uses a class tagged Hidden in the Studio API dump.`, tokens[i + 4], { className, tags: access.tags });
      }
    }
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type !== "identifier") continue;
    const previous = tokens[i - 1]?.value;
    if (rules.unsupportedGlobals.includes(token.value) && previous !== "." && previous !== ":") {
      add("FWAPI100", "error", `"${token.value}" is not an official Roblox engine API and is unsupported by this compatibility profile.`, token, { symbol: token.value });
    }
    if (token.value === "GetService" && tokens[i - 2]?.value === ":" && tokens[i + 1]?.value === "(") {
      const serviceToken = tokens[i + 2];
      if (serviceToken?.type === "string") detectedServices.add(serviceToken.value);
    }
  }

  for (let i = 0; i < tokens.length - 2; i++) {
    const owner = tokens[i];
    if (owner.type !== "identifier") continue;
    const separator = tokens[i + 1]?.value;
    const member = tokens[i + 2];
    if ((separator !== "." && separator !== ":") || member?.type !== "identifier") continue;
    // A colon followed by a type name and equals sign is a Luau annotation, not a method call.
    if (separator === ":" && tokens[i + 3]?.value === "=") continue;
    const service = aliases.get(owner.value) ?? (owner.value === "workspace" ? "Workspace" : null);
    if (!service) continue;
    const ruleClass = GUI_OBJECT_CLASSES.has(service) ? "GuiObject" : service;

    // Resolve members against the full class hierarchy. This is intentionally limited
    // to variables whose type is statically known from GetService(), Instance.new(), or
    // an explicit RemoteEvent/RemoteFunction annotation.
    const apiClass = service;
    const resolved = resolveMember(apiClass, member.value);
    if (!resolved) {
      add("FWAPI101", "warning", `"${member.value}" is not a member of Roblox class ${apiClass} in the pinned API snapshot. Dynamic types and custom tables are not inferred.`, member, { className: apiClass, member: member.value });
    } else {
      const access = getMemberAccess(resolved, context);
      if (!access.allowed) {
        const severity = context === "unknown" && /PluginSecurity/.test(access.reason) ? "warning" : "error";
        add("FWAPI102", severity, `${apiClass}.${member.value} is not available in ${context} context: ${access.reason}`, member, { className: apiClass, member: member.value, security: access.security, tags: access.tags });
      } else if (access.tags.includes("Hidden")) {
        add("FWAPI102", "warning", `${apiClass}.${member.value} is tagged Hidden in the Studio API dump; do not treat it as a supported public API.`, member, { className: apiClass, member: member.value, tags: access.tags });
      } else if (access.isUserFacing === false || access.isPublic === false) {
        add("FWAPI102", "warning", `${apiClass}.${member.value} is not marked as a public, user-facing API in the current Studio metadata.`, member, { className: apiClass, member: member.value, isPublic: access.isPublic, isUserFacing: access.isUserFacing });
      }
      const hasDedicatedDeprecationRule = rules.rules.some(rule => (rule.service === ruleClass || rule.service === "*") && (rule.member === "*" || rule.member === member.value) && ["FWAPI004", "FWAPI008"].includes(rule.code));
      if (access.tags.includes("Deprecated") && !hasDedicatedDeprecationRule) {
        add("FWAPI103", "warning", `${apiClass}.${member.value} is deprecated in the pinned Studio API snapshot.`, member, { className: apiClass, member: member.value, tags: access.tags });
      }
      if (access.releaseState === "Ephemeral") {
        const replacement = access.replacedWith ? " Roblox lists " + access.replacedWith + " as a replacement." : "";
        add("FWAPI108", "warning", `${apiClass}.${member.value} is marked Ephemeral by the Studio API dump. Its name or behavior can change, or it can be removed without a deprecation period.` + replacement, member, { className: apiClass, member: member.value, releaseState: access.releaseState, replacedWith: access.replacedWith });
      }
    }

    if (resolved?.MemberType === "Function" && tokens[i + 3]?.value === "(") {
      const openIndex = i + 3;
      const actualCount = countCallArguments(tokens, openIndex);
      const parameters = resolved.Parameters ?? [];
      const optionalVariadicTail = parameters.length > 0 && parameters.at(-1)?.Type?.Category === "Group" && ["Variant", "Tuple"].includes(parameters.at(-1)?.Type?.Name);
      const requiredParameters = optionalVariadicTail ? parameters.slice(0, -1) : parameters;
      const requiredCount = requiredParameters.filter(parameter => !Object.prototype.hasOwnProperty.call(parameter, "Default")).length;
      if (actualCount < requiredCount) {
        add("FWAPI105", "error", `${apiClass}:${member.value}() requires at least ${requiredCount} argument(s), but ${actualCount} supplied.`, member, { className: apiClass, member: member.value, expected: parameters, actualCount });
      }
      let argumentIndex = 0, depth = 0, argumentStart = openIndex + 1;
      for (let cursor = openIndex + 1; cursor <= tokens.length; cursor++) {
        const value = tokens[cursor]?.value;
        if (cursor === tokens.length || (value === "," && depth === 0) || (value === ")" && depth === 0)) {
          const parameter = parameters[argumentIndex];
          const actualType = inferArgumentType(tokens, argumentStart, cursor, aliases);
          const expectedType = parameter?.Type?.Category === "Primitive" ? parameter.Type.Name : null;
          if (parameter && actualType && expectedType && ["string", "bool", "number"].includes(actualType) &&
              actualType !== expectedType &&
              !(actualType === "number" && ["double", "float", "int", "int64", "int32"].includes(expectedType))) {
            add("FWAPI106", "error", `${apiClass}:${member.value}() argument ${argumentIndex + 1} (${parameter.Name}) expects ${expectedType}, received ${actualType}.`, tokens[argumentStart], { className: apiClass, member: member.value, parameter: parameter.Name, expectedType, actualType });
          }
          const expectedClass = parameter?.Type?.Category === "Class" ? parameter.Type.Name : null;
          if (parameter && expectedClass && hasClass(expectedClass) && actualType && hasClass(actualType) &&
              !isClassAssignableTo(actualType, expectedClass)) {
            add("FWAPI107", "error", `${apiClass}:${member.value}() argument ${argumentIndex + 1} (${parameter.Name}) expects ${expectedClass}, received ${actualType}.`, tokens[argumentStart], { className: apiClass, member: member.value, parameter: parameter.Name, expectedType: expectedClass, actualType });
          }
          argumentIndex++;
          argumentStart = cursor + 1;
          if (value === ")" || cursor === tokens.length) break;
          continue;
        }
        if (value === "(" || value === "{" || value === "[") depth++;
        else if (value === ")" || value === "}" || value === "]") depth--;
      }
    }

    for (const rule of rules.rules) {
      if (rule.service !== ruleClass && rule.service !== "*") continue;
      if (rule.member !== "*" && rule.member !== member.value) continue;
      if (rule.kind === "method" && separator !== ":") continue;
      if (rule.kind === "property" && separator !== ".") continue;
      if ((rule.contexts.includes("client") && context !== "unknown" && context !== "client") ||
          (rule.contexts.includes("server") && context !== "unknown" && context !== "server" && context !== "plugin")) {
        add(rule.code, rule.severity, rule.message + ` Current analysis context is ${context}.`, member, { service, member: member.value });
      } else if (rule.severity === "warning" && (rule.code === "FWAPI004" || rule.code === "FWAPI008")) {
        const extra = rule.code === "FWAPI004" ? { suggestion: "TweenService:Create(instance, tweenInfo, goals)" } : {};
        add(rule.code, "warning", rule.message, member, { service, member: member.value, ...extra });
      } else if (rule.code === "FWAPI002" && context === "server") {
        add(rule.code, rule.severity, rule.message + " Current analysis context is server.", owner, { service });
      }
    }

    if (service === "RemoteEvent" && member.value === "FireServer" ||
        service === "RemoteFunction" && member.value === "InvokeServer") {
      const open = tokens[i + 3]?.value === "(" ? i + 3 : -1;
      if (open >= 0) {
        const close = matchingParen(tokens, open);
        const functionToken = tokens.slice(open + 1, close).find(t => t.type === "identifier" && t.value === "function");
        if (functionToken) add("FWAPI005", "warning", "Inline function arguments are not replicated through Roblox remotes; the receiver gets nil for them.", functionToken, { service, member: member.value });
      }
    }
  }

  // Tween objects are created by TweenService, not Instance.new().
  for (let i = 0; i < tokens.length - 5; i++) {
    if (tokens[i].value === "Instance" && tokens[i + 1]?.value === "." &&
        tokens[i + 2]?.value === "new" && tokens[i + 3]?.value === "(" &&
        tokens[i + 4]?.type === "string" && tokens[i + 4].value === "Tween") {
      add("FWAPI006", "error", 'Tween is not created with Instance.new("Tween"); use TweenService:Create().', tokens[i + 2], { suggestion: "TweenService:Create(instance, tweenInfo, goals)" });
    }
  }

  diagnostics.sort((a, b) => a.line - b.line || a.column - b.column);
  const counts = diagnostics.reduce((acc, item) => { acc[item.severity] = (acc[item.severity] ?? 0) + 1; return acc; }, {});
  return {
    schemaVersion: 1,
    analyzer: "Fairwell Client API Compatibility Engine",
    context,
    detectedServices: [...detectedServices].sort(),
    detectedClasses: [...new Set([...detectedClasses, ...aliases.values()].filter(value => hasClass(value)))].sort(),
    apiSnapshot: getApiSnapshot(),
    summary: { total: diagnostics.length, errors: counts.error ?? 0, warnings: counts.warning ?? 0, info: counts.info ?? 0 },
    diagnostics
  };
}

function usage() {
  return "Usage: node tools/api-compat/index.mjs <script.lua> [--context client|server|plugin|unknown] [--json]";
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const input = args.find(a => !a.startsWith("--"));
  if (!input || args.includes("--help")) { console.log(usage()); process.exit(args.includes("--help") ? 0 : 2); }
  const contextIndex = args.indexOf("--context");
  const context = contextIndex >= 0 ? args[contextIndex + 1] : "unknown";
  if (!["client", "server", "plugin", "unknown"].includes(context)) {
    console.error("Invalid context. Choose client, server, plugin, or unknown.");
    process.exit(2);
  }
  const result = analyze(await readFile(input, "utf8"), { context });
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(`${result.analyzer} — ${result.context} context`);
    console.log(`Services: ${result.detectedServices.join(", ") || "none detected"}`);
    console.log(`Results: ${result.summary.errors} error(s), ${result.summary.warnings} warning(s)`);
    for (const item of result.diagnostics) console.log(`[${item.severity.toUpperCase()}] ${item.code} ${item.line}:${item.column} — ${item.message}`);
  }
  process.exitCode = result.summary.errors ? 1 : 0;
}
