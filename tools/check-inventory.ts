import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parseSync } from "oxc-parser";
import type { Program } from "oxc-parser";

import { exportedComponentsFromProgram } from "./check-gallery";
import {
  componentInventory,
  INVENTORY_PLATFORMS,
  shellInfrastructurePlatforms,
} from "./component-inventory";
import type { InventoryItem, InventoryPlatform } from "./component-inventory";
import { components, legacy } from "./component-registry";
import { GALLERY_EXEMPTIONS } from "./gallery-exemptions";
import { collectSpecimens } from "./gen-gallery";

const barrel = join("packages", "ui", "src", "index.ts");
const rfc0005 = join("docs", "rfc", "0005-rebuild.md");

function parseBarrel(path: string, source: string): Program {
  const { program, errors } = parseSync(path, source);
  const [error] = errors;
  if (error) {
    throw new Error(`${path}: ${error.message}`);
  }
  return program;
}

function barrelRuntimeModules(program: Program): Map<string, string[]> {
  const modules = new Map<string, string[]>();
  for (const node of program.body) {
    if (node.type !== "ExportNamedDeclaration" || node.exportKind === "type" || !node.source) {
      continue;
    }
    const moduleName = node.source.value;
    for (const specifier of node.specifiers) {
      if (specifier.exportKind === "type") {
        continue;
      }
      const name =
        specifier.exported.type === "Identifier"
          ? specifier.exported.name
          : specifier.exported.value;
      const list = modules.get(moduleName) ?? [];
      list.push(name);
      modules.set(moduleName, list);
    }
  }
  return modules;
}

// RFC 0005 R4 names the wallet and shell steps partly in prose. These phrases resolve to the
// barrel modules that implement them: "the coin logos", "the tab bar accessory", "and suppression"
// and "the scroll chrome" (both live in scroll-chrome), "the shell gestures" and "the leave guard".

const RFC0005_R4_PROSE_MODULES = [
  "./generated/asset-logos.gen",
  "./platform/tab-bar-accessory",
  "./platform/leave-guard",
  "./scroll/scroll-chrome",
  "./gestures/shell-gesture-blocker",
  "./gestures/shell-gesture-context",
  "./gestures/use-shell-gesture-blocker",
] as const;

// Select the chrome provider and its hook by name to keep the shared blur APIs in place.
const shellExports = new Set([
  "TopBarScreen",
  "TabPager",
  "TabPagerHeader",
  "ScrollToTopScope",
  "ShellGestureBlocker",
  "StreamTap",
  "GlassPillButton",
  "SheetHeader",
  "SheetTitle",
  "ChromeBlurTargetProvider",
  ...Object.keys(shellInfrastructurePlatforms),
]);

function parseRfc0005Outgoing(markdown: string, modules: Map<string, string[]>): string[] {
  const section = /### R4\.[\s\S]*?(?=\n### |\n## |$)/.exec(markdown)?.[0];
  if (section === undefined) {
    throw new Error("RFC 0005 R4 section is missing");
  }
  const named = new Set<string>();
  for (const stepPattern of [/^1\. /m, /^2\. /m]) {
    const line = section.split("\n").find((candidate) => stepPattern.test(candidate));
    if (line === undefined) {
      throw new Error("RFC 0005 R4 outgoing step is missing");
    }
    const firstSentenceEnd = line.indexOf(".", line.indexOf("**"));
    if (firstSentenceEnd === -1) {
      throw new Error("RFC 0005 R4 outgoing step is malformed");
    }
    const sentence = line.slice(0, firstSentenceEnd);
    for (const match of sentence.matchAll(/`([^`]+)`/g)) {
      const [, name] = match;
      if (name !== undefined) {
        named.add(name);
      }
    }
  }
  if (named.size === 0) {
    throw new Error("RFC 0005 R4 outgoing names are missing");
  }
  const outgoingModules = new Set<string>(RFC0005_R4_PROSE_MODULES);
  for (const name of named) {
    const moduleName = [...modules.entries()].find(([, names]) => names.includes(name))?.[0];
    if (moduleName === undefined) {
      throw new Error(`RFC 0005 R4 outgoing name ${name} is not a barrel export`);
    }
    outgoingModules.add(moduleName);
  }
  const outgoing = new Set(shellExports);
  const exported = new Set([...modules.values()].flat());
  for (const name of shellExports) {
    if (!exported.has(name)) {
      throw new Error(`#72 shell export ${name} is missing from the barrel`);
    }
  }
  for (const moduleName of outgoingModules) {
    const names = modules.get(moduleName);
    if (names === undefined) {
      throw new Error(`RFC 0005 R4 outgoing module ${moduleName} is not exported by the barrel`);
    }
    for (const name of names) {
      outgoing.add(name);
    }
  }
  return [...outgoing].toSorted();
}

