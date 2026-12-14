/**
 * Published-file inventory: `bun pm pack --dry-run` for each package may contain only package.json,
 * the licences, README.md when present, and dist/**. No source, tests, specimens, or maps outside
 * dist may leak into the tarball.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PACKAGES = ["packages/ui-tokens", "packages/ui"] as const;

function allowed(path: string): boolean {
  return (
    path === "package.json" ||
    path === "LICENSE-MIT" ||
    path === "LICENSE-APACHE" ||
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
    for (const required of ["package.json", "LICENSE-MIT", "LICENSE-APACHE"]) {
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
