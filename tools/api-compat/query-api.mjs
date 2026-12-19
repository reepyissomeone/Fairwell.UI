#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getMemberAccess } from "./api-database.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dataDir = path.join(root, "data");
const dump = JSON.parse(fs.readFileSync(path.join(dataDir, "roblox-engine-full-api-dump.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(dataDir, "roblox-engine-api-manifest.json"), "utf8"));
const [command, ...args] = process.argv.slice(2);
const categories = {
  class: "classes",
  enum: "enums",
  datatype: "datatypes",
  global: "globals",
  library: "libraries"
};
const usage = () => {
  console.log("Fairwell Roblox API query");
  console.log("  node tools/api-compat/query-api.mjs class <ClassName> [--inherited] [--docs]");
  console.log("  node tools/api-compat/query-api.mjs enum <EnumName> [--docs]");
  console.log("  node tools/api-compat/query-api.mjs datatype <DataTypeName>");
  console.log("  node tools/api-compat/query-api.mjs global <LuaGlobals|RobloxGlobals>");
  console.log("  node tools/api-compat/query-api.mjs library <LibraryName>");
  console.log("  node tools/api-compat/query-api.mjs reference <class|enum|datatype|global|library> <Name>");
  console.log("  node tools/api-compat/query-api.mjs search <text> [--limit 50]");
  console.log("  node tools/api-compat/query-api.mjs differences [ClassName[.MemberName]] [--limit 50]");
  console.log("  node tools/api-compat/query-api.mjs coverage [--missing|--missing-details|--missing-enums|--missing-enum-details|--services] [--limit 50]");
  console.log("  node tools/api-compat/query-api.mjs members [--class Name] [--class-public true|false|unknown] [--class-user-facing true|false|unknown] [--class-creatable true|false|unknown] [--security Level] [--tag Tag] [--capability Name] [--write-capability Name] [--scriptable true|false|unknown] [--thread-safety Level] [--release-state State] [--not-scriptable] [--multi-return] [--context client|server|plugin|unknown] [--accessible-only] [--limit 50]");
};
if (!command || command === "--help") { usage(); process.exit(0); }

const classes = new Map(dump.Classes.map(c => [c.Name, c]));
const enums = new Map(dump.Enums.map(e => [e.Name, e]));
let referenceCache = null;
function loadReferences() {
  if (referenceCache) return referenceCache;
  referenceCache = new Map();
  for (const relativePath of manifest.referenceFiles ?? []) {
    const bundle = JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
    const category = bundle.category;
    for (const [filename, content] of Object.entries(bundle.items ?? {})) {
      const name = filename.split("/").at(-1).replace(/\.yaml$/, "");
      referenceCache.set(category + "/" + name, content);
    }
  }
  return referenceCache;
}
function getReference(category, name) {
  const plural = categories[category] ?? category;
  return loadReferences().get(plural + "/" + name) ?? null;
}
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
  const result = {
    name: target.Name,
    superclass: target.Superclass ?? null,
    tags: target.Tags ?? [],
    isPublic: target.IsPublic ?? null,
    isUserFacing: target.IsUserFacing ?? null,
    isScriptCreatable: target.IsScriptCreatable ?? null,
    capabilities: target.Capabilities ?? [],
    inheritance: chain.map(c => c.Name),
    members: chain.flatMap(c => (c.Members ?? []).map(m => ({ definedOn: c.Name, ...m })))
  };
  if (args.includes("--docs")) result.reference = getReference("class", name);
  console.log(JSON.stringify(result, null, 2));
} else if (command === "enum") {
  const name = nameArg;
  const target = enums.get(name);
  if (!target) { console.error("Enum not found:", name); process.exit(1); }
  const result = { ...target };
  if (args.includes("--docs")) result.reference = getReference("enum", name);
  console.log(JSON.stringify(result, null, 2));
} else if (["datatype", "global", "library"].includes(command)) {
  const found = getReference(command, nameArg);
  if (!found) { console.error(command + " reference not found:", nameArg); process.exit(1); }
  console.log(found);
} else if (command === "reference") {
  const category = args[0];
  const name = args[1];
  if (!categories[category] || !name) { usage(); process.exit(2); }
  const found = getReference(category, name);
  if (!found) { console.error(category + " reference not found:", name); process.exit(1); }
  console.log(found);
} else if (command === "members") {
  const valueAfter = flag => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : null;
  };
  const classFilter = valueAfter("--class")?.toLowerCase();
  const classPublicFilter = valueAfter("--class-public")?.toLowerCase();
  const classUserFacingFilter = valueAfter("--class-user-facing")?.toLowerCase();
  const classCreatableFilter = valueAfter("--class-creatable")?.toLowerCase();
  const securityFilter = valueAfter("--security")?.toLowerCase();
  const tagFilter = valueAfter("--tag")?.toLowerCase();
  const capabilityFilter = valueAfter("--capability")?.toLowerCase();
  const writeCapabilityFilter = valueAfter("--write-capability")?.toLowerCase();
  const scriptabilityFilter = valueAfter("--scriptable")?.toLowerCase();
  const threadFilter = valueAfter("--thread-safety")?.toLowerCase();
  const releaseFilter = valueAfter("--release-state")?.toLowerCase();
  const contextFilter = valueAfter("--context")?.toLowerCase();
  if (scriptabilityFilter && !["true", "false", "unknown"].includes(scriptabilityFilter)) { usage(); process.exit(2); }
  if (contextFilter && !["client", "server", "plugin", "unknown"].includes(contextFilter)) { usage(); process.exit(2); }
  if (args.includes("--accessible-only") && !contextFilter) { usage(); process.exit(2); }
  for (const filter of [classPublicFilter, classUserFacingFilter, classCreatableFilter]) {
    if (filter && !["true", "false", "unknown"].includes(filter)) { usage(); process.exit(2); }
  }
  const limit = Math.max(1, Number(valueAfter("--limit")) || 50);
  const results = [];
  for (const cls of dump.Classes) {
    if (classFilter && !cls.Name.toLowerCase().includes(classFilter)) continue;
    if (classPublicFilter && (classPublicFilter === "unknown" ? cls.IsPublic != null : String(cls.IsPublic) !== classPublicFilter)) continue;
    if (classUserFacingFilter && (classUserFacingFilter === "unknown" ? cls.IsUserFacing != null : String(cls.IsUserFacing) !== classUserFacingFilter)) continue;
    if (classCreatableFilter && (classCreatableFilter === "unknown" ? cls.IsScriptCreatable != null : String(cls.IsScriptCreatable) !== classCreatableFilter)) continue;
    for (const member of cls.Members ?? []) {
      const security = member.Security ?? null;
      const securityText = JSON.stringify(security ?? "").toLowerCase();
      const tags = member.Tags ?? [];
      const capabilities = member.Capabilities ?? [];
      const writeCapabilities = member.WriteCapabilities ?? [];
      if (securityFilter && !securityText.includes(securityFilter)) continue;
      if (tagFilter && !tags.some(tag => tag.toLowerCase() === tagFilter)) continue;
      if (capabilityFilter && !capabilities.some(capability => String(capability).toLowerCase() === capabilityFilter)) continue;
      if (writeCapabilityFilter && !writeCapabilities.some(capability => String(capability).toLowerCase() === writeCapabilityFilter)) continue;
      if (scriptabilityFilter === "true" && member.IsScriptable !== true) continue;
      if (scriptabilityFilter === "false" && member.IsScriptable !== false) continue;
      if (scriptabilityFilter === "unknown" && member.IsScriptable != null) continue;
      if (threadFilter && String(member.ThreadSafety ?? "").toLowerCase() !== threadFilter) continue;
      if (releaseFilter && String(member.ReleaseState ?? "").toLowerCase() !== releaseFilter) continue;
      if (args.includes("--not-scriptable") && member.IsScriptable !== false && !tags.includes("NotScriptable")) continue;
      if (args.includes("--multi-return") && (member.ApiDump2ReturnTypes?.length ?? 0) < 2) continue;
      const access = contextFilter ? getMemberAccess(member, contextFilter) : null;
      if (args.includes("--accessible-only") && !access?.allowed) continue;
      results.push({
        class: cls.Name, classTags: cls.Tags ?? [], classIsPublic: cls.IsPublic ?? null,
        classIsUserFacing: cls.IsUserFacing ?? null, classIsScriptCreatable: cls.IsScriptCreatable ?? null,
        name: member.Name, memberType: member.MemberType,
        security, tags, capabilities, writeCapabilities,
        isScriptable: member.IsScriptable ?? null, releaseState: member.ReleaseState ?? null,
        replacedWith: member.ReplacedWith ?? null, threadSafety: member.ThreadSafety ?? null,
        access, parameters: member.Parameters ?? [], returnType: member.ReturnType ?? null,
        returnTypes: member.ApiDump2ReturnTypes ?? member.ReturnTypes ?? (member.ReturnType ? [member.ReturnType] : [])
      });
    }
  }
  console.log(JSON.stringify({ filters: {
    class: classFilter, classPublic: classPublicFilter, classUserFacing: classUserFacingFilter, classCreatable: classCreatableFilter,
    security: securityFilter, tag: tagFilter, capability: capabilityFilter,
    threadSafety: threadFilter, releaseState: releaseFilter, notScriptable: args.includes("--not-scriptable")
  }, totalMatches: results.length, results: results.slice(0, limit) }, null, 2));
} else if (command === "coverage") {
  const documented = new Set(manifest.publicDocumentationNames?.classes ?? []);
  const documentedEnums = new Set(manifest.publicDocumentationNames?.enums ?? []);
  const dumpEnumNames = new Set(dump.Enums.map(en => en.Name));
  const services = dump.Classes.filter(cls => (cls.Tags ?? []).includes("Service"));
  const undocumented = dump.Classes.filter(cls => !documented.has(cls.Name));
  const undocumentedEnums = dump.Enums.filter(en => !documentedEnums.has(en.Name));
  const enumReferences = new Map(undocumentedEnums.map(en => [en.Name, []]));
  const collectEnumReferences = (value, location) => {
    if (!value || typeof value !== "object") return;
    if (value.Category === "Enum" && enumReferences.has(value.Name)) {
      enumReferences.get(value.Name).push(location);
    }
    for (const nested of Object.values(value)) {
      if (nested && typeof nested === "object") collectEnumReferences(nested, location);
    }
  };
  for (const cls of dump.Classes) {
    for (const member of cls.Members ?? []) {
      collectEnumReferences(member.ValueType, `${cls.Name}.${member.Name}`);
      collectEnumReferences(member.ReturnType, `${cls.Name}.${member.Name} return`);
      for (const parameter of member.Parameters ?? []) {
        collectEnumReferences(parameter.Type, `${cls.Name}.${member.Name}(${parameter.Name})`);
      }
    }
  }
  const documentationOnlyEnums = [...documentedEnums].filter(name => !dumpEnumNames.has(name)).sort();
  const allMembers = dump.Classes.flatMap(cls => cls.Members ?? []);
  const memberMetadata = {
    scriptable: allMembers.filter(member => member.IsScriptable === true).length,
    notScriptable: allMembers.filter(member => member.IsScriptable === false || (member.Tags ?? []).includes("NotScriptable")).length,
    scriptabilityUnspecified: allMembers.filter(member => member.IsScriptable == null && !(member.Tags ?? []).includes("NotScriptable")).length,
    deprecated: allMembers.filter(member => (member.Tags ?? []).includes("Deprecated")).length,
    hidden: allMembers.filter(member => (member.Tags ?? []).includes("Hidden")).length,
    notReplicated: allMembers.filter(member => (member.Tags ?? []).includes("NotReplicated")).length,
    ephemeral: allMembers.filter(member => member.ReleaseState === "Ephemeral").length,
    multiReturnMethods: allMembers.filter(member => (member.ApiDump2ReturnTypes?.length ?? 0) > 1).length,
    apiDump2ReturnTypeRecords: allMembers.reduce((sum, member) => sum + (member.ApiDump2ReturnTypes?.length ?? 0), 0)
  };
  const documentedServices = services.filter(cls => documented.has(cls.Name));
  const undocumentedServices = services.filter(cls => !documented.has(cls.Name));
  const limitIndex = args.indexOf("--limit");
  const limit = limitIndex >= 0 ? Math.max(1, Number(args[limitIndex + 1]) || 50) : 50;
  const memberCount = list => list.reduce((sum, cls) => sum + (cls.Members?.length ?? 0), 0);
  const output = {
    scope: "Full Studio API dump compared with the official Creator Hub class reference index",
    classes: {
      total: dump.Classes.length,
      documented: dump.Classes.length - undocumented.length,
      undocumented: undocumented.length,
      documentationCoveragePercent: Number(((dump.Classes.length - undocumented.length) / dump.Classes.length * 100).toFixed(2))
    },
    services: {
      total: services.length,
      documented: documentedServices.length,
      undocumented: undocumentedServices.length
    },
    enums: {
      total: dump.Enums.length,
      documented: dump.Enums.length - undocumentedEnums.length,
      undocumented: undocumentedEnums.length,
      documentationOnly: documentationOnlyEnums.length
    },
    membersOnUndocumentedClasses: memberCount(undocumented),
    memberMetadata,
    undocumentedClassMetadata: {
      public: undocumented.filter(cls => cls.IsPublic === true).length,
      userFacing: undocumented.filter(cls => cls.IsUserFacing === true).length,
      scriptCreatable: undocumented.filter(cls => cls.IsScriptCreatable === true).length,
      deprecated: undocumented.filter(cls => (cls.Tags ?? []).includes("Deprecated")).length,
      notCreatable: undocumented.filter(cls => (cls.Tags ?? []).includes("NotCreatable")).length
    },
    undocumentedClassNames: args.includes("--missing") ? undocumented.map(cls => cls.Name).slice(0, limit) : undefined,
    undocumentedClassDetails: args.includes("--missing-details") ? undocumented.map(cls => ({
      name: cls.Name,
      superclass: cls.Superclass ?? null,
      tags: cls.Tags ?? [],
      isPublic: cls.IsPublic ?? null,
      isUserFacing: cls.IsUserFacing ?? null,
      isScriptCreatable: cls.IsScriptCreatable ?? null,
      isService: (cls.Tags ?? []).includes("Service"),
      memberCount: cls.Members?.length ?? 0,
      memberTypes: (cls.Members ?? []).reduce((counts, member) => {
        counts[member.MemberType] = (counts[member.MemberType] ?? 0) + 1;
        return counts;
      }, {})
    })).slice(0, limit) : undefined,
    undocumentedServiceNames: args.includes("--services") ? undocumentedServices.map(cls => cls.Name).slice(0, limit) : undefined,
    undocumentedEnumNames: args.includes("--missing-enums") ? undocumentedEnums.map(en => en.Name).slice(0, limit) : undefined,
    undocumentedEnumDetails: args.includes("--missing-enum-details") ? undocumentedEnums.map(en => ({
      name: en.Name,
      items: (en.Items ?? []).map(item => ({ name: item.Name, value: item.Value, tags: item.Tags ?? [] })),
      referenceCount: enumReferences.get(en.Name)?.length ?? 0,
      referencedBy: (enumReferences.get(en.Name) ?? []).slice(0, 10)
    })).slice(0, limit) : undefined,
    documentationOnlyEnumNames: args.includes("--docs-only-enums") ? documentationOnlyEnums.slice(0, limit) : undefined,
    returnedLimit: limit
  };
  console.log(JSON.stringify(output, null, 2));
} else if (command === "differences") {
  const filter = args.find(a => !a.startsWith("--"));
  const [className, memberName] = (filter ?? "").split(".");
  const limitIndex = args.indexOf("--limit");
  const limit = limitIndex >= 0 ? Math.max(1, Number(args[limitIndex + 1]) || 50) : 50;
  const report = JSON.parse(fs.readFileSync(path.join(dataDir, "roblox-engine-type-differences.json"), "utf8"));
  const matches = list => list.filter(item =>
    (!className || item.class === className) && (!memberName || item.member === memberName)
  );
  const primary = matches(report.primaryTypeDifferences);
  const parameters = matches(report.parameterTypeDifferences);
  console.log(JSON.stringify({
    filter: filter ?? null,
    totals: { primaryTypeDifferences: primary.length, parameterTypeDifferences: parameters.length },
    primaryTypeDifferences: primary.slice(0, limit),
    parameterTypeDifferences: parameters.slice(0, limit)
  }, null, 2));
} else if (command === "search") {
  const term = args.find(a => !a.startsWith("--"));
  if (!term) { usage(); process.exit(2); }
  const limitIndex = args.indexOf("--limit");
  const limit = limitIndex >= 0 ? Math.max(1, Number(args[limitIndex + 1]) || 50) : 50;
  const q = term.toLowerCase();
  const matches = [];
  for (const c of dump.Classes) {
    if (c.Name.toLowerCase().includes(q)) matches.push({ kind: "class", name: c.Name, superclass: c.Superclass ?? null, isPublic: c.IsPublic ?? null, isUserFacing: c.IsUserFacing ?? null });
    for (const m of c.Members ?? []) if (m.Name.toLowerCase().includes(q)) matches.push({
      kind: m.MemberType.toLowerCase(), class: c.Name, name: m.Name,
      security: m.Security, tags: m.Tags ?? [], capabilities: m.Capabilities ?? [],
      isScriptable: m.IsScriptable ?? null, releaseState: m.ReleaseState ?? null,
      replacedWith: m.ReplacedWith ?? null
    });
  }
  for (const e of dump.Enums) if (e.Name.toLowerCase().includes(q)) matches.push({ kind: "enum", name: e.Name, items: e.Items?.length ?? 0 });
  for (const [key] of loadReferences()) {
    const [category, name] = key.split("/");
    if (name.toLowerCase().includes(q)) matches.push({ kind: category, name });
  }
  console.log(JSON.stringify({ query: term, totalMatches: matches.length, results: matches.slice(0, limit) }, null, 2));
} else {
  usage();
  process.exit(2);
}
