#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dataDir = path.join(root, "data");
const reportPath = path.join(dataDir, "roblox-engine-type-differences.json");
const manifest = JSON.parse(fs.readFileSync(path.join(dataDir, "roblox-engine-api-manifest.json"), "utf8"));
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

function documentedParameterType(yaml, className, memberName, parameterName) {
  const item = findItem(yaml, "methods", className + ":" + memberName);
  if (!item) return null;
  const match = /^    parameters:\s*\n([\s\S]*?)(?=^    [a-z_]+:|\s*$)/m.exec(item);
  const parameters = match?.[1] ?? "";
  const entries = [...parameters.matchAll(/^      - name: (.+)$/gm)];
  for (let i = 0; i < entries.length; i++) {
    const name = entries[i][1].trim().replace(/^["']|["']$/g, "");
    if (name !== parameterName) continue;
    const start = entries[i].index;
    const end = entries[i + 1]?.index ?? parameters.length;
    return firstType(parameters.slice(start, end), /^        type:\s*(.+)$/m);
  }
  return null;
}

function statusFor(referenceType, baseline, current) {
  if (!referenceType) return "not-documented";
  if (referenceType === baseline) return "baseline-matches";
  if (referenceType === current) return "current-matches";
  return "matches-neither";
}

for (const difference of report.primaryTypeDifferences) {
  const yaml = referenceByClass.get(difference.class);
  const referenceType = yaml
    ? difference.kind === "property"
      ? documentedPropertyType(yaml, difference.class, difference.member)
      : documentedReturnType(yaml, difference.class, difference.member)
    : null;
  difference.referenceType = referenceType;
  difference.referenceStatus = statusFor(referenceType, difference.baseline, difference.current);
}

for (const difference of report.parameterTypeDifferences) {
  const yaml = referenceByClass.get(difference.class);
  const referenceType = yaml
    ? documentedParameterType(yaml, difference.class, difference.member, difference.name)
    : null;
  difference.referenceType = referenceType;
  difference.referenceStatus = statusFor(referenceType, difference.baseline, difference.current);
}

const tally = list => list.reduce((counts, item) => {
  counts[item.referenceStatus] = (counts[item.referenceStatus] ?? 0) + 1;
  return counts;
}, {});
report.referenceCommit = manifest.sources.officialCreatorDocs.commit;
report.referenceAudit = {
  primary: tally(report.primaryTypeDifferences),
  parameters: tally(report.parameterTypeDifferences)
};
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
console.log("Audited Engine signature differences against " + referenceByClass.size + " official class reference pages.");
console.log(JSON.stringify(report.referenceAudit, null, 2));
