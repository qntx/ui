/**
 * Notice inventory: dependencies bundled by `vp pack` must have exact-version sections in
 * THIRD_PARTY_NOTICES.md, and every vendored asset directory must be named by exactly one section.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseSync } from "oxc-parser";

import { isAstNode, walkAst } from "./ast.ts";
import type { AstNode } from "./ast.ts";

type NoticeSection = {
  readonly heading: string;
  readonly body: string;
};

const SKIP_DIRS = new Set(["node_modules", "dist", ".git", ".cache"]);

const propertyName = (key: AstNode | undefined): string | undefined => {
  if (key?.type === "Identifier" && typeof key.name === "string") {
    return key.name;
  }
  if (key?.type === "Literal" && typeof key.value === "string") {
    return key.value;
  }
  return undefined;
};

function bundledInConfig(path: string): { bundled: string[]; errors: string[] } {
  const { program, errors: parseErrors } = parseSync(path, readFileSync(path, "utf8"));
  if (parseErrors.length > 0) {
    throw new Error(`${path}: ${parseErrors[0]?.message ?? "could not parse config"}`);
  }
  const bundled = new Set<string>();
  const errors: string[] = [];
  walkAst(program, (node) => {
    if (node.type !== "Property") {
      return;
    }
    const key = propertyName(node["key"] as AstNode | undefined);
    if (key !== "alwaysBundle" && key !== "onlyBundle") {
      return;
    }
    const value = node.value as AstNode | undefined;
    const elements = value?.type === "ArrayExpression" ? value["elements"] : undefined;
    if (!Array.isArray(elements)) {
      errors.push(
        `${path}: deps.${key} must be a direct array of string literals so notices can be checked`,
      );
      return;
    }
    for (const element of elements) {
      if (isAstNode(element) && element.type === "Literal" && typeof element.value === "string") {
        bundled.add(element.value);
      } else {
        errors.push(
          `${path}: deps.${key} must be a direct array of string literals so notices can be checked`,
        );
      }
    }
  });
  return { bundled: [...bundled].toSorted(), errors };
}

function lockVersions(root: string, parseJsonc: (source: string) => unknown): Map<string, string> {
  const lockPath = join(root, "bun.lock");
  const parsed = parseJsonc(readFileSync(lockPath, "utf8")) as {
    packages?: Record<string, unknown>;
  };
  const versions = new Map<string, string>();
  for (const [name, entry] of Object.entries(parsed.packages ?? {})) {
    const values: unknown[] = Array.isArray(entry) ? entry : [];
    const [resolved] = values;
    if (typeof resolved !== "string") {
      continue;
    }
    const at = resolved.lastIndexOf("@");
    if (at > 0) {
      versions.set(name, resolved.slice(at + 1));
    }
  }
  return versions;
}

function noticeSections(root: string): NoticeSection[] {
  const text = readFileSync(join(root, "THIRD_PARTY_NOTICES.md"), "utf8");
  const lines = text.split("\n");
  const sections: NoticeSection[] = [];
  let heading: string | undefined;
  let body: string[] = [];
  const finish = (): void => {
    if (heading !== undefined) {
      sections.push({ heading, body: body.join("\n") });
    }
  };
  for (const line of lines) {
    if (line.startsWith("## ")) {
      finish();
      heading = line.slice(3);
      body = [];
    } else if (heading !== undefined) {
      body.push(line);
    }
  }
  finish();
  return sections;
}

const relativeDirectory = (root: string, path: string): string => path.slice(root.length + 1);

function vendoredDirectories(root: string): string[] {
  const directories = new Set<string>();
  const packages = join(root, "packages");
  if (existsSync(packages)) {
    for (const entry of readdirSync(packages, { withFileTypes: true })) {
      if (!entry.isDirectory()) {
        continue;
      }
      for (const name of ["icons", "logos"]) {
        const path = join(packages, entry.name, name);
        if (existsSync(path)) {
          directories.add(relativeDirectory(root, path));
        }
      }
    }
  }
  const visit = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (!entry.isDirectory() || SKIP_DIRS.has(entry.name)) {
        continue;
      }
      const path = join(directory, entry.name);
      if (entry.name === "vendor") {
        directories.add(relativeDirectory(root, path));
      }
      visit(path);
    }
  };
  visit(root);
  return [...directories].toSorted();
}

type PackageManifest = {
  readonly license?: unknown;
  readonly private?: unknown;
  readonly files?: unknown;
};

/**
 * Publishable packages carry byte-identical legal files: npm pack cannot reach the root copies, and
 * a drifted package copy would ship different notice text from the repository's source of truth.
 */
