/**
 * Published-file inventory: `bun pm pack --dry-run` for each package may contain only package.json,
 * the license, third-party notices, README.md when present, and dist/**. No source, tests,
 * specimens, or maps outside dist may leak into the tarball.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const PACKAGES = ["packages/ui-tokens", "packages/ui-emoji", "packages/ui"] as const;

function allowed(path: string): boolean {
  return (
    path === "package.json" ||
    path === "LICENSE" ||
    path === "THIRD_PARTY_NOTICES.md" ||
    path === "README.md" ||
    path.startsWith("dist/")
  );
}

export function packList(root: string, packageDir: string): { files: string[]; error?: string } {
  const result = spawnSync("bun", ["pm", "pack", "--dry-run"], {
    cwd: join(root, packageDir),
    encoding: "utf8",
  });
  if (result.status !== 0) {
    return { files: [], error: result.stderr || result.stdout };
  }
  const files = result.stdout
    .split("\n")
    .map((line) => /^packed\s+\S+\s+(.+)$/.exec(line)?.[1])
    .filter((path): path is string => path !== undefined)
    .toSorted();
  return { files };
}

const FRAMEWORK_IMPORT = /@import\s+["'](tailwindcss|uniwind)["']/;

function cssFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        return cssFiles(path);
      }
      return entry.isFile() && entry.name.endsWith(".css") ? [path] : [];
    })
    .toSorted();
}

export function frameworkCssImportErrors(
  root: string,
  packages: ReadonlyArray<string> = PACKAGES,
): string[] {
  const errors: string[] = [];
  for (const packageDir of packages) {
    const packageRoot = join(root, packageDir);
    for (const file of cssFiles(join(packageRoot, "dist"))) {
      const match = FRAMEWORK_IMPORT.exec(readFileSync(file, "utf8"));
      if (match !== null) {
        errors.push(
          `${packageDir}: ${relative(packageRoot, file)} must not import framework stylesheet ${match[1]!}`,
        );
      }
    }
  }
  return errors;
}

export function nativeCssErrors(root: string, packageDir = "packages/ui"): string[] {
  const path = join(root, packageDir, "dist", "native.css");
  if (!existsSync(path)) {
    return [`${packageDir}: missing dist/native.css`];
  }
  if (readFileSync(path, "utf8").includes("@import")) {
    return [`${packageDir}: dist/native.css must be self-contained but contains @import`];
  }
  return [];
}

export function checkPack(root: string, packages: ReadonlyArray<string> = PACKAGES): string[] {
  const errors: string[] = [];
  for (const packageDir of packages) {
    const { files, error } = packList(root, packageDir);
    if (error !== undefined) {
      errors.push(`${packageDir}: bun pm pack --dry-run failed: ${error}`);
      continue;
    }
    if (files.length === 0) {
      errors.push(`${packageDir}: dry-run produced no file list`);
      continue;
    }
    for (const file of files) {
      if (!allowed(file)) {
        errors.push(`${packageDir}: unexpected packed file ${file}`);
      }
      if (file.endsWith(".map") && !file.startsWith("dist/")) {
        errors.push(`${packageDir}: source map outside dist: ${file}`);
      }
    }
    for (const required of ["package.json", "LICENSE", "THIRD_PARTY_NOTICES.md"]) {
      if (!files.includes(required)) {
        errors.push(`${packageDir}: missing packed file ${required}`);
      }
    }
    if (existsSync(join(root, packageDir, "README.md")) && !files.includes("README.md")) {
      errors.push(`${packageDir}: README.md exists but is not packed`);
    }
    if (packageDir === "packages/ui") {
      errors.push(...nativeCssErrors(root, packageDir));
    }
  }
  errors.push(...frameworkCssImportErrors(root, packages));
  return errors;
}

if (import.meta.main) {
  const root = join(import.meta.dirname, "..");
  const cwd = process.cwd();
  const own = PACKAGES.find((packageDir) => cwd === join(root, packageDir));
  const errors = checkPack(root, own === undefined ? PACKAGES : [own]);
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("pack inventory check passed");
}
