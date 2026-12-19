#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dataDir = path.join(root, "data");
const reportPath = path.join(dataDir, "roblox-engine-type-differences.json");
const manifestPath = path.join(dataDir, "roblox-engine-api-manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const reportText = fs.readFileSync(reportPath, "utf8");
const report = JSON.parse(reportText.endsWith("\\n") ? reportText.slice(0, -2) : reportText);
const referenceByClass = new Map();

for (const relativePath of manifest.referenceFiles ?? []) {
  const bundle = JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
  if (bundle.category !== "classes") continue;
  for (const [filename, yaml] of Object.entries(bundle.items ?? {})) {
    const name = filename.split("/").at(-1).replace(/\.yaml$/, "");
    referenceByClass.set(name, yaml);
  }
}

function sectionText(yaml, section) {
  const match = new RegExp("^" + section + ":\\s*$", "m").exec(yaml);
  if (!match) return "";
  const start = match.index + match[0].length;
  const rest = yaml.slice(start);
  const next = /^\w[\w_]*:\s*(?:.*)$/m.exec(rest);
  return rest.slice(0, next ? next.index : rest.length);
}

function findItem(yaml, section, itemName) {
  const body = sectionText(yaml, section);
  const starts = [...body.matchAll(/^  - name: (.+)$/gm)];
  for (let i = 0; i < starts.length; i++) {
    const name = starts[i][1].trim().replace(/^["']|["']$/g, "");
    if (name !== itemName) continue;
    const start = starts[i].index;
    const end = starts[i + 1]?.index ?? body.length;
    return body.slice(start, end);
  }
  return null;
}

function firstType(block, expression) {
  if (!block) return null;
  const match = expression.exec(block);
  return match?.[1]?.trim().replace(/^["']|["']$/g, "") ?? null;
}

function documentedPropertyType(yaml, className, memberName) {
  const item = findItem(yaml, "properties", className + "." + memberName);
  return firstType(item, /^    type:\s*(.+)$/m);
}

function documentedReturnType(yaml, className, memberName) {
  const item = findItem(yaml, "methods", className + ":" + memberName);
  if (!item) return null;
  const match = /^    returns:\s*\n([\s\S]*?)(?=^    [a-z_]+:|\s*$)/m.exec(item);
  return firstType(match?.[1] ?? null, /^      - type:\s*(.+)$/m);
}

function documentedReturnTypes(yaml, className, memberName) {
  const item = findItem(yaml, "methods", className + ":" + memberName);
  if (!item) return null;
  const match = /^    returns:\s*\n([\s\S]*?)(?=^    [a-z_]+:|\s*$)/m.exec(item);
  if (!match) return null;
  return [...match[1].matchAll(/^      - type:\s*(.+)$/gm)].map(entry => entry[1].trim().replace(/^["']|["']$/g, ""));
}
function documentedParameterType(yaml, className, memberName, parameterName) {
  const item = findItem(yaml, "methods", className + ":" + memberName);
  if (!item) return null;
  const lines = item.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const entry = /^      - name: (.+)$/.exec(lines[i]);
    if (!entry || entry[1].trim().replace(/^["']|["']$/g, "") !== parameterName) continue;
    for (let j = i + 1; j < lines.length; j++) {
      if (/^      - name: /.test(lines[j]) || /^    [a-z_]+:/.test(lines[j])) break;
      const type = /^        type:\s*(.+)$/.exec(lines[j]);
      if (type) return type[1].trim().replace(/^["']|["']$/g, "");
    }
  }
  return null;
}

function statusFor(referenceType, baseline, current) {
  if (!referenceType) return "not-documented";
  const comparableType = referenceType.endsWith("?") ? referenceType.slice(0, -1) : referenceType;
  if (comparableType.toLowerCase() === "tuple") return "tuple-documented";
  if (comparableType === baseline) return "baseline-matches";
  if (comparableType === current) return "current-matches";
  return "matches-neither";
}

const accoutrementDocs = referenceByClass.get("Accoutrement");
const tweenServiceDocs = referenceByClass.get("TweenService");
const adServiceDocs = referenceByClass.get("AdService");
assert.equal(documentedPropertyType(accoutrementDocs, "Accoutrement", "AttachmentPoint"), "CFrame");
assert.equal(documentedReturnType(tweenServiceDocs, "TweenService", "Create"), "Tween");
assert.equal(documentedParameterType(adServiceDocs, "AdService", "GetCampaignEligibilityAsync", "player"), "Player?");
for (const difference of report.primaryTypeDifferences) {
  const yaml = referenceByClass.get(difference.class);
  const section = difference.kind === "property" ? "properties" : "methods";
  const itemName = difference.kind === "property"
    ? difference.class + "." + difference.member
    : difference.class + ":" + difference.member;
  const referenceMember = yaml ? findItem(yaml, section, itemName) : null;
  const referenceType = yaml
    ? difference.kind === "property"
      ? documentedPropertyType(yaml, difference.class, difference.member)
      : documentedReturnType(yaml, difference.class, difference.member)
    : null;
  difference.referenceClassDocumented = Boolean(yaml);
  difference.referenceMemberDocumented = Boolean(referenceMember);
  difference.referenceType = referenceType;
  difference.referenceStatus = statusFor(referenceType, difference.baseline, difference.current);
}

for (const difference of report.parameterTypeDifferences) {
  const yaml = referenceByClass.get(difference.class);
  const method = yaml ? findItem(yaml, "methods", difference.class + ":" + difference.member) : null;
  const referenceParameterDocumented = Boolean(method?.split(/\r?\n/).some(line => {
    const entry = /^      - name: (.+)$/.exec(line);
    return entry?.[1].trim().replace(/^["']|["']$/g, "") === difference.name;
  }));
  const referenceType = yaml
    ? documentedParameterType(yaml, difference.class, difference.member, difference.name)
    : null;
  difference.referenceClassDocumented = Boolean(yaml);
  difference.referenceMemberDocumented = Boolean(method);
  difference.referenceParameterDocumented = referenceParameterDocumented;
  difference.referenceType = referenceType;
  difference.referenceStatus = statusFor(referenceType, difference.baseline, difference.current);
}

for (const difference of report.returnArityDifferences ?? []) {
  const yaml = referenceByClass.get(difference.class);
  const referenceTypes = yaml ? documentedReturnTypes(yaml, difference.class, difference.member) : null;
  difference.referenceClassDocumented = Boolean(yaml);
  difference.referenceMemberDocumented = Boolean(yaml && findItem(yaml, "methods", difference.class + ":" + difference.member));
  difference.referenceReturnTypes = referenceTypes;
  difference.referenceStatus = !referenceTypes ? "not-documented"
    : referenceTypes.some(type => type.toLowerCase() === "tuple") ? "tuple-documented"
    : referenceTypes.length === difference.currentCount ? "current-arity-matches"
    : referenceTypes.length === difference.baselineCount ? "baseline-arity-matches"
    : "matches-neither";
}
for (const method of report.multiReturnMethods ?? []) {
  const yaml = referenceByClass.get(method.class);
  const referenceTypes = yaml ? documentedReturnTypes(yaml, method.class, method.member) : null;
  method.referenceClassDocumented = Boolean(yaml);
  method.referenceMemberDocumented = Boolean(yaml && findItem(yaml, "methods", method.class + ":" + method.member));
  method.referenceReturnTypes = referenceTypes;
  method.referenceStatus = !referenceTypes ? "not-documented"
    : referenceTypes.some(type => type.toLowerCase() === "tuple") ? "tuple-documented"
    : referenceTypes.length > 1 ? "documented-multiple"
    : "documented-other";
}
const tally = list => list.reduce((counts, item) => {
  counts[item.referenceStatus] = (counts[item.referenceStatus] ?? 0) + 1;
  return counts;
}, {});
report.referenceCommit = manifest.sources.officialCreatorDocs.commit;
report.referenceAudit = {
  primary: {
    statuses: tally(report.primaryTypeDifferences),
    entriesWithClassDocs: report.primaryTypeDifferences.filter(item => item.referenceClassDocumented).length,
    entriesWithMemberDocs: report.primaryTypeDifferences.filter(item => item.referenceMemberDocumented).length
  },
  parameters: {
    statuses: tally(report.parameterTypeDifferences),
    entriesWithClassDocs: report.parameterTypeDifferences.filter(item => item.referenceClassDocumented).length,
    entriesWithMethodDocs: report.parameterTypeDifferences.filter(item => item.referenceMemberDocumented).length,
    entriesWithParameterDocs: report.parameterTypeDifferences.filter(item => item.referenceParameterDocumented).length
  },
  returnArity: {
    statuses: tally(report.returnArityDifferences ?? []),
    entriesWithClassDocs: (report.returnArityDifferences ?? []).filter(item => item.referenceClassDocumented).length,
    entriesWithMethodDocs: (report.returnArityDifferences ?? []).filter(item => item.referenceMemberDocumented).length
  },
  multiReturnMethods: {
    statuses: tally(report.multiReturnMethods ?? []),
    entriesWithClassDocs: (report.multiReturnMethods ?? []).filter(item => item.referenceClassDocumented).length,
    entriesWithMethodDocs: (report.multiReturnMethods ?? []).filter(item => item.referenceMemberDocumented).length
  }
};
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
manifest.typeComparison.referenceAudit = report.referenceAudit;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log("Audited Engine signature differences against " + referenceByClass.size + " official class reference pages.");
console.log(JSON.stringify(report.referenceAudit, null, 2));
