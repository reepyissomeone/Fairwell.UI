import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dump = JSON.parse(fs.readFileSync(path.join(root, "data/roblox-engine-full-api-dump.json"), "utf8"));
const classes = new Map(dump.Classes.map(item => [item.Name, item]));
const cache = new Map();

const tagsOf = value => Array.isArray(value?.Tags) ? value.Tags : [];
const securityOf = member => {
  const value = member?.Security;
  if (typeof value === "string") return { read: value, write: value };
  if (value && typeof value === "object") return {
    read: value.Read ?? value.read ?? "None",
    write: value.Write ?? value.write ?? "None"
  };
  return { read: "None", write: "None" };
};

export function getApiSnapshot() {
  return { classes: dump.Classes.length, enums: dump.Enums.length, members: dump.Classes.reduce((n, item) => n + item.Members.length, 0) };
}

export function hasClass(name) {
  return classes.has(name);
}

export function getClass(name) {
  return classes.get(name) ?? null;
}

export function getClassMembers(className) {
  if (cache.has(className)) return cache.get(className);
  const target = classes.get(className);
  if (!target) return null;
  const members = new Map();
  const chain = [];
  const seen = new Set();
  let current = target;
  while (current && !seen.has(current.Name)) {
    seen.add(current.Name);
    chain.push(current.Name);
    for (const member of current.Members ?? []) {
      if (!members.has(member.Name)) members.set(member.Name, { ...member, DefinedOn: current.Name });
    }
    current = current.Superclass && current.Superclass !== "<<<ROOT>>>" ? classes.get(current.Superclass) : null;
  }
  const result = { className, inheritance: chain, members };
  cache.set(className, result);
  return result;
}

export function resolveMember(className, memberName) {
  const result = getClassMembers(className);
  return result?.members.get(memberName) ?? null;
}

export function getMemberAccess(member, context = "unknown") {
  const tags = tagsOf(member);
  const security = securityOf(member);
  const metadata = {
    isPublic: member?.IsPublic ?? null,
    isUserFacing: member?.IsUserFacing ?? null,
    isScriptable: member?.IsScriptable ?? null,
    capabilities: member?.Capabilities ?? [],
    writeCapabilities: member?.WriteCapabilities ?? [],
    threadSafety: member?.ThreadSafety ?? null,
    currentThreadSafety: member?.CurrentThreadSafety ?? null,
    releaseState: member?.ReleaseState ?? null,
    replacedWith: member?.ReplacedWith ?? null,
    deprecated: member?.Deprecated === true || tags.includes("Deprecated")
  };
  const restricted = [security.read, security.write].filter(value =>
    /RobloxSecurity|RobloxScriptSecurity|LocalUserSecurity|NotAccessibleSecurity/.test(value)
  );
  const pluginOnly = [security.read, security.write].some(value => /PluginSecurity/.test(value));
  if (member?.IsScriptable === false || tags.includes("NotScriptable") || tags.includes("NotAccessible")) {
    return { allowed: false, reason: "Member is marked non-scriptable or inaccessible by the Studio API metadata.", security, tags, ...metadata };
  }
  if (restricted.length) {
    return { allowed: false, reason: "Member requires restricted engine security (" + [...new Set(restricted)].join(", ") + ").", security, tags, ...metadata };
  }
  if (pluginOnly && context !== "plugin") {
    return { allowed: false, reason: "Member requires Studio plugin security.", security, tags, ...metadata };
  }
  return { allowed: true, reason: null, security, tags, ...metadata };
}

export function getClassAccess(className, context = "unknown") {
  const cls = classes.get(className);
  if (!cls) return { exists: false, allowed: false, reason: "Class is absent from the stored Studio API dump.", tags: [] };
  const tags = tagsOf(cls);
  if (cls.IsScriptCreatable === false || tags.includes("NotCreatable")) {
    return { exists: true, allowed: false, reason: "Class is not script-creatable according to the Studio API metadata.", tags, isPublic: cls.IsPublic ?? null, isUserFacing: cls.IsUserFacing ?? null, capabilities: cls.Capabilities ?? [] };
  }
  if (tags.includes("Service") && context === "unknown") {
    return { exists: true, allowed: true, reason: null, tags };
  }
  return { exists: true, allowed: true, reason: null, tags };
}

export function listClasses() {
  return [...classes.keys()].sort();
}

export function getMemberType(className, memberName) {
  const member = resolveMember(className, memberName);
  if (!member) return null;
  if (member.MemberType === "Property") return member.ValueType ?? null;
  if (member.MemberType === "Function") return member.ReturnType ?? null;
  return null;
}

export function suggestMembers(className, prefix = "", options = {}) {
  const result = getClassMembers(className);
  if (!result) return null;
  const query = prefix.toLowerCase();
  const limit = Math.max(1, Math.min(200, options.limit ?? 50));
  return [...result.members.values()]
    .filter(member => member.Name.toLowerCase().startsWith(query))
    .sort((a, b) => a.Name.localeCompare(b.Name))
    .slice(0, limit)
    .map(member => ({
      name: member.Name,
      kind: member.MemberType,
      definedOn: member.DefinedOn,
      valueType: member.ValueType ?? null,
      returnType: member.ReturnType ?? null,
      parameters: member.Parameters ?? [],
      tags: tagsOf(member),
      security: securityOf(member),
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
    }));
}

export function getEnum(name) {
  return dump.Enums.find(item => item.Name === name) ?? null;
}

export function suggestEnumItems(enumName, prefix = "", limit = 50) {
  const target = getEnum(enumName);
  if (!target) return null;
  const query = prefix.toLowerCase();
  return (target.Items ?? [])
    .filter(item => item.Name.toLowerCase().startsWith(query))
    .slice(0, Math.max(1, Math.min(200, limit)));
}


export function isClassAssignableTo(actualClass, expectedClass) {
  if (!actualClass || !expectedClass || !classes.has(actualClass) || !classes.has(expectedClass)) return false;
  const seen = new Set();
  let current = classes.get(actualClass);
  while (current && !seen.has(current.Name)) {
    if (current.Name === expectedClass) return true;
    seen.add(current.Name);
    current = current.Superclass && current.Superclass !== "<<<ROOT>>>" ? classes.get(current.Superclass) : null;
  }
  return false;
}
