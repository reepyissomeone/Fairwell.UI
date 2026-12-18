#!/usr/bin/env node
import { suggestMembers, suggestEnumItems, hasClass, getEnum } from "./api-database.mjs";

const [command, name, prefix = "", ...rest] = process.argv.slice(2);
const limitAt = rest.indexOf("--limit");
const limit = limitAt >= 0 ? Number(rest[limitAt + 1]) || 50 : 50;

function usage() {
  console.log("Fairwell Roblox API autocomplete");
  console.log("  node tools/api-compat/autocomplete.mjs members <ClassName> [prefix] [--limit 50]");
  console.log("  node tools/api-compat/autocomplete.mjs enum <EnumName> [prefix] [--limit 50]");
}

if (!command || command === "--help") {
  usage();
  process.exit(0);
}
if (command === "members") {
  if (!hasClass(name)) {
    console.error(JSON.stringify({ error: "Unknown Roblox class", className: name }));
    process.exit(1);
  }
  console.log(JSON.stringify({ className: name, prefix, results: suggestMembers(name, prefix, { limit }) }, null, 2));
} else if (command === "enum") {
  if (!getEnum(name)) {
    console.error(JSON.stringify({ error: "Unknown Roblox enum", enumName: name }));
    process.exit(1);
  }
  console.log(JSON.stringify({ enumName: name, prefix, results: suggestEnumItems(name, prefix, limit) }, null, 2));
} else {
  usage();
  process.exit(2);
}
