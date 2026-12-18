#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "data/roblox-open-cloud-api-manifest.json"), "utf8"));
const [command, ...args] = process.argv.slice(2);
const usage = () => console.log("Usage:\n  node tools/api-compat/query-open-cloud.mjs search <text> [--limit 30]\n  node tools/api-compat/query-open-cloud.mjs tag <tag name> [--limit 100]\n  node tools/api-compat/query-open-cloud.mjs path <path fragment> [--limit 100]");
if (!command || command === "--help") { usage(); process.exit(0); }
const term = args.find(a => !a.startsWith("--"));
if (!term) { usage(); process.exit(2); }
const li = args.indexOf("--limit");
const limit = li >= 0 ? Math.max(1, Number(args[li + 1]) || 30) : 30;
let matches = manifest.operations;
if (command === "search") {
  const q = term.toLowerCase();
  matches = matches.filter(o => [o.path, o.method, o.operationId, o.summary, ...(o.tags || [])].filter(Boolean).join(" ").toLowerCase().includes(q));
} else if (command === "tag") {
  const q = term.toLowerCase();
  matches = matches.filter(o => (o.tags || []).some(t => t.toLowerCase() === q));
} else if (command === "path") {
  const q = term.toLowerCase();
  matches = matches.filter(o => o.path.toLowerCase().includes(q));
} else { usage(); process.exit(2); }
console.log(JSON.stringify({ query: term, totalMatches: matches.length, results: matches.slice(0, limit) }, null, 2));
