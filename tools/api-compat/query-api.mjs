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
  console.log("  node tools/api-compat/query-api.mjs datatype <DataTypeName>");
  console.log("  node tools/api-compat/query-api.mjs global <LuaGlobals|RobloxGlobals>");
  console.log("  node tools/api-compat/query-api.mjs library <LibraryName>");
  console.log("  node tools/api-compat/query-api.mjs search <text> [--limit 50]");
};
if (!command || command === "--help") { usage(); process.exit(0); }
const classes = new Map(dump.Classes.map(c => [c.Name, c]));
const enums = new Map(dump.Enums.map(e => [e.Name, e]));
const nameArg = args.find(a => !a.startsWith("--"));
if (command === "class") {
  const name = nameArg;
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
  const name = nameArg;
  const target = enums.get(name);
  if (!target) { console.error("Enum not found:", name); process.exit(1); }
  console.log(JSON.stringify(target, null, 2));
 } else if (["datatype", "global", "library"].includes(command)) {
  const category = command === "datatype" ? "datatypes" : command === "global" ? "globals" : "libraries";
  const files = [
    "roblox-datatypes-reference-01.json",
    "roblox-datatypes-reference-02.json",
    "roblox-datatypes-reference-03.json",
    "roblox-datatypes-globals-libraries-reference-01.json",
    "roblox-libraries-reference-02.json"
  ];
  let found = null;
  for (const file of files) {
    const bundle = JSON.parse(fs.readFileSync(path.join(root, "data", file), "utf8"));
    found ??= bundle.items[category + "/" + nameArg + ".yaml"] ?? (category === "datatypes" ? bundle.items[nameArg + ".yaml"] : null) ?? null;
  }
  if (!found) { console.error(category + " reference not found:", nameArg); process.exit(1); }
  console.log(found);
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
  const referenceFiles = [
    "roblox-datatypes-reference-01.json",
    "roblox-datatypes-reference-02.json",
    "roblox-datatypes-reference-03.json",
    "roblox-datatypes-globals-libraries-reference-01.json",
    "roblox-libraries-reference-02.json"
  ];
  for (const file of referenceFiles) {
    const bundle = JSON.parse(fs.readFileSync(path.join(root, "data", file), "utf8"));
    for (const key of Object.keys(bundle.items)) {
      const parts = key.split("/");
      const category = parts.length > 1 ? parts[0] : "datatypes";
      const filename = parts.at(-1);
      const entryName = filename.endsWith(".yaml") ? filename.slice(0, -5) : filename;
      if (entryName.toLowerCase().includes(q)) matches.push({ kind: category, name: entryName, sourceFile: file });
    }
  }
  console.log(JSON.stringify({ query: term, totalMatches: matches.length, results: matches.slice(0, limit) }, null, 2));
} else {
  usage();
  process.exit(2);
}
