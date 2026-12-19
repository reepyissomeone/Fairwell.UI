#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "data/roblox-open-cloud-api-manifest.json"), "utf8"));
const [command, ...args] = process.argv.slice(2);
const spec = ["operation", "operation-path", "schema"].includes(command)
  ? JSON.parse(fs.readFileSync(path.join(root, "data/roblox-open-cloud-openapi.json"), "utf8"))
  : null;
const usage = () => console.log("Usage:\n  node tools/api-compat/query-open-cloud.mjs search <text> [--limit 30]\n  node tools/api-compat/query-open-cloud.mjs tag <tag name> [--limit 100]\n  node tools/api-compat/query-open-cloud.mjs path <path fragment> [--limit 100]\n  node tools/api-compat/query-open-cloud.mjs stability <STABLE|BETA|EXPERIMENTAL|missing> [--limit 100]\n  node tools/api-compat/query-open-cloud.mjs scope <permission-scope> [--limit 100]\n  node tools/api-compat/query-open-cloud.mjs auth <security-scheme> [--limit 100]\n  node tools/api-compat/query-open-cloud.mjs engine-usable <true|false> [--limit 100]\n  node tools/api-compat/query-open-cloud.mjs feature <primary-feature> [--limit 100]\n  node tools/api-compat/query-open-cloud.mjs operation <operationId>\n  node tools/api-compat/query-open-cloud.mjs operation-path <METHOD> <exact path>\n  node tools/api-compat/query-open-cloud.mjs operation-id <present|missing> [--limit 100]\n  node tools/api-compat/query-open-cloud.mjs schema <schemaName>\n  node tools/api-compat/query-open-cloud.mjs deprecated [--limit 100]");
if (!command || command === "--help") { usage(); process.exit(0); }
const term = args.find(a => !a.startsWith("--"));
if (!term && command !== "deprecated") { usage(); process.exit(2); }
const li = args.indexOf("--limit");
const limit = li >= 0 ? Math.max(1, Number(args[li + 1]) || 30) : 30;
let matches = manifest.operations;
const q = (term ?? "").toLowerCase();
if (command === "operation") {
  const operation = manifest.operations.find(item => item.operationId?.toLowerCase() === q);
  if (!operation) { console.error("Operation not found:", term); process.exit(1); }
  const detail = spec.paths[operation.path]?.[operation.method.toLowerCase()];
  if (!detail) { console.error("OpenAPI detail missing for:", operation.operationId); process.exit(1); }
  console.log(JSON.stringify({ metadata: operation, operation: detail }, null, 2));
} else if (command === "operation-path") {
  const method = String(args[0] ?? "").toLowerCase();
  const exactPath = args[1];
  if (!["get", "post", "put", "patch", "delete"].includes(method) || !exactPath) {
    console.error("Usage: operation-path <GET|POST|PUT|PATCH|DELETE> <exact path>");
    process.exit(2);
  }
  const metadata = manifest.operations.find(item => item.method.toLowerCase() === method && item.path === exactPath);
  const detail = spec.paths[exactPath]?.[method];
  if (!metadata || !detail) {
    console.error("Operation not found:", method.toUpperCase(), exactPath);
    process.exit(1);
  }
  console.log(JSON.stringify({ metadata, operation: detail }, null, 2));
} else if (command === "schema") {
  const schemaName = Object.keys(spec.components.schemas).find(name => name.toLowerCase() === q);
  if (!schemaName) { console.error("Schema not found:", term); process.exit(1); }
  console.log(JSON.stringify({ name: schemaName, schema: spec.components.schemas[schemaName] }, null, 2));
} else if (command === "search") {
  matches = matches.filter(o => [o.path, o.method, o.operationId, o.summary, ...(o.tags || [])].filter(Boolean).join(" ").toLowerCase().includes(q));
} else if (command === "tag") {
  matches = matches.filter(o => (o.tags || []).some(t => t.toLowerCase() === q));
} else if (command === "path") {
  matches = matches.filter(o => o.path.toLowerCase().includes(q));
} else if (command === "stability") {
  matches = q === "missing"
    ? matches.filter(o => !o.stability)
    : matches.filter(o => (o.stability ?? "").toLowerCase() === q);
} else if (command === "operation-id") {
  if (!["present", "missing"].includes(q)) { usage(); process.exit(2); }
  matches = matches.filter(o => Boolean(o.operationId) === (q === "present"));
} else if (command === "scope") {
  matches = matches.filter(o => (o.scopes ?? []).some(scope =>
    (typeof scope === "string" ? scope : scope.name ?? "").toLowerCase() === q
  ) || (o.security ?? []).some(requirement =>
    Object.values(requirement).some(scopes => Array.isArray(scopes) && scopes.some(scope => String(scope).toLowerCase() === q))
  ));
} else if (command === "auth") {
  matches = matches.filter(o => (o.security ?? []).some(requirement =>
    Object.keys(requirement).some(scheme => scheme.toLowerCase() === q)
  ));
} else if (command === "engine-usable") {
  if (!["true", "false"].includes(q)) { usage(); process.exit(2); }
  matches = matches.filter(o => o.engineUsability?.apiKeyWithHttpService === (q === "true"));
} else if (command === "feature") {
  matches = matches.filter(o => (o.primaryFeature ?? "").toLowerCase().includes(q));
} else if (command === "deprecated") {
  matches = matches.filter(o => o.deprecated);
} else { usage(); process.exit(2); }
console.log(JSON.stringify({ query: term ?? "deprecated", totalMatches: matches.length, results: matches.slice(0, limit) }, null, 2));
