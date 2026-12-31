import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { Program } from "oxc-parser";

import {
  checkCoverage,
  exportedComponents,
  parseBarrel,
  subpathExportedComponents,
} from "./check-gallery";
import {
  componentInventory,
  INVENTORY_PLATFORMS,
  restrictedFoundationPlatforms,
  shellInfrastructurePlatforms,
} from "./component-inventory";
import type { InventoryItem } from "./component-inventory";
import { components, legacy, providers } from "./component-registry";
import { GALLERY_EXEMPTIONS } from "./gallery-exemptions";
import { collectSpecimens } from "./gen-gallery";
import type { SpecimenRecord } from "./gen-gallery";

const barrel = join("packages", "ui", "src", "index.ts");
const rfc0005 = join("docs", "rfc", "0005-rebuild.md");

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

function uniqueNames(source: string, names: string[]): Set<string> {
  const result = new Set<string>();
  for (const name of names) {
    if (result.has(name)) {
      throw new Error(`${source}: duplicate name ${name}`);
    }
    result.add(name);
  }
  return result;
}

type Scope = "shell";

function parseRfc0005Outgoing(markdown: string, modules: Map<string, string[]>) {
  const section = /### R4\.[\s\S]*?(?=\n### |\n## |$)/.exec(markdown)?.[0];
  if (section === undefined) {
    throw new Error("RFC 0005 R4 section is missing");
  }
  const walletSentence = /^1\. ([^.]+)\./m.exec(section)?.[1];
  if (!walletSentence) {
    throw new Error("RFC 0005 R4 wallet step is missing or malformed");
  }
  const walletNames = [...walletSentence.matchAll(/`[^`]+`/g)].map(([token]) => token.slice(1, -1));
  if (walletNames.length === 0) {
    throw new Error("RFC 0005 R4 wallet names are missing");
  }
  for (const name of uniqueNames("RFC 0005 R4", walletNames)) {
    const moduleName = [...modules].find(([, exports]) => exports.includes(name))?.[0];
    if (moduleName !== undefined) {
      throw new Error(`RFC 0005 R4 removed wallet name ${name} is still exported by the barrel`);
    }
  }
  if (modules.has("./generated/asset-logos.gen")) {
    throw new Error("RFC 0005 R4 removed module ./generated/asset-logos.gen is still exported");
  }
  const outgoing = new Map<string, Scope>();
  function step(scope: Scope, sentence: string | undefined, proseModules: string[]) {
    if (!sentence) {
      throw new Error(`RFC 0005 R4 ${scope} step is missing or malformed`);
    }
    const names = [...sentence.matchAll(/`[^`]+`/g)].map(([token]) => token.slice(1, -1));
    if (names.length === 0) {
      throw new Error(`RFC 0005 R4 ${scope} names are missing`);
    }
    const selected = new Set(proseModules);
    for (const name of uniqueNames("RFC 0005 R4", names)) {
      const moduleName = [...modules].find(([, exports]) => exports.includes(name))?.[0];
      if (moduleName === undefined) {
        throw new Error(`RFC 0005 R4 outgoing name ${name} is not a barrel export`);
      }
      selected.add(moduleName);
    }
    for (const moduleName of selected) {
      const exports = modules.get(moduleName);
      if (!exports) {
        throw new Error(`RFC 0005 R4 outgoing module ${moduleName} is not exported by the barrel`);
      }
      for (const name of exports) {
        if (outgoing.has(name)) {
          throw new Error(`RFC 0005 R4: duplicate outgoing name ${name}`);
        }
        outgoing.set(name, scope);
      }
    }
  }
  step("shell", /^2\. ([^.]+)\./m.exec(section)?.[1], [
    "./platform/tab-bar-accessory",
    "./platform/leave-guard",
    "./platform/floating-tab-bar-inset",
    "./scroll/scroll-chrome",
    "./scroll/scroll-to-top",
    "./scroll/scroll-to-top-scope",
    "./gestures/shell-gesture-blocker",
    "./gestures/shell-gesture-context",
    "./gestures/use-shell-gesture-blocker",
    "./gestures/pager-gesture-context",
    "./components/tab-page",
    "./components/top-bar-geometry",
    "./components/top-bar-scroll",
    "./components/sheet-header",
    "./primitives/sheet-title",
  ]);
  // Only the named shell exports leave these mixed modules.
  for (const [moduleName, name] of [
    ["./scroll/scroll-context", "useRegisterScrollToTop"],
    ["./primitives/blur-target", "ChromeBlurTargetProvider"],
    ["./primitives/blur-target-context", "useChromeBlurTarget"],
  ] as const) {
    if (!modules.get(moduleName)?.includes(name)) {
      throw new Error(`#72 shell export ${name} is missing from the barrel`);
    }
    outgoing.set(name, "shell");
  }
  return outgoing;
}

