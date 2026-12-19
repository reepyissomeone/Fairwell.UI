#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourceRepo = "MaximumADHD/Roblox-Client-Tracker";
const signatureCommit = "ddcf74d555ced9240abd534f421ea8d9449a86e2";
const signatureUrl = `https://raw.githubusercontent.com/${sourceRepo}/${signatureCommit}/Full-API-Dump.json`;
const metadataPath = "API-Dump-2.json";
const metadataUrl = `https://raw.githubusercontent.com/${sourceRepo}/roblox/${metadataPath}`;
const commitUrl = `https://api.github.com/repos/${sourceRepo}/commits/roblox`;

async function fetchText(url, headers = {}) {
  const response = await fetch(url, { headers: { "User-Agent": "Fairwell-UI-API-Snapshot", ...headers } });
  if (!response.ok) throw new Error(`Fetch failed (${response.status}) for ${url}`);
  return response.text();
}
const [signatureText, metadataText, commitText] = await Promise.all([
  fetchText(signatureUrl),
  fetchText(metadataUrl),
  fetchText(commitUrl, { Accept: "application/vnd.github+json" })
]);
const dump = JSON.parse(signatureText);
const metadata = JSON.parse(metadataText);
const commit = JSON.parse(commitText);
if (!Array.isArray(dump.Classes) || !Array.isArray(dump.Enums) ||
    !Array.isArray(metadata.classes) || !Array.isArray(metadata.enums)) {
  throw new Error("The upstream Roblox API dump format was not recognized.");
}

const metadataClasses = new Map(metadata.classes.map(cls => [cls.name, cls]));
const metadataEnums = new Map(metadata.enums.map(en => [en.name, en]));
const primaryTypeDifferences = [];
const parameterTypeDifferences = [];
const returnArityDifferences = [];
const multiReturnMethods = [];
const baselineClasses = new Map(dump.Classes.map(cls => [cls.Name, cls]));
for (const currentClass of metadata.classes) {
  const baselineClass = baselineClasses.get(currentClass.name);
  if (!baselineClass) continue;
  const baselineMembers = new Map(baselineClass.Members.map(member => [member.Name, member]));
  for (const currentMember of currentClass.members) {
    const baseline = baselineMembers.get(currentMember.name);
    if (!baseline) continue;
    let baselineType = null;
    let currentType = null;
    let typeKind = null;
    if (currentMember.memberType === "Property") {
      baselineType = baseline.ValueType?.Name ?? null;
      currentType = currentMember.type?.type ?? null;
      typeKind = "property";
    } else if (currentMember.memberType === "Function") {
      baselineType = (Array.isArray(baseline.ReturnType) ? baseline.ReturnType[0] : baseline.ReturnType)?.Name ?? null;
      currentType = currentMember.type?.results?.[0]?.type ?? null;
      typeKind = "return";
    }
    if (baselineType && currentType && baselineType !== currentType) {
      primaryTypeDifferences.push({ class: currentClass.name, member: currentMember.name, kind: typeKind, baseline: baselineType, current: currentType });
    }
    if (currentMember.memberType === "Function") {
      const baselineReturnTypes = Array.isArray(baseline.ReturnType) ? baseline.ReturnType : baseline.ReturnType ? [baseline.ReturnType] : [];
      const baselineReturnCount = baselineReturnTypes.length;
      const currentReturnTypes = currentMember.type?.results ?? [];
      if (baselineReturnCount !== currentReturnTypes.length) {
        returnArityDifferences.push({ class: currentClass.name, member: currentMember.name, baselineCount: baselineReturnCount, currentCount: currentReturnTypes.length, baselineTypes: baselineReturnTypes, currentTypes: currentReturnTypes });
      }
      if (baselineReturnCount > 1 || currentReturnTypes.length > 1) {
        multiReturnMethods.push({ class: currentClass.name, member: currentMember.name, baselineTypes: baselineReturnTypes, currentTypes: currentReturnTypes });
      }
    }
    const oldParameters = baseline.Parameters ?? [];
    const currentParameters = currentMember.type?.arguments ?? [];
    for (let index = 0; index < Math.min(oldParameters.length, currentParameters.length); index++) {
      const oldType = oldParameters[index].Type?.Name ?? null;
      const newType = currentParameters[index].type ?? null;
      if (oldType && newType && oldType !== newType) {
        parameterTypeDifferences.push({ class: currentClass.name, member: currentMember.name, index, name: oldParameters[index].Name, baseline: oldType, current: newType });
      }
    }
  }
}
const normalizeSecurity = value => ({
  None: "None",
  Plugin: "PluginSecurity",
  RobloxScript: "RobloxScriptSecurity",
  RobloxEngine: "RobloxSecurity",
  LocalUser: "LocalUserSecurity",
  NotAccessible: "NotAccessibleSecurity"
}[value] ?? value ?? "None");