function componentNames(cell: string): string[] {
  const names: string[] = [];
  for (const part of cell.split(",")) {
    const name = part
      .trim()
      .replace(/\s+\([^)]*\)$/, "")
      .replaceAll("`", "");
    if (/^[A-Z][A-Za-z0-9]*$/.test(name)) {
      names.push(name);
    }
  }
  return names;
}

function parseRfc0005Catalogue(markdown: string): {
  readonly r6: string[];
  readonly deferred: string[];
} {
  const section = /### R6\.[\s\S]*?(?=\n### |\n## |$)/.exec(markdown)?.[0];
  if (section === undefined) {
    throw new Error("RFC 0005 R6 section is missing");
  }
  const r6: string[] = [];
  for (const line of section.split("\n")) {
    if (!line.startsWith("|") || line.includes("---") || line.includes("Components")) {
      continue;
    }
    const cells = line.split("|").map((cell) => cell.trim());
    const components = cells.at(2);
    if (components !== undefined) {
      r6.push(...componentNames(components));
    }
  }
  const deferredText = /catalogue is work for after `1\.0\.0`:([^.\n]+)/.exec(section)?.[1];
  const deferred =
    deferredText === undefined
      ? []
      : [...deferredText.matchAll(/\b[A-Z][A-Za-z0-9]*\b/g)].map((match) => match[0]);
  if (r6.length === 0 || deferred.length === 0) {
    throw new Error("RFC 0005 R6 catalogue or deferred list is malformed");
  }
  return { r6, deferred };
}

export type InventorySources = {
  readonly exports: ReadonlySet<string>;
  readonly runtimeExports: ReadonlySet<string>;
  readonly registry: ReadonlySet<string>;
  readonly specimens: ReadonlyArray<{ readonly component: string; readonly platforms: string[] }>;
  readonly exemptions: ReadonlySet<string>;
  readonly r6: ReadonlyArray<string>;
  readonly outgoing: ReadonlyArray<string>;
  readonly deferred: ReadonlyArray<string>;
};

export function readInventorySources(root: string): InventorySources {
  const markdown = readFileSync(join(root, rfc0005), "utf8");
  const catalogue = parseRfc0005Catalogue(markdown);
  const barrelPath = join(root, barrel);
  const barrelProgram = parseBarrel(barrelPath, readFileSync(barrelPath, "utf8"));
  const modules = barrelRuntimeModules(barrelProgram);
  return {
    exports: exportedComponentsFromProgram(barrelPath, barrelProgram),
    runtimeExports: new Set([...modules.values()].flat()),
    registry: new Set([...legacy, ...Object.keys(components)]),
    specimens: collectSpecimens(root),
    exemptions: new Set(Object.keys(GALLERY_EXEMPTIONS)),
    r6: catalogue.r6,
    outgoing: parseRfc0005Outgoing(markdown, modules),
    deferred: catalogue.deferred,
  };
}

const hasDuplicates = (values: ReadonlyArray<string>): boolean =>
  new Set(values).size !== values.length;

const samePlatforms = (
  actual: ReadonlyArray<InventoryPlatform>,
  expected: ReadonlyArray<InventoryPlatform>,
): boolean =>
  actual.length === expected.length && actual.every((platform) => expected.includes(platform));

