#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dumpPath = path.join(root, "data/roblox-engine-full-api-dump.json");
const dump = JSON.parse(fs.readFileSync(dumpPath, "utf8"));
const [command, ...args] = process.argv.slice(2);
const usage = () => {
  console.log("Fairwell Roblox API query");
  console.log("  node tools/api-compat/query-api.mjs class <ClassName> [--inherited]");
  console.log("  node tools/api-compat/query-api.mjs enum <EnumName>");
  console.log("  node tools/api-compat/query-api.mjs search <text> [--limit 50]");
};
if (!command || command === "--help") { usage(); process.exit(0); }
const classes = new Map(dump.Classes.map(c => [c.Name, c]));
const enums = new Map(dump.Enums.map(e => [e.Name, e]));
if (command === "class") {
  const name = args.find(a => !a.startsWith("--"));
  const target = classes.get(name);
  if (!target) { console.error("Class not found:", name); process.exit(1); }
  const inherited = args.includes("--inherited");
  const chain = [];
  let current = target;
  const seen = new Set();
  while (current && !seen.has(current.Name)) {
    seen.add(current.Name);
    chain.push(current);
    current = inherited && current.Superclass ? classes.get(current.Superclass) : null;
  }
  console.log(JSON.stringify({
    name: target.Name,
    superclass: target.Superclass ?? null,
    tags: target.Tags ?? [],
    inheritance: chain.map(c => c.Name),
    members: chain.flatMap(c => (c.Members ?? []).map(m => ({ definedOn: c.Name, ...m })))
  }, null, 2));
} else if (command === "enum") {
  const name = args.find(a => !a.startsWith("--"));
  const target = enums.get(name);
  if (!target) { console.error("Enum not found:", name); process.exit(1); }
  console.log(JSON.stringify(target, null, 2));
} else if (command === "search") {
  const term = args.find(a => !a.startsWith("--"));
  if (!term) { usage(); process.exit(2); }
  const limitIndex = args.indexOf("--limit");
  const limit = limitIndex >= 0 ? Math.max(1, Number(args[limitIndex + 1]) || 50) : 50;
  const q = term.toLowerCase();
  const matches = [];
  for (const c of dump.Classes) {
    if (c.Name.toLowerCase().includes(q)) matches.push({ kind: "class", name: c.Name, superclass: c.Superclass ?? null });
    for (const m of c.Members ?? []) if (m.Name.toLowerCase().includes(q)) matches.push({ kind: m.MemberType.toLowerCase(), class: c.Name, name: m.Name, security: m.Security, tags: m.Tags ?? [] });
  }
  for (const e of dump.Enums) if (e.Name.toLowerCase().includes(q)) matches.push({ kind: "enum", name: e.Name, items: e.Items?.length ?? 0 });
  console.log(JSON.stringify({ query: term, totalMatches: matches.length, results: matches.slice(0, limit) }, null, 2));
} else {
  usage();
  process.exit(2);
}