const classes = dump.Classes.map(cls => {
  const latestClass = metadataClasses.get(cls.Name);
  if (!latestClass) throw new Error(`Class missing from current metadata dump: ${cls.Name}`);
  cls.IsUserFacing = latestClass.isUserFacing ?? null;
  cls.IsPublic = latestClass.isPublic ?? null;
  cls.IsScriptCreatable = latestClass.isScriptCreatable ?? null;
  if (latestClass.security !== undefined) cls.Security = normalizeSecurity(latestClass.security);
  if (latestClass.capabilities) cls.Capabilities = latestClass.capabilities;

  const latestMembers = new Map(latestClass.members.map(member => [member.name, member]));
  for (const member of cls.Members) {
    const current = latestMembers.get(member.Name);
    if (!current) throw new Error(`Member missing from current metadata dump: ${cls.Name}.${member.Name}`);
    if (member.MemberType === "Function" && Array.isArray(current.type?.results)) {
      member.ApiDump2ReturnTypes = current.type.results;
    }
    member.IsUserFacing = current.isUserFacing ?? null;
    member.IsPublic = current.isPublic ?? null;
    member.IsScriptable = current.isScriptable ?? null;
    member.IsReplicated = current.isReplicated ?? null;
    member.IsSerialized = current.isSerialized ?? null;
    if (current.simulationAccess !== undefined) member.SimulationAccess = current.simulationAccess;
    if (current.capabilities) member.Capabilities = current.capabilities;
    if (current.writeCapabilities) member.WriteCapabilities = current.writeCapabilities;
    if (current.threadSafety) member.CurrentThreadSafety = current.threadSafety;
    if (current.releaseState) member.ReleaseState = current.releaseState;
    if (current.replacedWith) member.ReplacedWith = current.replacedWith;
    if (current.deprecated) member.Deprecated = true;
    if (current.isAsync !== undefined) member.IsAsync = current.isAsync;
    if (current.isYieldable !== undefined) member.IsYieldable = current.isYieldable;
    if (current.isCustom !== undefined) member.IsCustom = current.isCustom;

    if (current.readSecurity !== undefined || current.writeSecurity !== undefined) {
      const previous = typeof member.Security === "object" ? member.Security : { Read: member.Security ?? "None", Write: member.Security ?? "None" };
      member.Security = {
        Read: current.readSecurity !== undefined ? normalizeSecurity(current.readSecurity) : previous.Read ?? "None",
        Write: current.writeSecurity !== undefined ? normalizeSecurity(current.writeSecurity) : previous.Write ?? "None"
      };
    } else if (current.security !== undefined) {
      member.Security = normalizeSecurity(current.security);
    }

    const tags = new Set(Array.isArray(member.Tags) ? member.Tags.filter(tag => typeof tag === "string") : []);
    if (current.deprecated) tags.add("Deprecated");
    if (current.isScriptable === false) tags.add("NotScriptable");
    if (current.releaseState === "Ephemeral") tags.add("Ephemeral");
    if (tags.size) member.Tags = [...tags];
  }
  return cls;
});

