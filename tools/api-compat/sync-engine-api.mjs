#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourceRepo = "MaximumADHD/Roblox-Client-Tracker";
const sourcePath = "API-Dump-2.json";
const sourceUrl = `https://raw.githubusercontent.com/${sourceRepo}/roblox/${sourcePath}`;
const commitUrl = `https://api.github.com/repos/${sourceRepo}/commits/roblox`;

async function fetchText(url, headers = {}) {
  const response = await fetch(url, { headers: { "User-Agent": "Fairwell-UI-API-Snapshot", ...headers } });
  if (!response.ok) throw new Error(`Fetch failed (${response.status}) for ${url}`);
  return response.text();
}

const [sourceText, commitText] = await Promise.all([
  fetchText(sourceUrl),
  fetchText(commitUrl, { Accept: "application/vnd.github+json" })
]);
const source = JSON.parse(sourceText);
const commit = JSON.parse(commitText);
if (!Array.isArray(source.classes) || !Array.isArray(source.enums)) {
  throw new Error("The upstream API-Dump-2.json format was not recognized.");
}

const classNames = new Set(source.classes.map(item => item.name));
const enumNames = new Set(source.enums.map(item => item.name));
const primitives = new Set(["bool", "buffer", "double", "float", "int", "int64", "null", "string"]);
const groups = new Set(["Array", "Dictionary", "Map", "Tuple", "Variant"]);
const normalizeSecurity = value => ({
  None: "None",
  Plugin: "PluginSecurity",
  RobloxScript: "RobloxScriptSecurity",
  RobloxEngine: "RobloxSecurity",
  LocalUser: "LocalUserSecurity",
  NotAccessible: "NotAccessibleSecurity"
}[value] ?? value ?? "None");

function normalizeType(raw) {
  if (!raw) return null;
  const name = raw.type ?? raw.name ?? "unknown";
  const baseName = name.endsWith("?") ? name.slice(0, -1) : name;
  const category = raw.isEnum || enumNames.has(baseName) ? "Enum"
    : classNames.has(baseName) ? "Class"
    : groups.has(baseName) ? "Group"
    : primitives.has(baseName) ? "Primitive"
    : "DataType";
  return {
    Category: category,
    Name: baseName,
    ...(name.endsWith("?") ? { Nullable: true } : {}),
    ...(raw.isEnum !== undefined ? { IsEnum: raw.isEnum } : {})
  };
}

function normalizeParameter(raw, index) {
  return {
    Name: raw.identifier ?? raw.name ?? `arg${index + 1}`,
    Type: normalizeType(raw),
    ...(raw.defaultValue !== undefined ? { Default: raw.defaultValue, IsOptional: true } : {})
  };
}

function normalizeMember(member) {
  const rawType = member.type;
  const isFunctionLike = rawType?.name === "function";
  const tags = [];
  if (member.deprecated) tags.push("Deprecated");
  if (member.isScriptable === false) tags.push("NotScriptable");
  if (member.releaseState === "Ephemeral") tags.push("Ephemeral");
  const normalized = {
    Name: member.name,
    MemberType: member.memberType,
    IsUserFacing: member.isUserFacing ?? null,
    IsPublic: member.isPublic ?? null,
    IsScriptable: member.isScriptable ?? null,
    IsReplicated: member.isReplicated ?? null,
    IsSerialized: member.isSerialized ?? null,
    ...(member.threadSafety ? { ThreadSafety: member.threadSafety } : {}),
    ...(member.simulationAccess !== undefined ? { SimulationAccess: member.simulationAccess } : {}),
    ...(member.capabilities ? { Capabilities: member.capabilities } : {}),
    ...(member.writeCapabilities ? { WriteCapabilities: member.writeCapabilities } : {}),
    ...(member.releaseState ? { ReleaseState: member.releaseState } : {}),
    ...(member.replacedWith ? { ReplacedWith: member.replacedWith } : {}),
    ...(member.deprecated ? { Deprecated: true } : {}),
    ...(member.isAsync !== undefined ? { IsAsync: member.isAsync } : {}),
    ...(member.isYieldable !== undefined ? { IsYieldable: member.isYieldable } : {}),
    ...(member.isCustom !== undefined ? { IsCustom: member.isCustom } : {}),
    ...(tags.length ? { Tags: tags } : {})
  };

  if (member.memberType === "Property") {
    normalized.ValueType = normalizeType(rawType);
    if (rawType?.defaultValue !== undefined) normalized.Default = rawType.defaultValue;
    if (rawType?.defaultValueMissingReason) normalized.DefaultValueMissingReason = rawType.defaultValueMissingReason;
    if (member.readSecurity !== undefined || member.writeSecurity !== undefined) {
      normalized.Security = {
        Read: normalizeSecurity(member.readSecurity),
        Write: normalizeSecurity(member.writeSecurity)
      };
    }
  } else {
    const args = isFunctionLike ? rawType.arguments ?? [] : [];
    const results = isFunctionLike ? rawType.results ?? [] : [];
    normalized.Parameters = args.map(normalizeParameter);
    if (results.length) {
      normalized.ReturnType = normalizeType(results[0]);
      normalized.ReturnTypes = results.map(normalizeType);
    }
    if (member.security !== undefined) normalized.Security = normalizeSecurity(member.security);
  }
  if (member.security !== undefined && normalized.Security === undefined) normalized.Security = normalizeSecurity(member.security);
  return normalized;
}

