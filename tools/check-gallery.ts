/**
 * Gallery coverage gate for packages/ui: every PascalCase component export of src/index.ts has a
 * specimen or a reasoned exemption, exemptions stay fresh, specimens sit beside the module whose
 * value they name, and orphan visual baselines under tests/visual/**screenshots** fail. Missing
 * baselines do not fail; the directory may not exist yet.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";

import { parseSync } from "oxc-parser";

import { SPECIMEN_GROUPS } from "../packages/ui/src/gallery/define-specimens";
import { GALLERY_EXEMPTIONS } from "./gallery-exemptions";
import { collectSpecimens, statesOnPlatform } from "./gen-gallery";
import type { SpecimenRecord } from "./gen-gallery";

const COMPONENT_NAME = /^[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]*)*$/;
const BASELINE_NAME =
  /^gallery-([a-z]+)-([A-Z][A-Za-z0-9]*)-([A-Z][A-Za-z0-9]*)-(375|1280)-(?:(meowl|qntx)-)?(light|dark)\.png$/;

type AstNode = {
  type: string;
  name?: unknown;
  value?: unknown;
  [key: string]: unknown;
};

function valueExports(path: string, componentOnly: boolean): Set<string> {
  const { program } = parseSync(path, readFileSync(path, "utf8"));
  const names = new Set<string>();
  for (const node of ((program as unknown as AstNode)["body"] as AstNode[] | undefined) ?? []) {
    if (node.type === "ExportAllDeclaration" && node["exportKind"] !== "type") {
      names.add("*");
      continue;
    }
    if (node.type !== "ExportNamedDeclaration" || node["exportKind"] === "type") {
      continue;
    }
    for (const specifier of (node["specifiers"] as AstNode[] | undefined) ?? []) {
      if (specifier["exportKind"] === "type") {
        continue;
      }
      const exported = specifier["exported"] as AstNode | undefined;
      const name =
        exported?.type === "Identifier"
          ? exported.name
          : exported?.type === "Literal"
            ? exported.value
            : undefined;
      if (
        typeof name === "string" &&
        (!componentOnly || (COMPONENT_NAME.test(name) && !name.endsWith("Context")))
      ) {
        names.add(name);
      }
    }
    const declaration = node["declaration"] as AstNode | null | undefined;
    const declarations =
      declaration?.type === "VariableDeclaration"
        ? ((declaration["declarations"] as AstNode[] | undefined) ?? [])
        : declaration === null || declaration === undefined
          ? []
          : [declaration];
    for (const declarator of declarations) {
      const id = (declarator["id"] as AstNode | undefined) ?? declarator;
      const name = id?.name;
      if (
        typeof name === "string" &&
        (!componentOnly || (COMPONENT_NAME.test(name) && !name.endsWith("Context")))
      ) {
        names.add(name);
      }
    }
  }
  return names;
}

export function exportedComponents(indexPath: string): Set<string> {
  return valueExports(indexPath, true);
}

function* walkPngs(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      yield* walkPngs(path);
    } else if (entry.endsWith(".png")) {
      yield path;
    }
  }
}

function checkOrphanBaselines(root: string, specimens: SpecimenRecord[], errors: string[]): void {
  const base = join(root, "tests", "visual", "__screenshots__");
  if (!existsSync(base)) {
    return;
  }
  const groups = new Set<string>(SPECIMEN_GROUPS);
  for (const path of walkPngs(base)) {
    const png = basename(path);
    const match = BASELINE_NAME.exec(png);
    if (match === null) {
      errors.push(`${path}: not a gallery baseline name`);
      continue;
    }
    const [, group = "", component = "", state = "", width = ""] = match;
    const specimen = specimens.find(
      (entry) => entry.group === group && entry.component === component && groups.has(entry.group),
    );
    if (specimen === undefined) {
      errors.push(`${path}: no specimen ${component} in group ${group}`);
    } else if (!specimen.states.includes(state)) {
      errors.push(`${path}: ${component} has no ${state} state`);
    } else if (!statesOnPlatform(specimen, "web").includes(state)) {
      errors.push(`${path}: ${component} does not render ${state} on web`);
    } else if (width === "1280" && !specimen.responsive) {
      errors.push(`${path}: ${component} is not responsive`);
    }
  }
}

export function checkGallery(root: string): string[] {
  const components = exportedComponents(join(root, "packages", "ui", "src", "index.ts"));
  const specimens = collectSpecimens(root);
  const errors: string[] = [];
  const covered = new Map<string, string>();
  for (const specimen of specimens) {
    if (!components.has(specimen.component)) {
      errors.push(`${specimen.file}: ${specimen.component} is not a component export of @qntx/ui`);
    }
    covered.set(specimen.component, specimen.file);
  }
  for (const component of components) {
    if (!covered.has(component) && GALLERY_EXEMPTIONS[component] === undefined) {
      errors.push(
        `${component}: exported from @qntx/ui with no specimen and no exemption — add a *.specimen.tsx or a reason in tools/gallery-exemptions.ts`,
      );
    }
  }
  for (const [name, reason] of Object.entries(GALLERY_EXEMPTIONS)) {
    if (reason.trim() === "") {
      errors.push(`tools/gallery-exemptions.ts: exemption for ${name} has no reason`);
    }
    if (!components.has(name)) {
      errors.push(`tools/gallery-exemptions.ts: stale exemption ${name}`);
    } else if (covered.has(name)) {
      errors.push(`tools/gallery-exemptions.ts: ${name} has a specimen — drop the exemption`);
    }
  }
  checkOrphanBaselines(root, specimens, errors);
  return errors;
}

if (import.meta.main) {
  const errors = checkGallery(join(import.meta.dirname, ".."));
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("gallery coverage check passed");
}