const enums = metadata.enums.map(latest => {
  const en = dump.Enums.find(item => item.Name === latest.name) ?? { Name: latest.name };
  en.IsUserFacing = latest.isUserFacing ?? null;
  en.Items = Object.entries(latest.items ?? {}).map(([Name, Value]) => ({ Name, Value }));
  return en;
});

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
    for (const tag of member.Tags ?? []) if (typeof tag === "string") memberTagCounts[tag] = (memberTagCounts[tag] ?? 0) + 1;
  }
  for (const tag of cls.Tags ?? []) if (typeof tag === "string") classTagCounts[tag] = (classTagCounts[tag] ?? 0) + 1;
}
const enumItemCount = enums.reduce((sum, en) => sum + en.Items.length, 0);
const manifestPath = path.join(root, "data/roblox-engine-api-manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
manifest.schemaVersion = 2;
manifest.generatedAt = new Date().toISOString().slice(0, 10);
manifest.description = "Roblox Engine API catalog combining precise typed signatures from the pinned Full-API-Dump with current scriptability, visibility, capabilities, replication, and release-state metadata from API-Dump-2.";
manifest.sources.fullApiDump = {
  url: signatureUrl,
  repository: sourceRepo,
  commit: signatureCommit,
  commitDate: "2026-12-14T22:05:49Z",
  build: "0.751.0.7511587",
  path: "Full-API-Dump.json",
  note: "Third-party automated mirror of the Roblox Studio Full-API-Dump output; not a Roblox-operated repository. Retained as the precise signature/type baseline."
};
manifest.sources.currentMetadataOverlay = {
  url: metadataUrl,
  repository: sourceRepo,
  commit: commit.sha,
  commitDate: commit.commit?.committer?.date ?? commit.commit?.author?.date ?? null,
  build: commit.commit?.message?.trim() ?? null,
  path: metadataPath,
  note: "Current API-Dump-2 metadata overlay. This source has the latest visibility, scriptability, capability, replication, serialization, deprecation, and ephemeral-release flags, but uses different primary/return type labels for 364 members, including aliases and broader Instance/Object types; the more specific Full-API-Dump signatures are retained pending verification."
};
manifest.fullDumpClassNames = classes.map(cls => cls.Name).sort();
manifest.fullDumpEnumNames = enums.map(en => en.Name).sort();
manifest.counts.fullDump = {
  classes: classes.length,
  enums: enums.length,
  members: memberCount,
  enumItems: enumItemCount,
  services: classTagCounts.Service ?? 0,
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
  ephemeralMembers: classes.reduce((sum, cls) => sum + cls.Members.filter(member => member.ReleaseState === "Ephemeral").length, 0),
  primaryTypeDifferences: primaryTypeDifferences.length,
  parameterTypeDifferences: parameterTypeDifferences.length,
  returnArityDifferences: returnArityDifferences.length,
  multiReturnMethods: multiReturnMethods.length,
  apiDump2ReturnTypeRecords: classes.reduce((sum, cls) => sum + cls.Members.reduce((count, member) => count + (member.ApiDump2ReturnTypes?.length ?? 0), 0), 0)
};
manifest.typeComparison = {
  baselineCommit: signatureCommit,
  currentMetadataCommit: commit.sha,
  primaryTypeDifferences: primaryTypeDifferences.length,
  parameterTypeDifferences: parameterTypeDifferences.length,
  returnArityDifferences: returnArityDifferences.length,
  multiReturnMethods: multiReturnMethods.length,
  note: "Precise named parameter and multi-return signatures are retained from the Full-API-Dump; API-Dump-2 argument entries omit names, and its raw return lists are preserved separately for comparison."
};
manifest.interpretation = {
  publicDocsVsDump: "The public Creator Hub index lists documented APIs. The Studio Full-API-Dump includes additional internal, hidden, deprecated, non-scriptable, or otherwise undocumented engine entries. Presence in the dump does not imply availability to ordinary experience scripts.",
  security: "Preserve read/write security and member scriptability. PluginSecurity, RobloxScriptSecurity, RobloxSecurity, LocalUserSecurity, and NotAccessibleSecurity are not ordinary public script permissions.",
  capabilities: "Capabilities and WriteCapabilities can further restrict sandboxed script operations and must not be discarded.",
  threadSafety: "ThreadSafety metadata must be respected by parallel Luau/Actor execution.",
  releaseState: "Ephemeral methods can change or be removed without the normal deprecation guarantee; surface ReleaseState and ReplacedWith metadata.",
  scriptability: "IsPublic, IsUserFacing, IsScriptable, and IsScriptCreatable are distinct metadata signals and must not be conflated.",
  signaturePrecedence: "The current API-Dump-2 snapshot uses different primary/return type labels for 363 members and parameter type labels for 567 arguments, including renamed aliases and broader Instance/Object types. Its argument entries omit parameter names. Retain precise Full-API-Dump primary and parameter signatures while preserving the complete API-Dump-2 return list separately."
};
manifest.coverageNotes.fullApiDump = "The Full-API-Dump supplies precise named parameter and multi-return signatures; API-Dump-2 supplies current visibility, scriptability, capability, replication, serialization, simulation, deprecation, replacement, and ephemeral metadata. API-Dump-2 argument entries omit parameter names, and its raw return-type lists are preserved separately as ApiDump2ReturnTypes.";
fs.writeFileSync(path.join(root, "data/roblox-engine-full-api-dump.json"), JSON.stringify({ Version: 2, Classes: classes, Enums: enums }, null, 2) + "\n");
fs.writeFileSync(path.join(root, "data/roblox-engine-type-differences.json"), JSON.stringify({ baseline: { repository: sourceRepo, commit: signatureCommit, path: "Full-API-Dump.json" }, currentMetadata: { repository: sourceRepo, commit: commit.sha, path: metadataPath }, primaryTypeDifferences, parameterTypeDifferences, returnArityDifferences, multiReturnMethods }, null, 2) + "\n");
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Merged ${classes.length} classes and ${memberCount} members; refreshed ${enumItemCount} enum items; recorded ${primaryTypeDifferences.length} primary, ${parameterTypeDifferences.length} parameter, ${returnArityDifferences.length} return-arity differences, and ${multiReturnMethods.length} multi-return methods.`);
