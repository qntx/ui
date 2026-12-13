/**
 * Version discipline: every dependency and devDependency is pinned exactly (`workspace:*` and the
 * vite npm-alias override excepted), each peer range's floor equals the matching devDependency pin,
 * and both publishable packages share one lockstep version.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const EXACT = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;

type Manifest = {
  version?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  overrides?: Record<string, string>;
};

const read = (root: string, rel: string): Manifest =>
  JSON.parse(readFileSync(join(root, rel, "package.json"), "utf8")) as Manifest;

function exactPinned(spec: string): boolean {
  return EXACT.test(spec) || spec === "workspace:*" || spec.startsWith("npm:");
}

function peerFloor(spec: string): string | undefined {
  const match = /^(?:\^|~)?(\d+\.\d+\.\d+(?:-[\w.]+)?)/.exec(spec);
  return match?.[1];
}

export function checkVersions(root: string): string[] {
  const errors: string[] = [];
  const packages = [
    ["package.json", read(root, "")] as const,
    ["packages/ui-tokens/package.json", read(root, "packages/ui-tokens")] as const,
    ["packages/ui/package.json", read(root, "packages/ui")] as const,
  ];
  for (const [path, manifest] of packages) {
    for (const kind of ["dependencies", "devDependencies"] as const) {
      for (const [name, spec] of Object.entries(manifest[kind] ?? {})) {
        if (!exactPinned(spec)) {
          errors.push(`${path}: ${kind}.${name}@${spec} is not an exact version`);
        }
      }
    }
    for (const [name, spec] of Object.entries(manifest.overrides ?? {})) {
      if (!exactPinned(spec)) {
        errors.push(`${path}: overrides.${name}@${spec} is not an exact version`);
      }
    }
    for (const [name, range] of Object.entries(manifest.peerDependencies ?? {})) {
      const floor = peerFloor(range);
      const dev = manifest.devDependencies?.[name];
      if (floor === undefined || dev !== floor) {
        errors.push(
          `${path}: peerDependencies.${name}@${range} floor ${floor ?? "unknown"} must equal devDependencies.${name}@${dev ?? "missing"}`,
        );
      }
    }
  }
  const tokens = packages[1]?.[1];
  const ui = packages[2]?.[1];
  if (tokens?.version !== ui?.version) {
    errors.push(
      `packages/ui-tokens and packages/ui must share one version (${tokens?.version ?? "missing"} vs ${ui?.version ?? "missing"})`,
    );
  }
  return errors;
}

if (import.meta.main) {
  const errors = checkVersions(join(import.meta.dirname, ".."));
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("version check passed");
}
