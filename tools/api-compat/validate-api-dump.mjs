import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dump = JSON.parse(fs.readFileSync(path.join(root, "data/roblox-engine-full-api-dump.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "data/roblox-engine-api-manifest.json"), "utf8"));
assert.equal(dump.Classes.length, manifest.counts.fullDump.classes, "Engine API class count does not match the manifest.");
assert.equal(dump.Enums.length, manifest.counts.fullDump.enums, "Engine API enum count does not match the manifest.");
assert.equal(dump.Classes.reduce((n, c) => n + c.Members.length, 0), manifest.counts.fullDump.members, "Engine API member count does not match the manifest.");
assert.equal(dump.Enums.reduce((n, e) => n + e.Items.length, 0), manifest.counts.fullDump.enumItems, "Engine API enum item count does not match the manifest.");
const typeDifferences = JSON.parse(fs.readFileSync(path.join(root, "data/roblox-engine-type-differences.json"), "utf8"));
assert.equal(typeDifferences.primaryTypeDifferences.length, manifest.typeComparison.primaryTypeDifferences, "Primary type difference count does not match the manifest.");
assert.equal(typeDifferences.parameterTypeDifferences.length, manifest.typeComparison.parameterTypeDifferences, "Parameter type difference count does not match the manifest.");
assert.equal(typeDifferences.returnArityDifferences.length, manifest.typeComparison.returnArityDifferences, "Return arity difference count does not match the manifest.");
assert.equal(typeDifferences.multiReturnMethods.length, manifest.typeComparison.multiReturnMethods, "Multi-return method count does not match the manifest.");
assert.equal(manifest.counts.fullDump.multiReturnMethods, typeDifferences.multiReturnMethods.length, "Multi-return method count does not match the full dump.");
const multiReturnMembers = dump.Classes.flatMap(cls => cls.Members.filter(member => (member.ApiDump2ReturnTypes?.length ?? 0) > 1).map(member => `${cls.Name}.${member.Name}`));
assert.equal(multiReturnMembers.length, manifest.typeComparison.multiReturnMethods, "Multi-return member count does not match the signature comparison.");
assert.deepEqual(new Set(multiReturnMembers), new Set(typeDifferences.multiReturnMethods.map(item => `${item.class}.${item.member}`)), "Multi-return members do not match the difference report.");
assert.equal(manifest.counts.fullDump.apiDump2ReturnTypeRecords, dump.Classes.reduce((sum, cls) => sum + cls.Members.reduce((count, member) => count + (member.ApiDump2ReturnTypes?.length ?? 0), 0), 0), "API-Dump-2 return type record count does not match the manifest.");
assert.deepEqual(manifest.typeComparison.referenceAudit, typeDifferences.referenceAudit, "Signature audit summary does not match the manifest.");
const modelClass = dump.Classes.find(cls => cls.Name === "Model");
const modelGetBoundingBox = modelClass?.Members.find(member => member.Name === "GetBoundingBox");
assert.deepEqual(modelGetBoundingBox?.ReturnType?.map(item => item.Name), ["CFrame", "Vector3"], "Model:GetBoundingBox precise multi-return signature missing.");
assert.deepEqual(modelGetBoundingBox?.ApiDump2ReturnTypes?.map(item => item.type), ["CoordinateFrame", "Vector3"], "Model:GetBoundingBox current multi-return metadata missing.");
const tweenServiceClass = dump.Classes.find(cls => cls.Name === "TweenService");
const smoothDamp = tweenServiceClass?.Members.find(member => member.Name === "SmoothDamp");
assert.deepEqual(smoothDamp?.ReturnType?.map(item => item.Name), ["Variant", "Variant"], "TweenService:SmoothDamp precise multi-return signature missing.");
assert.deepEqual(smoothDamp?.ApiDump2ReturnTypes?.map(item => item.type), ["Variant", "Variant"], "TweenService:SmoothDamp current multi-return metadata missing.");
assert.equal(typeDifferences.baseline.commit, manifest.typeComparison.baselineCommit);
assert.equal(typeDifferences.currentMetadata.commit, manifest.typeComparison.currentMetadataCommit);
assert.equal(typeDifferences.referenceCommit, manifest.sources.officialCreatorDocs.commit, "Engine signature audit does not match the official reference snapshot.");
for (const [label, entries, counts] of [
  ["primary", typeDifferences.primaryTypeDifferences, typeDifferences.referenceAudit.primary.statuses],
  ["parameters", typeDifferences.parameterTypeDifferences, typeDifferences.referenceAudit.parameters.statuses]
]) {
  const audited = Object.values(counts ?? {}).reduce((sum, count) => sum + count, 0);
  assert.equal(audited, entries.length, `Engine ${label} reference audit count is incomplete.`);
  for (const entry of entries) {
    assert.ok(["baseline-matches", "current-matches", "matches-neither", "not-documented", "tuple-documented"].includes(entry.referenceStatus), `Invalid ${label} reference audit status.`);
    assert.equal(typeof entry.referenceClassDocumented, "boolean");
    assert.equal(typeof entry.referenceMemberDocumented, "boolean");
    if (label === "parameters") assert.equal(typeof entry.referenceParameterDocumented, "boolean");
  }
}
assert.ok(typeDifferences.referenceAudit.primary.entriesWithMemberDocs <= typeDifferences.primaryTypeDifferences.length);
assert.ok(typeDifferences.referenceAudit.parameters.entriesWithMethodDocs <= typeDifferences.parameterTypeDifferences.length);
assert.ok(typeDifferences.referenceAudit.parameters.entriesWithParameterDocs <= typeDifferences.parameterTypeDifferences.length);
assert.equal(Object.values(typeDifferences.referenceAudit.multiReturnMethods.statuses).reduce((sum, count) => sum + count, 0), typeDifferences.multiReturnMethods.length, "Multi-return reference audit count is incomplete.");
for (const method of typeDifferences.multiReturnMethods) {
  assert.ok(["tuple-documented", "documented-multiple", "documented-other", "not-documented"].includes(method.referenceStatus), "Invalid multi-return reference audit status.");
  assert.equal(typeof method.referenceClassDocumented, "boolean");
  assert.equal(typeof method.referenceMemberDocumented, "boolean");
}
const arityEntries = typeDifferences.returnArityDifferences;
const arityStatuses = typeDifferences.referenceAudit.returnArity.statuses;
assert.equal(Object.values(arityStatuses).reduce((sum, count) => sum + count, 0), arityEntries.length, "Return arity audit count is incomplete.");
for (const entry of arityEntries) {
  assert.ok(["current-arity-matches", "baseline-arity-matches", "tuple-documented", "matches-neither", "not-documented"].includes(entry.referenceStatus), "Invalid return arity audit status.");
  assert.equal(typeof entry.referenceClassDocumented, "boolean");
  assert.equal(typeof entry.referenceMemberDocumented, "boolean");
}
assert.equal(new Set(dump.Classes.map(c => c.Name)).size, dump.Classes.length, "Duplicate class names.");
assert.equal(new Set(dump.Enums.map(e => e.Name)).size, dump.Enums.length, "Duplicate enum names.");
const classMap = new Map(dump.Classes.map(c => [c.Name, c]));
const missingSuperclasses = new Set();
for (const cls of dump.Classes) {
  if (cls.Superclass && !classMap.has(cls.Superclass) && cls.Superclass !== "<<<ROOT>>>") missingSuperclasses.add(cls.Superclass);
  const seen = new Set();
  let current = cls;
  while (current?.Superclass && current.Superclass !== "<<<ROOT>>>") {
    assert.ok(!seen.has(current.Name), `Inheritance cycle detected from ${cls.Name}`);
    seen.add(current.Name);
    current = classMap.get(current.Superclass);
    if (!current) break;
  }
}
assert.equal(missingSuperclasses.size, 0, "Unresolved class superclass references.");
for (const cls of dump.Classes) {
  assert.ok(cls.Name && Array.isArray(cls.Members), "Malformed class entry.");
  for (const member of cls.Members) {
    assert.ok(member.Name && member.MemberType, `Malformed member in ${cls.Name}`);
    assert.ok(["Property", "Function", "Event", "Callback"].includes(member.MemberType), `Unknown member type: ${member.MemberType}`);
  }
}
for (const en of dump.Enums) {
  assert.ok(en.Name && Array.isArray(en.Items), "Malformed enum entry.");
  assert.equal(new Set(en.Items.map(item => item.Name)).size, en.Items.length, `Duplicate enum item in ${en.Name}`);
}
assert.equal(manifest.counts.fullDump.classes, dump.Classes.length);
assert.equal(manifest.counts.fullDump.enums, dump.Enums.length);
const referenceFiles = manifest.referenceFiles ?? [];
assert.ok(referenceFiles.length > 0, "Reference bundle list is empty.");
const referenceItems = {};
const referenceCounts = {};
for (const relativePath of referenceFiles) {
  const data = JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
  const category = ({ datatype: "datatypes", global: "globals", library: "libraries" })[data.category] ?? data.category;
  assert.ok(["classes", "datatypes", "enums", "globals", "libraries"].includes(category), `Unknown reference category: ${data.category}`);
  referenceCounts[category] = (referenceCounts[category] ?? 0) + Object.keys(data.items ?? {}).length;
  for (const [key, value] of Object.entries(data.items ?? {})) {
    referenceItems[`${category}/${key.includes("/") ? key.split("/").at(-1) : key}`] = value;
  }
}
assert.deepEqual(referenceCounts, manifest.counts.publicDocumentation, "Official reference page counts do not match the manifest.");
assert.equal(Object.keys(referenceItems).filter(k => k.startsWith("classes/")).length, manifest.counts.publicDocumentation.classes);
assert.equal(Object.keys(referenceItems).filter(k => k.startsWith("datatypes/")).length, manifest.counts.publicDocumentation.datatypes);
assert.equal(Object.keys(referenceItems).filter(k => k.startsWith("enums/")).length, manifest.counts.publicDocumentation.enums);
assert.equal(Object.keys(referenceItems).filter(k => k.startsWith("globals/")).length, manifest.counts.publicDocumentation.globals);
assert.equal(Object.keys(referenceItems).filter(k => k.startsWith("libraries/")).length, manifest.counts.publicDocumentation.libraries);
assert.ok(referenceItems["classes/Frame.yaml"]?.includes("Frame"), "Frame class reference missing.");
assert.ok(referenceItems["enums/ZIndexBehavior.yaml"]?.includes("ZIndexBehavior"), "ZIndexBehavior enum reference missing.");
assert.ok(referenceItems["datatypes/CFrame.yaml"]?.includes("CFrame"), "CFrame datatype reference missing.");
const cloudSpec = JSON.parse(fs.readFileSync(path.join(root, "data/roblox-open-cloud-openapi.json"), "utf8"));
const cloudManifest = JSON.parse(fs.readFileSync(path.join(root, "data/roblox-open-cloud-api-manifest.json"), "utf8"));
const operationCount = Object.values(cloudSpec.paths).reduce((n, pathItem) =>
  n + Object.keys(pathItem).filter(k => ["get", "post", "put", "patch", "delete", "options", "head", "trace"].includes(k)).length, 0);
assert.equal(Object.keys(cloudSpec.paths).length, cloudManifest.counts.paths, "Open Cloud path count does not match its manifest.");
assert.equal(operationCount, cloudManifest.counts.operations, "Open Cloud operation count does not match its manifest.");
assert.equal(Object.keys(cloudSpec.components.schemas).length, cloudManifest.counts.schemas, "Open Cloud schema count does not match its manifest.");
assert.equal(cloudManifest.counts.operations, operationCount);
const actualScopes = new Set();
const actualMethods = {};
const actualTags = {};
const actualSecurity = {};
for (const pathItem of Object.values(cloudSpec.paths)) {
  for (const [method, operation] of Object.entries(pathItem)) {
    if (!["get", "post", "put", "patch", "delete", "options", "head", "trace"].includes(method)) continue;
    actualMethods[method.toUpperCase()] = (actualMethods[method.toUpperCase()] ?? 0) + 1;
    for (const tag of operation.tags ?? []) actualTags[tag] = (actualTags[tag] ?? 0) + 1;
    for (const requirement of operation.security ?? cloudSpec.security ?? []) {
      for (const [scheme, scopes] of Object.entries(requirement)) {
        actualSecurity[scheme] = (actualSecurity[scheme] ?? 0) + 1;
        if (scheme === "roblox-oauth2") for (const scope of scopes ?? []) actualScopes.add(scope);
      }
    }
  }
}
assert.deepEqual(actualMethods, cloudManifest.counts.methods, "Open Cloud HTTP method counts do not match the manifest.");
assert.deepEqual(actualTags, cloudManifest.counts.byTag, "Open Cloud tag counts do not match the manifest.");
assert.deepEqual(actualSecurity, cloudManifest.counts.securitySchemeUseCounts, "Open Cloud auth scheme counts do not match the manifest.");
assert.equal(actualScopes.size, cloudManifest.counts.distinctScopes, "Open Cloud OAuth scope count does not match the manifest.");
assert.equal(cloudManifest.operations.length, operationCount, "Open Cloud manifest operation list is incomplete.");
assert.equal(cloudManifest.source.repository, "Roblox/creator-docs");
assert.equal(cloudManifest.source.path, "content/en-us/reference/cloud/openapi.json");
console.log("Roblox Engine and Open Cloud API database validation passed.");
