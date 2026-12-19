#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const docsRepo = "Roblox/creator-docs";
const commitUrl = `https://api.github.com/repos/${docsRepo}/commits/main`;
const categories = ["classes", "datatypes", "enums", "globals", "libraries"];
const chunkSize = 25;

async function fetchResponse(url, headers = {}) {
  const response = await fetch(url, { headers: { "User-Agent": "Fairwell-UI-API-Snapshot", ...headers } });
  if (!response.ok) throw new Error(`Fetch failed (${response.status}) for ${url}`);
  return response;
}
async function fetchText(url, headers = {}) {
  return (await fetchResponse(url, headers)).text();
}
const commit = JSON.parse(await fetchText(commitUrl, { Accept: "application/vnd.github+json" }));
const treeUrl = `https://api.github.com/repos/${docsRepo}/git/trees/${commit.sha}?recursive=1`;
const tree = JSON.parse(await fetchText(treeUrl, { Accept: "application/vnd.github+json" }));
if (tree.truncated) throw new Error("Creator Docs Git tree was truncated; refusing to create an incomplete reference bundle.");

const pathPattern = /^content\/en-us\/reference\/engine\/(classes|datatypes|enums|globals|libraries)\/[^/]+\.yaml$/;
const sourcePaths = tree.tree.filter(item => item.type === "blob" && pathPattern.test(item.path));
const grouped = Object.fromEntries(categories.map(category => [category, sourcePaths.filter(item => item.path.split("/")[4] === category)]));
for (const category of categories) {
  if (!grouped[category].length) throw new Error(`No official Engine reference pages found for category ${category}.`);
}

const allFiles = sourcePaths.map(item => item.path);
const contents = new Map();
let cursor = 0;
const worker = async () => {
  while (true) {
    const index = cursor++;
    if (index >= allFiles.length) return;
    const filePath = allFiles[index];
    const url = `https://raw.githubusercontent.com/${docsRepo}/${commit.sha}/${filePath}`;
    let lastError;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        contents.set(filePath, await fetchText(url));
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
    if (lastError) throw new Error(`Unable to fetch ${filePath}: ${lastError.message}`);
  }
};
await Promise.all(Array.from({ length: 16 }, worker));
if (contents.size !== allFiles.length) throw new Error(`Fetched ${contents.size} of ${allFiles.length} reference pages.`);

