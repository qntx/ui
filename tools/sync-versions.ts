import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type JsonObject = Record<string, unknown>;

const MANIFESTS = [
  "packages/ui-tokens/package.json",
  "packages/ui-emoji/package.json",
  "packages/ui/package.json",
] as const;
const SECTIONS = ["dependencies", "devDependencies", "peerDependencies"] as const;

function asRecord(value: unknown): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

export function syncInternalDeps(
  pkg: JsonObject,
  version: string,
  internalNames: ReadonlySet<string>,
): boolean {
  let changed = false;
  for (const section of SECTIONS) {
    const deps = asRecord(pkg[section]);
    for (const name of Object.keys(deps)) {
      if (internalNames.has(name) && deps[name] !== version) {
        deps[name] = version;
        changed = true;
      }
    }
  }
  return changed;
}

const tarballSpec = (name: string, version: string): string =>
  `file:../packs/${name.replace(/^@/, "").replace("/", "-")}-${version}.tgz`;

export function syncConsumerDeps(
  pkg: JsonObject,
  version: string,
  internalNames: ReadonlySet<string>,
): boolean {
  let changed = false;
  for (const section of ["dependencies", "devDependencies", "overrides"] as const) {
    const deps = asRecord(pkg[section]);
    for (const name of Object.keys(deps)) {
      if (!internalNames.has(name)) {
        continue;
      }
      const spec = tarballSpec(name, version);
      if (deps[name] !== spec) {
        deps[name] = spec;
        changed = true;
      }
    }
  }
  return changed;
}

if (import.meta.main) {
  const root = join(import.meta.dirname, "..");
  const entries = MANIFESTS.map((path) => ({
    path,
    pkg: JSON.parse(readFileSync(join(root, path), "utf8")) as JsonObject,
  }));
  const versions = new Set(entries.map(({ pkg }) => pkg["version"]));
  if (versions.size !== 1) {
    throw new Error(
      "sync-versions: package versions must be lockstep before syncing internal deps",
    );
  }
  const version = entries[0]?.pkg["version"];
  if (typeof version !== "string") {
    throw new TypeError("sync-versions: packages/ui-tokens/package.json has no string version");
  }
  const internalNames = new Set(
    entries
      .map(({ pkg }) => pkg["name"])
      .filter((name): name is string => typeof name === "string"),
  );
  for (const { path, pkg } of entries) {
    if (syncInternalDeps(pkg, version, internalNames)) {
      writeFileSync(join(root, path), `${JSON.stringify(pkg, null, 2)}\n`);
    }
  }
  const consumerRoot = join(root, "tests", "consumer");
  if (existsSync(consumerRoot)) {
    for (const entry of readdirSync(consumerRoot, { withFileTypes: true })) {
      const path = join(consumerRoot, entry.name, "package.json");
      if (!entry.isDirectory() || !existsSync(path)) {
        continue;
      }
      const pkg = JSON.parse(readFileSync(path, "utf8")) as JsonObject;
      if (syncConsumerDeps(pkg, version, internalNames)) {
        writeFileSync(path, `${JSON.stringify(pkg, null, 2)}\n`);
      }
    }
  }
  const lock = spawnSync("bun", ["install", "--lockfile-only"], { cwd: root, stdio: "inherit" });
  if (lock.status !== 0) {
    throw new Error("sync-versions: bun install --lockfile-only failed");
  }
}
