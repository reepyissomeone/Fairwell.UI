import { readFile, writeFile } from "node:fs/promises";

function decodeXml(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity) => {
    if (entity === "amp") return "&";
    if (entity === "lt") return "<";
    if (entity === "gt") return ">";
    if (entity === "quot") return '"';
    if (entity === "apos") return "'";
    if (entity[0] === "#") {
      const code = entity[1]?.toLowerCase() === "x"
        ? Number.parseInt(entity.slice(2), 16)
        : Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    }
    return _;
  });
}

function itemRanges(xml) {
  const tokens = /<\/?Item\b[^>]*>/g;
  const stack = [];
  const ranges = [];
  let match;
  while ((match = tokens.exec(xml))) {
    if (match[0].startsWith("</")) {
      const open = stack.pop();
      if (!open) throw new Error("Malformed RBXLX: unmatched </Item>.");
      ranges.push({ start: open.start, openEnd: open.end, closeStart: match.index, end: tokens.lastIndex, className: open.className });
    } else {
      const className = match[0].match(/\bclass="([^"]+)"/)?.[1];
      stack.push({ start: match.index, end: tokens.lastIndex, className });
    }
  }
  if (stack.length) throw new Error("Malformed RBXLX: unclosed <Item>.");
  return ranges;
}

function getItemName(xml, range) {
  const body = xml.slice(range.openEnd, range.closeStart);
  const childStart = body.search(/<Item\b/);
  const ownBody = childStart < 0 ? body : body.slice(0, childStart);
  const properties = ownBody.match(/<Properties>([\s\S]*?)<\/Properties>/)?.[1];
  if (!properties) return null;
  const name = properties.match(/<string name="Name">([\s\S]*?)<\/string>/)?.[1];
  return name == null ? null : decodeXml(name);
}

function toCdata(source) {
  return "<![CDATA[" + source.replaceAll("]]>", "]]]]><![CDATA[>") + "]]>";
}

export function replaceScriptSource(xml, className, instanceName, source) {
  const matches = itemRanges(xml).filter(range =>
    range.className === className && getItemName(xml, range) === instanceName
  );
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one ${className} named "${instanceName}", found ${matches.length}. Add or rename the instance in Studio before exporting.`);
  }

  const range = matches[0];
  let block = xml.slice(range.start, range.end);
  const sourcePattern = /<(ProtectedString|string) name="Source">[\s\S]*?<\/\1>/;
  const replacement = `<ProtectedString name="Source">${toCdata(source)}</ProtectedString>`;
  if (sourcePattern.test(block)) {
    block = block.replace(sourcePattern, replacement);
  } else {
    const propertiesEnd = block.indexOf("</Properties>");
    if (propertiesEnd < 0) throw new Error(`The ${className} "${instanceName}" has no Properties block.`);
    block = block.slice(0, propertiesEnd) + replacement + block.slice(propertiesEnd);
  }
  return xml.slice(0, range.start) + block + xml.slice(range.end);
}

export function injectFairwellSources(xml, moduleSource, clientSource) {
  let result = replaceScriptSource(xml, "ModuleScript", "FairwellUI", moduleSource);
  result = replaceScriptSource(result, "LocalScript", "FairwellClient", clientSource);
  return result;
}

async function main() {
  const path = process.argv[2] || "roblox/place.rbxlx";
  const [xml, moduleSource, clientSource] = await Promise.all([
    readFile(path, "utf8"),
    readFile(new URL("./FairwellUI.luau", import.meta.url), "utf8"),
    readFile(new URL("./examples/BasicMobileDemo.client.luau", import.meta.url), "utf8")
  ]);
  const updated = injectFairwellSources(xml, moduleSource, clientSource);
  await writeFile(path, updated, "utf8");
  console.log(`Injected current FairwellUI and FairwellClient source into ${path}.`);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