function normalizeDocType(value) {
  if (typeof value !== "string") return null;
  return value.trim().replace(/^(Class|Datatype|Enum|Global|Library)\\./, "");
}
function parseClassReference(yaml, className) {
  const members = new Map();
  let section = null;
  let member = null;
  let list = null;
  let parameter = null;
  const save = () => {
    if (!member?.name) return;
    members.set(member.name, member);
  };
  for (const line of yaml.split(/\\r?\\n/)) {
    const sectionMatch = line.match(/^(properties|methods|events|callbacks):\\s*$/);
    if (sectionMatch) { save(); member = null; section = sectionMatch[1]; list = null; parameter = null; continue; }
    const memberMatch = line.match(/^  - name: (.+)$/);
    if (memberMatch && section) {
      save();
      let name = memberMatch[1].trim().replace(/^['"]|['"]$/g, "");
      name = name.replace(new RegExp("^" + className.replace(/[.*+?^$()|[\\]\\\\]/g, "\\\\if (contents.size !== allFiles.length) throw new Error(`Fetched ${contents.size} of ${allFiles.length} reference pages.`);") + "[:.]"), "");
      member = { name, parameters: [], returns: [] };
      list = null; parameter = null;
      continue;
    }
    if (!member) continue;
    if (section === "properties") {
      const propertyType = line.match(/^    type: (.+)$/);
      if (propertyType) member.type = propertyType[1].trim();
    }
    if (/^    parameters:\\s*$/.test(line)) { list = "parameters"; parameter = null; continue; }
    if (/^    returns:\\s*$/.test(line)) { list = "returns"; parameter = null; continue; }
    if (list === "parameters") {
      const parameterName = line.match(/^      - name: (.+)$/);
      if (parameterName) {
        parameter = { name: parameterName[1].trim().replace(/^['"]|['"]$/g, "") };
        member.parameters.push(parameter);
        continue;
      }
      const parameterType = line.match(/^        type: (.+)$/);
      if (parameterType && parameter) parameter.type = parameterType[1].trim();
    } else if (list === "returns") {
      const returnType = line.match(/^      - type: (.+)$/);
      if (returnType) member.returns.push({ type: returnType[1].trim() });
    }
  }
  save();
  return members;
}
const classReferenceIndex = new Map();
for (const item of grouped.classes) {
  const className = path.basename(item.path, ".yaml");
  classReferenceIndex.set(className, parseClassReference(contents.get(item.path), className));
}


const dataDir = path.join(root, "data");
const referenceFiles = [];
const publicNames = {};
for (const category of categories) {
  const entries = grouped[category].sort((a, b) => a.path.localeCompare(b.path));
  publicNames[category] = entries.map(item => path.basename(item.path, ".yaml")).sort();
  for (let offset = 0, shard = 1; offset < entries.length; offset += chunkSize, shard++) {
    const items = {};
    for (const item of entries.slice(offset, offset + chunkSize)) {
      items[path.basename(item.path)] = contents.get(item.path);
    }
    const filename = `roblox-engine-reference-${category}-${String(shard).padStart(2, "0")}.json`;
    fs.writeFileSync(path.join(dataDir, filename), JSON.stringify({
      sourceCommit: commit.sha,
      category,
      items
    }) + "\n");
    referenceFiles.push(`data/${filename}`);
  }
}

const manifestPath = path.join(dataDir, "roblox-engine-api-manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const typeReportPath = path.join(dataDir, "roblox-engine-type-differences.json");
if (fs.existsSync(typeReportPath)) {
  const typeReport = JSON.parse(fs.readFileSync(typeReportPath, "utf8"));
  const classify = (referenceType, baseline, current) => {
    if (!referenceType) return "not-documented";
    const doc = normalizeDocType(referenceType);
    if (doc === normalizeDocType(baseline)) return "docs-confirm-baseline";
    if (doc === normalizeDocType(current)) return "docs-confirm-current";
    return "docs-other";
  };
  for (const difference of typeReport.primaryTypeDifferences) {
    const member = classReferenceIndex.get(difference.class)?.get(difference.member);
    const referenceType = difference.kind === "property" ? member?.type : member?.returns?.[0]?.type;
    difference.referenceType = referenceType ?? null;
    difference.referenceStatus = classify(referenceType, difference.baseline, difference.current);
  }
  for (const difference of typeReport.parameterTypeDifferences) {
    const member = classReferenceIndex.get(difference.class)?.get(difference.member);
    const parameter = member?.parameters?.find(item => item.name === difference.name);
    const referenceType = parameter?.type;
    difference.referenceType = referenceType ?? null;
    difference.referenceStatus = classify(referenceType, difference.baseline, difference.current);
  }
  const countStatuses = list => list.reduce((counts, item) => {
    counts[item.referenceStatus] = (counts[item.referenceStatus] ?? 0) + 1;
    return counts;
  }, {});
  typeReport.referenceCommit = commit.sha;
  typeReport.referenceAudit = {
    primary: countStatuses(typeReport.primaryTypeDifferences),
    parameters: countStatuses(typeReport.parameterTypeDifferences)
  };
  manifest.typeComparison.referenceAudit = typeReport.referenceAudit;
  fs.writeFileSync(typeReportPath, JSON.stringify(typeReport, null, 2) + "\\n");
}
manifest.schemaVersion = 2;
manifest.generatedAt = new Date().toISOString().slice(0, 10);
manifest.sources.officialCreatorDocs = {
  repository: docsRepo,
  commit: commit.sha,
  commitDate: commit.commit?.committer?.date ?? commit.commit?.author?.date ?? null,
  root: "https://create.roblox.com/docs/reference/engine",
  treePath: "content/en-us/reference/engine"
};
manifest.publicDocumentationNames = publicNames;
manifest.counts.publicDocumentation = {
  classes: grouped.classes.length,
  datatypes: grouped.datatypes.length,
  enums: grouped.enums.length,
  globals: grouped.globals.length,
  libraries: grouped.libraries.length
};
manifest.counts.publicDocumentationTotals = {
  ...manifest.counts.publicDocumentation,
  globals: manifest.counts.publicDocumentation.globals === 2
    ? (manifest.counts.publicDocumentationTotals?.globals ?? 50)
    : manifest.counts.publicDocumentation.globals
};
manifest.referenceFiles = referenceFiles;
manifest.coverageNotes = {
  ...(manifest.coverageNotes ?? {}),
  classMembers: "The Studio API dump includes class members and signatures; all official public class reference YAML pages are also bundled.",
  classes: `All ${grouped.classes.length} official public Engine class reference YAML pages are bundled.`,
  datatypes: `All ${grouped.datatypes.length} official datatype reference YAML pages are bundled.`,
  globals: `All ${grouped.globals.length} official global reference YAML files are bundled.`,
  libraries: `All ${grouped.libraries.length} official library reference YAML pages are bundled.`,
  enums: `All ${grouped.enums.length} official public enum reference YAML pages are bundled; the Studio dump separately contains ${manifest.counts.fullDump.enums} enum definitions and ${manifest.counts.fullDump.enumItems} enum items.`,
  openCloud: "Open Cloud is cataloged separately from Engine APIs."
};

// Remove old partial bundles and stale generated shards only after every current page was fetched and written.
for (const name of fs.readdirSync(dataDir)) {
  const isOldBundle = /^roblox-datatypes-reference-\d+\.json$/.test(name) ||
    /^roblox-datatypes-globals-libraries-reference-\d+\.json$/.test(name) ||
    /^roblox-libraries-reference-\d+\.json$/.test(name);
  const isStaleShard = /^roblox-engine-reference-(classes|datatypes|enums|globals|libraries)-\d+\.json$/.test(name) &&
    !referenceFiles.includes(`data/${name}`);
  if (isOldBundle || isStaleShard) fs.rmSync(path.join(dataDir, name));
}
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Bundled ${contents.size} official Engine reference pages from ${commit.sha}: ${categories.map(category => `${category}=${grouped[category].length}`).join(", ")}.`);
