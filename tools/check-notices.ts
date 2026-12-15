/**
 * Notice inventory: dependencies bundled by `vp pack` must have exact-version sections in
 * THIRD_PARTY_NOTICES.md, and every vendored asset directory must be named by exactly one section.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parseSync } from "oxc-parser";

type AstNode = {
  type?: string;
  [key: string]: unknown;
};

type NoticeSection = {
  readonly heading: string;
  readonly body: string;
};

const SKIP_DIRS = new Set(["node_modules", "dist", ".git", ".cache"]);

const isAstNode = (value: unknown): value is AstNode =>
  typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";

function walk(node: unknown, visit: (node: AstNode) => void): void {
  if (Array.isArray(node)) {
    for (const child of node) {
      walk(child, visit);
    }
    return;
  }
  if (!isAstNode(node)) {
    return;
  }
  visit(node);
  for (const value of Object.values(node)) {
    walk(value, visit);
  }
}

const propertyName = (key: AstNode | undefined): string | undefined => {
  if (key?.type === "Identifier" && typeof key["name"] === "string") {
    return key["name"];
  }
  if (key?.type === "Literal" && typeof key["value"] === "string") {
    return key["value"];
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
  walk(program, (node) => {
    if (node.type !== "Property") {
      return;
    }
    const key = propertyName(node["key"] as AstNode | undefined);
    if (key !== "alwaysBundle" && key !== "onlyBundle") {
      return;
    }
    const value = node["value"] as AstNode | undefined;
    const elements = value?.type === "ArrayExpression" ? value["elements"] : undefined;
    if (!Array.isArray(elements)) {
      errors.push(
        `${path}: deps.${key} must be a direct array of string literals so notices can be checked`,
      );
      return;
    }
    for (const element of elements) {
      if (
        isAstNode(element) &&
        element.type === "Literal" &&
        typeof element["value"] === "string"
      ) {
        bundled.add(element["value"]);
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

function checkIconLicenseRows(root: string): string[] {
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
  const rows = new Map<string, number>();
  for (const line of readFileSync(licenses, "utf8").split("\n")) {
    const match = /^\|\s*`([^`]+\.svg)`\s*\|/.exec(line);
    const file = match?.[1];
    if (file !== undefined) {
      rows.set(file, (rows.get(file) ?? 0) + 1);
    }
  }
  const errors: string[] = [];
  for (const file of svgs) {
    const count = rows.get(file) ?? 0;
    if (count !== 1) {
      errors.push(
        `packages/ui/icons/LICENSES.md: ${file} must have exactly one table row (found ${count})`,
      );
    }
  }
  for (const file of rows.keys()) {
    if (!svgs.includes(file)) {
      errors.push(`packages/ui/icons/LICENSES.md: row names missing file ${file}`);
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

export function checkNotices(root: string, parseJsonc: (source: string) => unknown): string[] {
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
  errors.push(...checkIconLicenseRows(root), ...checkFixtureMediaRows(root));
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
  const errors = checkNotices(join(import.meta.dirname, ".."), Bun.JSONC.parse);
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("third-party notices passed");
}