const classes = source.classes.map(cls => {
  const tags = [];
  if (cls.isScriptCreatable === false) tags.push("NotCreatable");
  const members = cls.members.map(normalizeMember);
  return {
    Name: cls.name,
    Superclass: cls.baseClass ?? "<<<ROOT>>>",
    IsUserFacing: cls.isUserFacing ?? null,
    IsPublic: cls.isPublic ?? null,
    IsScriptCreatable: cls.isScriptCreatable ?? null,
    ...(cls.security ? { Security: normalizeSecurity(cls.security) } : {}),
    ...(cls.capabilities ? { Capabilities: cls.capabilities } : {}),
    ...(tags.length ? { Tags: tags } : {}),
    Members: members
  };
});
const enums = source.enums.map(en => ({
  Name: en.name,
  IsUserFacing: en.isUserFacing ?? null,
  Items: Object.entries(en.items ?? {}).map(([Name, Value]) => ({ Name, Value }))
}));
const memberTypeCounts = {};
const threadSafetyCounts = {};
const securityCounts = {};
const memberTagCounts = {};
const classTagCounts = {};
let memberCount = 0;
for (const cls of classes) {
  for (const member of cls.Members) {
    memberCount++;
    memberTypeCounts[member.MemberType] = (memberTypeCounts[member.MemberType] ?? 0) + 1;
    if (member.ThreadSafety) threadSafetyCounts[member.ThreadSafety] = (threadSafetyCounts[member.ThreadSafety] ?? 0) + 1;
    if (member.Security) {
      const key = typeof member.Security === "object" ? JSON.stringify(member.Security) : member.Security;
      securityCounts[key] = (securityCounts[key] ?? 0) + 1;
    }
    for (const tag of member.Tags ?? []) memberTagCounts[tag] = (memberTagCounts[tag] ?? 0) + 1;
  }
  for (const tag of cls.Tags ?? []) classTagCounts[tag] = (classTagCounts[tag] ?? 0) + 1;
}
const enumItemCount = enums.reduce((sum, en) => sum + en.Items.length, 0);
const classMap = new Map(classes.map(cls => [cls.Name, cls]));
function inheritsFromService(name, seen = new Set()) {
  if (name === "ServiceProvider") return true;
  if (!name || name === "<<<ROOT>>>" || seen.has(name)) return false;
  seen.add(name);
  const cls = classMap.get(name);
  return cls ? inheritsFromService(cls.Superclass, seen) : false;
}
const services = classes.filter(cls => inheritsFromService(cls.Name)).length;
const dump = { Version: 2, Classes: classes, Enums: enums };
const manifestPath = path.join(root, "data/roblox-engine-api-manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
manifest.schemaVersion = 2;
manifest.generatedAt = new Date().toISOString().slice(0, 10);
manifest.description = "Roblox Engine API catalog using the current Studio API-Dump-2 snapshot plus the separately pinned official Creator Hub reference index.";
manifest.sources.fullApiDump = {
  url: sourceUrl,
  repository: sourceRepo,
  commit: commit.sha,
  commitDate: commit.commit?.committer?.date ?? commit.commit?.author?.date ?? null,
  build: commit.commit?.message?.trim() ?? null,
  path: sourcePath,
  note: "Third-party automated mirror of Roblox Studio's API-Dump-2 output; not a Roblox-operated repository. This source adds explicit public, user-facing, scriptable, replication, serialization, capability, and release-state metadata."
};
manifest.fullDumpClassNames = classes.map(cls => cls.Name).sort();
manifest.fullDumpEnumNames = enums.map(en => en.Name).sort();
manifest.counts.fullDump = {
  classes: classes.length,
  enums: enums.length,
  members: memberCount,
  enumItems: enumItemCount,
  services,
  memberTypes: memberTypeCounts,
  threadSafety: threadSafetyCounts,
  security: securityCounts,
  memberTags: memberTagCounts,
  classTags: classTagCounts,
  publicClasses: classes.filter(cls => cls.IsPublic).length,
  userFacingClasses: classes.filter(cls => cls.IsUserFacing).length,
  scriptCreatableClasses: classes.filter(cls => cls.IsScriptCreatable).length,
  scriptableMembers: classes.reduce((sum, cls) => sum + cls.Members.filter(member => member.IsScriptable === true).length, 0),
  nonScriptableMembers: classes.reduce((sum, cls) => sum + cls.Members.filter(member => member.IsScriptable === false).length, 0),
  ephemeralMembers: classes.reduce((sum, cls) => sum + cls.Members.filter(member => member.ReleaseState === "Ephemeral").length, 0)
};
manifest.interpretation = {
  publicDocsVsDump: "The public Creator Hub index lists documented APIs. The Studio API-Dump-2 includes additional internal, hidden, deprecated, non-scriptable, or otherwise undocumented engine entries. Presence in the dump does not imply availability to ordinary experience scripts.",
  security: "Preserve read/write security and member scriptability. Plugin, RobloxScript, RobloxEngine, LocalUser, and NotAccessible security levels are not ordinary public script permissions.",
  capabilities: "Capabilities and writeCapabilities can further restrict sandboxed script operations and must not be discarded.",
  threadSafety: "ThreadSafety metadata must be respected by parallel Luau/Actor execution.",
  releaseState: "Ephemeral methods can change or be removed without the normal deprecation guarantee; surface ReleaseState and ReplacedWith metadata.",
  scriptability: "IsPublic, IsUserFacing, IsScriptable, and IsScriptCreatable are distinct metadata signals and must not be conflated."
};
manifest.coverageNotes.fullApiDump = "The current API-Dump-2 snapshot includes class/member signatures, enum values, public/user-facing/scriptable flags, read/write security, capabilities, thread safety, replication, serialization, simulation access, deprecation, and ephemeral release state.";
fs.writeFileSync(path.join(root, "data/roblox-engine-full-api-dump.json"), JSON.stringify(dump, null, 2) + "\n");
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Synced Engine API build ${manifest.sources.fullApiDump.build}: ${classes.length} classes, ${memberCount} members, ${enums.length} enums, ${enumItemCount} enum items.`);
