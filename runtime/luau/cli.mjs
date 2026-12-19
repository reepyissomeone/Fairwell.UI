#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { runLuau } from "./runner.mjs";

function usage() {
  console.log("Fairwell Luau runner");
  console.log("Usage: fairwell-luau <script.luau> [--timeout-ms N] [--json]");
  console.log("Runs a script in an isolated worker with the Fairwell preview compatibility layer.");
}

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  usage();
  process.exit(0);
}

let file;
let timeoutMs = 2_000;
let json = false;
for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === "--json") { json = true; continue; }
  if (arg === "--timeout-ms") {
    const value = Number(args[++index]);
    if (!Number.isInteger(value)) {
      console.error("--timeout-ms requires an integer.");
      process.exit(2);
    }
    timeoutMs = value;
    continue;
  }
  if (arg.startsWith("-")) {
    console.error(`Unknown option: ${arg}`);
    usage();
    process.exit(2);
  }
  if (file) {
    console.error("Only one script file can be run at a time.");
    process.exit(2);
  }
  file = arg;
}

if (!file) {
  usage();
  process.exit(2);
}

try {
  const source = await readFile(resolve(file), "utf8");
  const result = await runLuau(source, { timeoutMs, chunkName: file });
  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const line of result.output) console.log(line);
    if (result.truncated) console.warn("[Fairwell] Output was truncated by the configured limit.");
    if (result.ok && result.values.length) console.log("[return]", ...result.values);
    if (!result.ok) console.error(`[Fairwell] ${result.error}`);
    console.log(`[Fairwell] ${result.ok ? "completed" : "failed"} in ${result.durationMs} ms`);
  }
  process.exitCode = result.ok ? 0 : 1;
} catch (error) {
  console.error(`[Fairwell] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