function checkPackageLegalFiles(root: string): string[] {
  const errors: string[] = [];
  const packagesDirectory = join(root, "packages");
  if (!existsSync(packagesDirectory)) {
    return errors;
  }
  for (const entry of readdirSync(packagesDirectory, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const directory = join(packagesDirectory, entry.name);
    const manifestPath = join(directory, "package.json");
    if (!existsSync(manifestPath)) {
      continue;
    }
    const relative = relativeDirectory(root, directory);
    let manifest: PackageManifest;
    try {
      manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as PackageManifest;
    } catch (error) {
      errors.push(
        `${relative}/package.json: ${error instanceof Error ? error.message : String(error)}`,
      );
      continue;
    }
    if (manifest.private === true) {
      continue;
    }
    if (manifest.license !== "MIT") {
      errors.push(`${relative}/package.json: license must be exactly "MIT"`);
    }
    const files = Array.isArray(manifest.files) ? manifest.files : [];
    for (const name of ["LICENSE", "THIRD_PARTY_NOTICES.md"]) {
      if (!files.includes(name)) {
        errors.push(`${relative}/package.json: files must include ${name}`);
      }
      const sourcePath = join(root, name);
      if (!existsSync(sourcePath)) {
        errors.push(`${name}: missing root legal file`);
        continue;
      }
      const path = join(directory, name);
      if (!existsSync(path)) {
        errors.push(`${relative}/${name}: missing package copy`);
        continue;
      }
      if (readFileSync(path, "utf8") !== readFileSync(sourcePath, "utf8")) {
        errors.push(`${relative}/${name}: must be byte-identical to the root copy`);
      }
    }
  }
  return errors;
}

export type SolarIconSet = {
  readonly version: string;
  readonly icons: Readonly<Record<string, { readonly body: string }>>;
  readonly aliases: Readonly<Record<string, { readonly parent: string }>>;
};

const GEOMETRY_TAGS = new Set(["path", "circle", "ellipse", "rect", "line", "polyline", "polygon"]);
const GEOMETRY_ATTRIBUTES = new Set([
  "d",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x",
  "y",
  "width",
  "height",
  "x1",
  "y1",
  "x2",
  "y2",
  "points",
  "transform",
]);
const GEOMETRY_ELEMENT = /<\s*(path|circle|ellipse|rect|line|polyline|polygon)\b([^<>]*)>/giu;
const ATTRIBUTE = /([:\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu;

/** Sorted canonical geometry elements: geometry attributes sorted, whitespace collapsed. */
export function normalizedSvgGeometry(svg: string): string[] {
  const elements: string[] = [];
  for (const match of svg.matchAll(GEOMETRY_ELEMENT)) {
    const tag = (match[1] ?? "").toLowerCase();
    if (!GEOMETRY_TAGS.has(tag)) {
      continue;
    }
    const attributes: Array<[string, string]> = [];
    for (const attribute of (match[2] ?? "").matchAll(ATTRIBUTE)) {
      const name = attribute[1] ?? "";
      if (!GEOMETRY_ATTRIBUTES.has(name)) {
        continue;
      }
      const value = (attribute[2] ?? attribute[3] ?? "").replaceAll(/\s+/gu, " ").trim();
      attributes.push([name, value]);
    }
    attributes.sort(([left], [right]) => left.localeCompare(right));
    elements.push(`${tag}${attributes.map(([name, value]) => ` ${name}=${value}`).join("")}`);
  }
  return elements.toSorted();
}

const sameGeometry = (left: string, right: string): boolean => {
  const a = normalizedSvgGeometry(left);
  const b = normalizedSvgGeometry(right);
  return a.length === b.length && a.every((element, index) => element === b[index]);
};

export function loadSolarIcons(root: string): SolarIconSet {
  const directory = join(root, "node_modules", "@iconify-json", "solar");
  const data = JSON.parse(readFileSync(join(directory, "icons.json"), "utf8")) as {
    icons: Record<string, { body: string }>;
    aliases?: Record<string, { parent: string }>;
  };
  const manifest = JSON.parse(readFileSync(join(directory, "package.json"), "utf8")) as {
    version: string;
  };
  return { version: manifest.version, icons: data.icons, aliases: data.aliases ?? {} };
}

function solarParent(solar: SolarIconSet, name: string): string {
  let current = name;
  const seen = new Set<string>();
  while (solar.aliases[current] !== undefined && !seen.has(current)) {
    seen.add(current);
    current = solar.aliases[current]?.parent ?? current;
  }
  return current;
}

const solarBody = (solar: SolarIconSet, name: string): string | undefined =>
  solar.icons[solarParent(solar, name)]?.body;

type IconLicenseRow = {
  readonly file: string;
  readonly status: string;
  readonly source: string;
  readonly modification: string;
};

const unquote = (cell: string): string =>
  cell.startsWith("`") && cell.endsWith("`") ? cell.slice(1, -1) : cell;

function iconRows(text: string): IconLicenseRow[] {
  const rows: IconLicenseRow[] = [];
  for (const line of text.split("\n")) {
    const match = /^\|\s*`([^`]+\.svg)`\s*\|/.exec(line);
    if (match === null) {
      continue;
    }
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    rows.push({
      file: match[1] ?? "",
      status: cells[1] ?? "",
      source: unquote(cells[2] ?? ""),
      modification: cells[3] ?? "",
    });
  }
  return rows;
}

function parseSolarSource(source: string): { version: string; names: string[] } | undefined {
  const match = /^@iconify-json\/solar (\d+\.\d+\.\d+): (.+)$/u.exec(source);
  if (match === null) {
    return undefined;
  }
  return {
    version: match[1] ?? "",
    names: (match[2] ?? "").split(" + ").filter((name) => name !== ""),
  };
}

function checkSolarRow(
  row: IconLicenseRow,
  solar: SolarIconSet,
  errors: string[],
): { version: string; names: string[] } | undefined {
  const source = parseSolarSource(row.source);
  if (source === undefined) {
    errors.push(`packages/ui/icons/LICENSES.md: ${row.file} has malformed Solar source`);
    return undefined;
  }
  if (source.version !== solar.version) {
    errors.push(
      `packages/ui/icons/LICENSES.md: ${row.file} records Solar ${source.version}, installed is ${solar.version}`,
    );
  }
  for (const name of source.names) {
    if (solarBody(solar, name) === undefined) {
      errors.push(`packages/ui/icons/LICENSES.md: ${row.file} names missing Solar icon ${name}`);
    }
  }
  return source;
}

function checkIconLicenseRows(root: string, solar?: SolarIconSet): string[] {
  const directory = join(root, "packages", "ui", "icons");
  if (!existsSync(directory)) {
    return [];
  }
  const licenses = join(directory, "LICENSES.md");
  if (!existsSync(licenses)) {
    return ["packages/ui/icons/LICENSES.md: missing per-icon source table"];
  }
  const svgs = readdirSync(directory)
    .filter((file) => file.endsWith(".svg"))
    .toSorted();
  const rows = iconRows(readFileSync(licenses, "utf8"));
  const rowsByFile = new Map<string, IconLicenseRow[]>();
  for (const row of rows) {
    rowsByFile.set(row.file, [...(rowsByFile.get(row.file) ?? []), row]);
  }
  const errors: string[] = [];
  for (const file of svgs) {
    const count = rowsByFile.get(file)?.length ?? 0;
    if (count !== 1) {
      errors.push(
        `packages/ui/icons/LICENSES.md: ${file} must have exactly one table row (found ${count})`,
      );
    }
  }
  for (const file of rowsByFile.keys()) {
    if (!svgs.includes(file)) {
      errors.push(`packages/ui/icons/LICENSES.md: row names missing file ${file}`);
    }
  }
  for (const row of rows) {
    if (!svgs.includes(row.file)) {
      continue;
    }
    if (!["copied", "modified", "original"].includes(row.status)) {
      errors.push(`packages/ui/icons/LICENSES.md: ${row.file} has unknown status ${row.status}`);
      continue;
    }
    const fileGeometry = readFileSync(join(directory, row.file), "utf8");
    if (row.status === "original") {
      if (row.source !== "—") {
        errors.push(`packages/ui/icons/LICENSES.md: ${row.file} original source must be —`);
      }
      if (row.modification !== "") {
        errors.push(
          `packages/ui/icons/LICENSES.md: ${row.file} original row must have an empty Modification`,
        );
      }
      if (
        solar !== undefined &&
        Object.keys({ ...solar.icons, ...solar.aliases }).some((name) => {
          const body = solarBody(solar, name);
          return body !== undefined && sameGeometry(fileGeometry, `<svg>${body}</svg>`);
        })
      ) {
        errors.push(
          `packages/ui/icons/LICENSES.md: ${row.file} is marked original but exactly matches a Solar icon`,
        );
      }
      continue;
    }
    if (row.status === "modified" && row.modification.trim() === "") {
      errors.push(
        `packages/ui/icons/LICENSES.md: ${row.file} modified row must state the modification`,
      );
    }
    if (row.status === "copied" && row.modification !== "") {
      errors.push(
        `packages/ui/icons/LICENSES.md: ${row.file} copied row must have an empty Modification`,
      );
    }
    if (solar === undefined || !row.source.startsWith("@iconify-json/solar ")) {
      continue;
    }
    const source = checkSolarRow(row, solar, errors);
    if (row.status !== "copied" || source === undefined) {
      continue;
    }
    if (source.names.length !== 1) {
      errors.push(
        `packages/ui/icons/LICENSES.md: ${row.file} copied row must name exactly one Solar icon`,
      );
      continue;
    }
    for (const name of source.names) {
      const body = solarBody(solar, name);
      if (body !== undefined && !sameGeometry(fileGeometry, `<svg>${body}</svg>`)) {
        errors.push(
          `packages/ui/icons/LICENSES.md: ${row.file} geometry differs from Solar icon ${name}`,
        );
      }
    }
  }
  return errors;
}

const REQUIRED_NOTICE_TEXT: Readonly<Record<string, ReadonlyArray<string>>> = {
  culori: ["MIT License"],
  "packages/ui/icons/": [
    "CC BY 4.0",
    "Solar Icons — 480 Design",
    "ISC License",
    "Cole Bemis 2013-2022",
    "Lucide Contributors 2022",
  ],
  "packages/ui/logos/": ["CC0 1.0"],
  "packages/ui-emoji/vendor/": ["Microsoft Corporation", "Miles Johnson", "MIT License"],
};

const LICENCE_NAME = /\b(?:MIT|ISC|Apache-2\.0|BSD|CC BY 4\.0|CC0 1\.0)\b/u;

const checkSectionContent = (item: string, section: NoticeSection): string[] => {
  const errors: string[] = [];
  for (const required of REQUIRED_NOTICE_TEXT[item] ?? []) {
    if (!section.body.includes(required)) {
      errors.push(
        `THIRD_PARTY_NOTICES.md: ${item} section must contain ${JSON.stringify(required)}`,
      );
    }
  }
  if (!section.body.includes("<https://")) {
    errors.push(`THIRD_PARTY_NOTICES.md: ${item} section must contain a <https://…> link`);
  }
  if (!LICENCE_NAME.test(section.body)) {
    errors.push(`THIRD_PARTY_NOTICES.md: ${item} section must name a licence`);
  }
  return errors;
};

function checkFixtureMediaRows(root: string): string[] {
  const directory = join(root, "packages", "ui", "src", "gallery", "fixtures");
  if (!existsSync(directory)) {
    return [];
  }
  const licenses = join(directory, "LICENSES.md");
  if (!existsSync(licenses)) {
    return ["packages/ui/src/gallery/fixtures/LICENSES.md: missing media licence table"];
  }
  const binaries = readdirSync(directory)
    .filter((file) => !file.endsWith(".ts") && !file.endsWith(".tsx") && !file.endsWith(".md"))
    .toSorted();
  const rows = new Map<string, number>();
  for (const line of readFileSync(licenses, "utf8").split("\n")) {
    const match = /^\|\s*`([^`]+)`\s*\|/.exec(line);
    const file = match?.[1];
    if (file !== undefined) {
      rows.set(file, (rows.get(file) ?? 0) + 1);
    }
  }
  const errors: string[] = [];
  for (const file of binaries) {
    const count = rows.get(file) ?? 0;
    if (count !== 1) {
      errors.push(
        `packages/ui/src/gallery/fixtures/LICENSES.md: ${file} must have exactly one table row (found ${count})`,
      );
    }
  }
  for (const file of rows.keys()) {
    if (!binaries.includes(file)) {
      errors.push(`packages/ui/src/gallery/fixtures/LICENSES.md: row names missing file ${file}`);
    }
  }
  return errors;
}

export function checkNotices(
  root: string,
  parseJsonc: (source: string) => unknown,
  solar?: SolarIconSet,
): string[] {
  const errors: string[] = [];
  const sections = noticeSections(root);
  const versions = lockVersions(root, parseJsonc);
  const packagesDirectory = join(root, "packages");
  if (existsSync(packagesDirectory)) {
    for (const entry of readdirSync(packagesDirectory, { withFileTypes: true })) {
      const config = join(packagesDirectory, entry.name, "vite.config.ts");
      if (!entry.isDirectory() || !existsSync(config)) {
        continue;
      }
      const configInventory = bundledInConfig(config);
      errors.push(...configInventory.errors);
      for (const name of configInventory.bundled) {
        const version = versions.get(name);
        if (version === undefined) {
          errors.push(
            `${name}: bundled in ${config.slice(root.length + 1)} but missing from bun.lock`,
          );
          continue;
        }
        const required = `${name} ${version}`;
        const section = sections.find((candidate) => candidate.heading === required);
        if (section === undefined) {
          errors.push(`THIRD_PARTY_NOTICES.md: missing required heading "## ${required}"`);
        } else {
          errors.push(...checkSectionContent(name, section));
        }
      }
    }
  }
  errors.push(
    ...checkPackageLegalFiles(root),
    ...checkIconLicenseRows(root, solar),
    ...checkFixtureMediaRows(root),
  );
  for (const directory of vendoredDirectories(root)) {
    const mention = `\`${directory}/\``;
    const count = sections.filter((section) => section.body.includes(mention)).length;
    if (count === 1) {
      const section = sections.find((candidate) => candidate.body.includes(mention));
      if (section !== undefined) {
        errors.push(...checkSectionContent(`${directory}/`, section));
      }
    } else {
      errors.push(
        `THIRD_PARTY_NOTICES.md: ${mention} must be named by exactly one section (found ${count})`,
      );
    }
  }
  return errors;
}

if (import.meta.main) {
  const root = join(import.meta.dirname, "..");
  const errors = checkNotices(root, Bun.JSONC.parse, loadSolarIcons(root));
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("third-party notices passed");
}