export function validateInventory(
  sources: InventorySources,
  items: ReadonlyArray<InventoryItem>,
): string[] {
  const errors: string[] = [];
  const platforms = new Set<string>(INVENTORY_PLATFORMS);
  const r6 = new Set(sources.r6);
  const outgoing = new Set(sources.outgoing);
  const deferred = new Set(sources.deferred);
  const shellPlatforms = new Map(Object.entries(shellInfrastructurePlatforms));
  const names = new Set<string>();

  for (const item of items) {
    if (names.has(item.name)) {
      errors.push(`${item.name}: duplicate inventory entry`);
    }
    names.add(item.name);

    if (!Number.isSafeInteger(item.ownerIssue) || item.ownerIssue <= 0) {
      errors.push(`${item.name}: owner issue must be a positive integer`);
    }
    if (!Number.isSafeInteger(item.studyIssue) || item.studyIssue <= 0) {
      errors.push(`${item.name}: study issue must be a positive integer`);
    }
    if (item.platforms.length === 0 || hasDuplicates(item.platforms)) {
      errors.push(`${item.name}: platforms must be non-empty without duplicates`);
    }
    for (const platform of item.platforms) {
      if (!platforms.has(platform)) {
        errors.push(`${item.name}: unknown platform ${platform}`);
      }
    }
    const expectedPlatforms = shellPlatforms.get(item.name);
    if (expectedPlatforms !== undefined && !samePlatforms(item.platforms, expectedPlatforms)) {
      errors.push(
        `${item.name}: platforms ${item.platforms.join(",")} do not match shell behavior platforms ${expectedPlatforms.join(",")}`,
      );
    }

    const inExport = sources.exports.has(item.name);
    const inR6 = r6.has(item.name);
    const inOutgoing = outgoing.has(item.name);
    const inDeferred = deferred.has(item.name);
    if (!inExport && !inR6 && !inOutgoing && !inDeferred) {
      errors.push(
        `${item.name}: orphan inventory entry (${item.disposition} disposition without an authoritative export, RFC 0005 R6, RFC 0005 R4 outgoing or deferred source)`,
      );
    }
    if (item.disposition === "outgoing" && !inOutgoing) {
      errors.push(`${item.name}: outgoing disposition without an RFC 0005 R4 outgoing source`);
    }
    if (shellExports.has(item.name) && (item.ownerIssue !== 72 || item.studyIssue !== 70)) {
      errors.push(`${item.name}: #72 owns outgoing shell exports studied in #70`);
    }
    if (inOutgoing && item.disposition !== "outgoing") {
      errors.push(`${item.name}: RFC 0005 R4 outgoing source has non-outgoing disposition`);
    }
    if (item.disposition === "deferred" && !inDeferred) {
      errors.push(`${item.name}: deferred disposition without a deferred source`);
    }
    if (inDeferred && item.disposition !== "deferred") {
      errors.push(`${item.name}: deferred source has non-deferred disposition`);
    }
    if (item.disposition === "planned" && (!inR6 || inExport)) {
      errors.push(`${item.name}: planned disposition requires an unexported RFC 0005 R6 source`);
    }
    if (inR6 && !inExport && item.disposition !== "planned") {
      errors.push(`${item.name}: unexported RFC 0005 R6 source is not marked planned`);
    }
    if (inR6 && inExport && item.disposition !== "rebuild" && item.disposition !== "foundation") {
      errors.push(`${item.name}: exported RFC 0005 R6 source must rebuild or remain foundation`);
    }
    if (
      sources.runtimeExports.has(item.name) &&
      !sources.exports.has(item.name) &&
      item.classification !== "infrastructure"
    ) {
      errors.push(`${item.name}: non-component export must be classified as infrastructure`);
    }
    if (
      inExport &&
      !inR6 &&
      !inOutgoing &&
      item.disposition !== "replace" &&
      item.disposition !== "foundation"
    ) {
      errors.push(`${item.name}: unmatched export must be replaced or remain foundation`);
    }
    if (item.replacement !== undefined) {
      if (item.disposition !== "replace") {
        errors.push(`${item.name}: replacement is only valid for a replace disposition`);
      }
      if (item.replacement === item.name || item.replacement.trim() === "") {
        errors.push(`${item.name}: replacement must name a different item`);
      } else if (!items.some((candidate) => candidate.name === item.replacement)) {
        errors.push(`${item.name}: replacement ${item.replacement} has no inventory entry`);
      }
    }
  }

  const authoritative = new Set([
    ...sources.exports,
    ...sources.r6,
    ...sources.outgoing,
    ...sources.deferred,
  ]);
  for (const name of authoritative) {
    if (!names.has(name)) {
      errors.push(`${name}: omitted from component inventory`);
    }
  }
  for (const name of sources.exports) {
    if (!sources.registry.has(name)) {
      errors.push(`${name}: export missing from component registry`);
    }
  }
  for (const name of sources.registry) {
    if (!sources.exports.has(name)) {
      errors.push(`${name}: component registry entry is not exported`);
    }
  }
  for (const specimen of sources.specimens) {
    const item = items.find((entry) => entry.name === specimen.component);
    if (item === undefined) {
      errors.push(`${specimen.component}: specimen has no inventory entry`);
    } else if (
      JSON.stringify(item.platforms.toSorted()) !== JSON.stringify(specimen.platforms.toSorted())
    ) {
      errors.push(
        `${item.name}: platforms do not match specimen platforms ${specimen.platforms.join(",")}`,
      );
    }
  }
  for (const name of sources.exemptions) {
    if (!names.has(name)) {
      errors.push(`${name}: gallery exemption has no inventory entry`);
    }
  }
  return errors;
}

export function checkInventory(root: string): string[] {
  return validateInventory(readInventorySources(root), componentInventory);
}

if (import.meta.main) {
  try {
    const errors = checkInventory(join(import.meta.dirname, ".."));
    for (const error of errors) {
      console.error(error);
    }
    if (errors.length > 0) {
      process.exit(1);
    }
    const controls = componentInventory.filter((item) => item.classification === "control").length;
    const infrastructure = componentInventory.length - controls;
    console.log(
      `Inventory passed for ${componentInventory.length} items (${controls} controls, ${infrastructure} infrastructure)`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