function catalogueNames(source: string, cell: string): string[] {
  const names = cell.split(",").map((name) => name.trim());
  for (const name of names) {
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
      throw new Error(`${source}: invalid name "${name}"`);
    }
  }
  return names;
}

function parseRfc0005Catalogue(markdown: string) {
  const section = /### R6\.[\s\S]*?(?=\n### |\n## |$)/.exec(markdown)?.[0];
  if (section === undefined) {
    throw new Error("RFC 0005 R6 section is missing");
  }
  const r6: string[] = [];
  for (const line of section.split("\n")) {
    if (!line.startsWith("|") || /^\|\s*(?:Family\s*\||---)/.test(line)) {
      continue;
    }
    const cell = /^\|[^|]+\|([^|]+)\|\s*$/.exec(line)?.[1];
    if (!cell) {
      throw new Error(`RFC 0005 R6 malformed row: ${line}`);
    }
    const components = cell
      .trim()
      .replace(/, materials, motion, provider$/, "")
      .replace("DatePicker (platform control)", "DatePicker");
    r6.push(...catalogueNames("RFC 0005 R6", components));
  }
  const deferred = /catalogue is work for after `1\.0\.0`: ([^.\n]+)\.$/m.exec(section)?.[1];
  if (r6.length === 0 || !deferred) {
    throw new Error("RFC 0005 R6 catalogue or deferred list is malformed");
  }
  const list = deferred.replace("own Calendar and DateRangePicker", "Calendar, DateRangePicker");
  return {
    r6: uniqueNames("RFC 0005 R6", r6),
    deferred: uniqueNames("RFC 0005 deferred", catalogueNames("RFC 0005 deferred", list)),
  };
}

type InventorySources = {
  readonly exports: ReadonlySet<string>;
  readonly subpathExports?: ReadonlySet<string>;
  readonly registry: ReadonlySet<string>;
  readonly specimens: ReadonlyArray<SpecimenRecord>;
  readonly exemptions: Readonly<Record<string, string>>;
  readonly r6: ReadonlySet<string>;
  readonly deferred: ReadonlySet<string>;
  readonly outgoing: ReadonlyMap<string, Scope>;
};

export function readInventorySources(root: string): InventorySources {
  const markdown = readFileSync(join(root, rfc0005), "utf8");
  const catalogue = parseRfc0005Catalogue(markdown);
  const barrelPath = join(root, barrel);
  const program = parseBarrel(barrelPath);
  const modules = barrelRuntimeModules(program);
  return {
    exports: exportedComponents(barrelPath, program),
    subpathExports: subpathExportedComponents(root),
    registry: uniqueNames("component registry", [
      ...legacy,
      ...providers,
      ...Object.keys(components),
    ]),
    specimens: collectSpecimens(root),
    exemptions: GALLERY_EXEMPTIONS,
    ...catalogue,
    outgoing: parseRfc0005Outgoing(markdown, modules),
  };
}

const samePlatforms = (actual: ReadonlyArray<string>, expected: ReadonlyArray<string>): boolean =>
  JSON.stringify(actual.toSorted()) === JSON.stringify(expected.toSorted());

const nonFoundationInfrastructure = new Set([
  "List",
  "ScrollView",
  "ActionSheetSlot",
  "ConfirmDialogSlot",
  "SettingsSectionSlice",
  "ToastHost",
]);

