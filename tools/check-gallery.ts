/**
 * Gallery coverage gate for packages/ui: every PascalCase component export of src/index.ts has a
 * specimen or a reasoned exemption, exemptions stay fresh, specimens sit beside the module whose
 * value they name, and orphan visual baselines under tests/visual/**screenshots** fail. Missing
 * baselines do not fail; the directory may not exist yet.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";

import { parseSync } from "oxc-parser";
import type { Program } from "oxc-parser";

import { GALLERY_EXEMPTIONS } from "./gallery-exemptions";
import { collectSpecimens, collectVisualShots } from "./gen-gallery";
import type { SpecimenRecord } from "./gen-gallery";

const COMPONENT_NAME = /^[A-Z][A-Za-z0-9]*$/;

export function parseBarrel(path: string, source = readFileSync(path, "utf8")): Program {
  const { program, errors } = parseSync(path, source);
  const [error] = errors;
  if (error) {
    throw new Error(`${path}: ${error.message}`);
  }
  return program;
}

export function exportedComponents(
  path: string,
  source: string | Program = parseBarrel(path),
): Set<string> {
  const program = typeof source === "string" ? parseBarrel(path, source) : source;
  const names = new Set<string>();
  function add(name: string) {
    if (names.has(name)) {
      throw new Error(`${path}: duplicate runtime export ${name}`);
    }
    names.add(name);
  }
  for (const node of program.body) {
    if (node.type === "ExportAllDeclaration" && node.exportKind !== "type") {
      if (!node.exported) {
        throw new Error(`${path}: opaque star export`);
      }
      add(node.exported.type === "Identifier" ? node.exported.name : node.exported.value);
    }
    if (node.type === "ExportDefaultDeclaration") {
      throw new Error(`${path}: expected named component exports`);
    }
    if (node.type !== "ExportNamedDeclaration" || node.exportKind === "type") {
      continue;
    }
    for (const { exportKind, exported } of node.specifiers) {
      if (exportKind !== "type") {
        add(exported.type === "Identifier" ? exported.name : exported.value);
      }
    }
    const decl = node.declaration;
    if (decl?.type === "VariableDeclaration") {
      for (const { id } of decl.declarations) {
        if (id.type !== "Identifier") {
          throw new Error(`${path}: export components by name`);
        }
        add(id.name);
      }
    } else if (
      (decl?.type === "FunctionDeclaration" || decl?.type === "ClassDeclaration") &&
      decl.id
    ) {
      add(decl.id.name);
    }
  }
  return new Set(
    [...names].filter((name) => COMPONENT_NAME.test(name) && !name.endsWith("Context")),
  );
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
  const expected = new Set(collectVisualShots(specimens).map((shot) => shot.filename));
  // The neutral-default acceptance test captures the gallery home at both widths and appearances
  // outside the specimen matrix.
  for (const width of [375, 1440]) {
    for (const theme of ["light", "dark"]) {
      expected.add(`gallery-neutral-default-${width}-${theme}.png`);
    }
  }
  for (const path of walkPngs(base)) {
    const png = basename(path);
    if (!expected.has(png)) {
      errors.push(`${path}: no visual case produces ${png}`);
    }
  }
}

const SUBPATH_BARRELS = [
  "packages/ui/src/emoji/index.ts",
  "packages/ui/src/emoji/picker.ts",
] as const;

export function subpathExportedComponents(root: string): Set<string> {
  const names = new Set<string>();
  for (const rel of SUBPATH_BARRELS) {
    const path = join(root, rel);
    if (!existsSync(path)) {
      continue;
    }
    for (const name of exportedComponents(path)) {
      names.add(name);
    }
  }
  return names;
}

export function checkCoverage(
  components: ReadonlySet<string>,
  specimens: ReadonlyArray<SpecimenRecord>,
  exemptions: Readonly<Record<string, string>>,
  subpathComponents: ReadonlySet<string> = new Set(),
): string[] {
  const errors: string[] = [];
  const covered = new Set<string>();
  for (const specimen of specimens) {
    if (!components.has(specimen.component) && !subpathComponents.has(specimen.component)) {
      errors.push(`${specimen.file}: ${specimen.component} is not a component export of @qntx/ui`);
    }
    covered.add(specimen.component);
  }
  for (const component of components) {
    if (!covered.has(component) && exemptions[component] === undefined) {
      errors.push(
        `${component}: exported from @qntx/ui with no specimen and no exemption — add a *.specimen.tsx or a reason in tools/gallery-exemptions.ts`,
      );
    }
  }
  for (const [name, reason] of Object.entries(exemptions)) {
    if (reason.trim() === "") {
      errors.push(`tools/gallery-exemptions.ts: exemption for ${name} has no reason`);
    }
    if (!components.has(name)) {
      errors.push(`tools/gallery-exemptions.ts: stale exemption ${name}`);
    } else if (covered.has(name)) {
      errors.push(`tools/gallery-exemptions.ts: ${name} has a specimen — drop the exemption`);
    }
  }
  return errors;
}

export function checkGallery(root: string): string[] {
  const components = exportedComponents(join(root, "packages", "ui", "src", "index.ts"));
  const subpathComponents = subpathExportedComponents(root);
  const specimens = collectSpecimens(root);
  const errors = checkCoverage(components, specimens, GALLERY_EXEMPTIONS, subpathComponents);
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
