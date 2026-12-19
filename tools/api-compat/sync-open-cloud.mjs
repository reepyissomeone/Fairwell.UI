#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const sourceRepo = "Roblox/creator-docs";
const sourcePath = "content/en-us/reference/cloud/openapi.json";
const sourceUrl = `https://raw.githubusercontent.com/${sourceRepo}/main/${sourcePath}`;
const commitUrl = `https://api.github.com/repos/${sourceRepo}/commits/main`;
const methods = ["get", "post", "put", "patch", "delete", "options", "head", "trace"];

async function fetchText(url, headers = {}) {
  const response = await fetch(url, { headers: { "User-Agent": "Fairwell-UI-API-Snapshot", ...headers } });
  if (!response.ok) throw new Error(`Fetch failed (${response.status}) for ${url}`);
  return response.text();
}

const [specText, commitText] = await Promise.all([fetchText(sourceUrl), fetchText(commitUrl, { Accept: "application/vnd.github+json" })]);
const spec = JSON.parse(specText);
const commit = JSON.parse(commitText);
if (spec.openapi !== "3.0.4" || !spec.paths || !spec.components?.schemas) {
  throw new Error("The upstream Open Cloud document did not match the expected OpenAPI structure.");
}

const operations = [];
const methodsCount = {};
const byTag = {};
const stability = {};
const securitySchemeUseCounts = {};
const oauthScopes = new Set();
const declaredScopes = new Set();
const robloxExtensions = {};
let deprecatedOperations = 0;

for (const [apiPath, pathItem] of Object.entries(spec.paths)) {
  for (const method of methods) {
    const operation = pathItem[method];
    if (!operation) continue;
    methodsCount[method.toUpperCase()] = (methodsCount[method.toUpperCase()] ?? 0) + 1;
    const tags = operation.tags ?? [];
    for (const tag of tags) byTag[tag] = (byTag[tag] ?? 0) + 1;

    const security = operation.security ?? spec.security ?? [];
    for (const requirement of security) {
      for (const [scheme, scopes] of Object.entries(requirement)) {
        securitySchemeUseCounts[scheme] = (securitySchemeUseCounts[scheme] ?? 0) + 1;
        if (scheme === "roblox-oauth2") for (const scope of scopes ?? []) oauthScopes.add(scope);
      }
    }

    const operationScopes = operation["x-roblox-scopes"] ?? [];
    for (const scope of operationScopes) if (scope?.name) declaredScopes.add(scope.name);
    const level = operation["x-roblox-stability"] ?? null;
    if (level) stability[level] = (stability[level] ?? 0) + 1;
    for (const key of Object.keys(operation)) {
      if (key.startsWith("x-roblox-")) robloxExtensions[key] = (robloxExtensions[key] ?? 0) + 1;
    }

    const deprecated = Boolean(operation.deprecated || operation["x-roblox-deprecated"]);
    if (deprecated) deprecatedOperations++;
    operations.push({
      path: apiPath,
      method: method.toUpperCase(),
      operationId: operation.operationId ?? null,
      summary: operation.summary ?? null,
      tags,
      deprecated,
      ...(level ? { stability: level } : {}),
      ...(operationScopes.length ? { scopes: operationScopes } : {}),
      ...(operation.security ? { security: operation.security } : {}),
      ...(operation["x-roblox-rate-limits"] ? { rateLimits: operation["x-roblox-rate-limits"] } : {}),
      ...(operation["x-roblox-engine-usability"] ? { engineUsability: operation["x-roblox-engine-usability"] } : {}),
      ...(operation["x-roblox-primary-feature"] ? { primaryFeature: operation["x-roblox-primary-feature"] } : {}),
      ...(operation["x-roblox-deprecated"] ? { deprecation: operation["x-roblox-deprecated"] } : {}),
      ...(operation["x-roblox-alternative-for"] ? { alternativeFor: operation["x-roblox-alternative-for"] } : {}),
      ...(operation["x-roblox-recommended-alternatives"] ? { recommendedAlternatives: operation["x-roblox-recommended-alternatives"] } : {}),
      ...(operation["x-roblox-docs"] ? { docs: operation["x-roblox-docs"] } : {}),
      ...(operation["x-roblox-lua-equivalent"] ? { luaEquivalent: operation["x-roblox-lua-equivalent"] } : {})
    });
  }
}

operations.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
const manifest = {
  schemaVersion: 2,
  generatedAt: new Date().toISOString().slice(0, 10),
  source: {
    repository: sourceRepo,
    commit: commit.sha,
    commitDate: commit.commit?.committer?.date ?? commit.commit?.author?.date ?? null,
    path: sourcePath,
    officialUrl: "https://create.roblox.com/docs/cloud/reference/openapi",
    openapi: spec.openapi,
    info: spec.info
  },
  counts: {
    paths: Object.keys(spec.paths).length,
    operations: operations.length,
    schemas: Object.keys(spec.components.schemas).length,
    deprecatedOperations,
    methods: methodsCount,
    byTag,
    stability,
    securitySchemeUseCounts,
    distinctScopes: oauthScopes.size,
    distinctDeclaredScopes: declaredScopes.size,
    robloxExtensions
  },
  securitySchemes: spec.components.securitySchemes ?? {},
  scopes: [...oauthScopes].sort(),
  declaredRobloxScopes: [...declaredScopes].sort(),
  operations
};

fs.writeFileSync(path.join(root, "data/roblox-open-cloud-openapi.json"), specText.endsWith("\n") ? specText : specText + "\n");
fs.writeFileSync(path.join(root, "data/roblox-open-cloud-api-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Synced ${manifest.counts.paths} paths, ${manifest.counts.operations} operations, ${manifest.counts.schemas} schemas from ${commit.sha}.`);