export function validateInventory(
  sources: InventorySources,
  items: ReadonlyArray<InventoryItem>,
): string[] {
  const errors = checkCoverage(
    sources.exports,
    sources.specimens,
    sources.exemptions,
    sources.subpathExports,
  );
  const platforms = new Set<string>(INVENTORY_PLATFORMS);
  const { r6, outgoing, deferred } = sources;
  const behaviorPlatforms = new Map(
    Object.entries({
      ...shellInfrastructurePlatforms,
      ...restrictedFoundationPlatforms,
    }),
  );
  const names = new Map<string, InventoryItem>();

  for (const item of items) {
    if (names.has(item.name)) {
      errors.push(`${item.name}: duplicate inventory entry`);
    }
    names.set(item.name, item);

    if (!Number.isSafeInteger(item.ownerIssue) || item.ownerIssue <= 0) {
      errors.push(`${item.name}: owner issue must be a positive integer`);
    }
    if (!Number.isSafeInteger(item.studyIssue) || item.studyIssue <= 0) {
      errors.push(`${item.name}: study issue must be a positive integer`);
    }
    if (item.platforms.length === 0 || new Set(item.platforms).size !== item.platforms.length) {
      errors.push(`${item.name}: platforms must be non-empty without duplicates`);
    }
    for (const platform of item.platforms) {
      if (!platforms.has(platform)) {
        errors.push(`${item.name}: unknown platform ${platform}`);
      }
    }
    const expectedPlatforms =
      behaviorPlatforms.get(item.name) ??
      (Object.hasOwn(sources.exemptions, item.name) ? INVENTORY_PLATFORMS : undefined);
    if (expectedPlatforms !== undefined && !samePlatforms(item.platforms, expectedPlatforms)) {
      errors.push(
        `${item.name}: platforms ${item.platforms.join(",")} do not match public behavior platforms ${expectedPlatforms.join(",")}`,
      );
    }

    const inExport = sources.exports.has(item.name);
    const inR6 = r6.has(item.name);
    const scope = outgoing.get(item.name);
    const inOutgoing = scope !== undefined;
    const foundationOwner =
      inOutgoing || item.family !== "foundations" ? undefined : item.name === "Icon" ? 35 : 73;
    const inDeferred = deferred.has(item.name);
    if (!inExport && !inR6 && !inOutgoing && !inDeferred) {
      errors.push(
        `${item.name}: orphan inventory entry (${item.disposition} disposition without an authoritative export, RFC 0005 R6, RFC 0005 R4 outgoing or deferred source)`,
      );
    } else {
      const infrastructure = inOutgoing
        ? !inExport || Object.hasOwn(shellInfrastructurePlatforms, item.name)
        : foundationOwner === undefined
          ? nonFoundationInfrastructure.has(item.name)
          : !["Icon", "Pressable", "PressableSurface", "Text"].includes(item.name);
      const classification = infrastructure ? "infrastructure" : "control";
      if (item.classification !== classification) {
        errors.push(`${item.name}: classification must be ${classification}`);
      }
    }
    if (item.disposition === "outgoing" && !inOutgoing) {
      errors.push(`${item.name}: outgoing disposition without an RFC 0005 R4 outgoing source`);
    }
    if (scope === "shell" && (item.ownerIssue !== 72 || item.studyIssue !== 70)) {
      errors.push(`${item.name}: #72 owns outgoing shell exports studied in #70`);
    }
    if (item.name === "Button" && (item.ownerIssue !== 48 || item.studyIssue !== 66)) {
      errors.push("Button: #48 owns the pilot studied in #66");
    }
    if (
      foundationOwner !== undefined &&
      (item.ownerIssue !== foundationOwner || item.studyIssue !== 71)
    ) {
      errors.push(`${item.name}: #${foundationOwner} owns this foundation studied in #71`);
    }
    if (providers.some((name) => item.name === name) && item.disposition !== "foundation") {
      errors.push(`${item.name}: context provider must remain foundation infrastructure`);
    }
    if (item.disposition === "foundation" && foundationOwner !== 73) {
      errors.push(`${item.name}: foundation disposition requires a #73 foundation`);
    }
    if (item.ownerIssue === 31) {
      errors.push(`${item.name}: #31 wallet exports have been removed`);
    }
    if (scope !== "shell" && item.ownerIssue === 72) {
      errors.push(`${item.name}: #72 only owns outgoing shell exports`);
    }
    if (foundationOwner !== 73 && item.ownerIssue === 73) {
      errors.push(`${item.name}: #73 only owns non-outgoing foundations other than Icon`);
    }
    if ((item.family === "deferred") !== inDeferred) {
      errors.push(`${item.name}: family does not match deferred membership`);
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
    ...sources.outgoing.keys(),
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
    const item = names.get(specimen.component);
    if (item && !samePlatforms(item.platforms, specimen.platforms)) {
      errors.push(
        `${item.name}: platforms do not match specimen platforms ${specimen.platforms.join(",")}`,
      );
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
