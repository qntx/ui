/**
 * Version discipline: dependencies are pinned exactly, each peer range's floor equals the matching
 * devDependency pin, every resolved package identity has one version across the workspace and
 * consumer fixtures, and all publishable workspace packages share one lockstep version.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const EXACT = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;
const NPM_ALIAS = /^npm:(.+)@(\d+\.\d+\.\d+(?:-[\w.]+)?)$/;
const NPM_ALIAS_TARGET = /^npm:(@[^/@]+\/[^/@]+|[^/@]+)(?:@.*)?$/;
const PACKED_TARBALL = /^file:\.\.\/packs\/.+-(\d+\.\d+\.\d+(?:-[\w.]+)?)\.tgz$/;
const NUMERIC = String.raw`(?:0|[1-9]\d*)`;
const STABLE_VERSION = new RegExp(`^${NUMERIC}\\.${NUMERIC}\\.${NUMERIC}$`);
const NEXT_VERSION = new RegExp(`^${NUMERIC}\\.${NUMERIC}\\.${NUMERIC}-next\\.${NUMERIC}$`);

type Manifest = {
  name?: string;
  version?: string;
  private?: boolean;
  workspaces?: string[];
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  overrides?: Record<string, string>;
  publishConfig?: unknown;
};

type ManifestFile = {
  readonly path: string;
  readonly manifest: Manifest;
  readonly fixture: boolean;
};

type SpecEntry = {
  readonly key: string;
  readonly identity: string;
  readonly spec: string;
  readonly normalized: string;
  readonly path: string;
  readonly kind: string;
};

const readManifest = (path: string): Manifest => JSON.parse(readFileSync(path, "utf8")) as Manifest;

function workspaceDirectories(root: string, pattern: string): string[] {
  const parts = pattern.split("/").filter((part) => part !== "");
  const out: string[] = [];
  const visit = (directory: string, index: number): void => {
    if (index === parts.length) {
      out.push(directory);
      return;
    }
    const part = parts[index];
    if (part === "*") {
      if (!existsSync(directory)) {
        return;
      }
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          visit(join(directory, entry.name), index + 1);
        }
      }
      return;
    }
    if (part !== undefined) {
      const next = join(directory, part);
      if (existsSync(next)) {
        visit(next, index + 1);
      }
    }
  };
  visit(root, 0);
  return out;
}

function manifests(root: string): ManifestFile[] {
  const rootPath = join(root, "package.json");
  if (!existsSync(rootPath)) {
    return [];
  }
  const rootManifest = readManifest(rootPath);
  const files: ManifestFile[] = [{ path: "package.json", manifest: rootManifest, fixture: false }];
  const seen = new Set<string>([rootPath]);
  for (const pattern of rootManifest.workspaces ?? []) {
    for (const directory of workspaceDirectories(root, pattern)) {
      const path = join(directory, "package.json");
      if (!seen.has(path) && existsSync(path)) {
        seen.add(path);
        files.push({
          path: path.slice(root.length + 1),
          manifest: readManifest(path),
          fixture: false,
        });
      }
    }
  }
  const consumer = join(root, "tests", "consumer");
  if (existsSync(consumer)) {
    for (const entry of readdirSync(consumer, { withFileTypes: true })) {
      const path = join(consumer, entry.name, "package.json");
      if (entry.isDirectory() && existsSync(path)) {
        files.push({
          path: path.slice(root.length + 1),
          manifest: readManifest(path),
          fixture: true,
        });
      }
    }
  }
  return files;
}

function parseSpec(
  spec: string,
  allowPackedTarball = false,
): { identity?: string; normalized?: string; valid: boolean } {
  if (spec === "workspace:*") {
    return { valid: true };
  }
  if (EXACT.test(spec)) {
    return { normalized: spec, valid: true };
  }
  const packed = PACKED_TARBALL.exec(spec);
  if (packed !== null) {
    if (!allowPackedTarball) {
      return { valid: false };
    }
    const [, version] = packed;
    if (version === undefined) {
      return { valid: false };
    }
    return { normalized: version, valid: true };
  }
  const alias = NPM_ALIAS.exec(spec);
  if (alias !== null) {
    const [, target, version] = alias;
    if (target === undefined || version === undefined) {
      return { valid: false };
    }
    return { identity: target, normalized: version, valid: true };
  }
  return { valid: false };
}

function runtimeIdentity(key: string, spec: string): string {
  const parsed = parseSpec(spec);
  if (parsed.identity !== undefined) {
    return parsed.identity;
  }
  const target = NPM_ALIAS_TARGET.exec(spec)?.[1];
  return target ?? key;
}

function peerFloor(spec: string): string | undefined {
  const match = /^(?:\^|~)?(\d+\.\d+\.\d+(?:-[\w.]+)?)/.exec(spec);
  return match?.[1];
}

export function checkVersions(
  root: string,
  parseJsonc: (text: string) => unknown = JSON.parse,
): string[] {
  const errors: string[] = [];
  const files = manifests(root);
  const publishable = files.filter(
    ({ manifest }) => manifest.private !== true && manifest.publishConfig !== undefined,
  );
  const internalVersions = new Map<string, string>();
  for (const { manifest } of publishable) {
    if (manifest.name !== undefined && manifest.version !== undefined) {
      internalVersions.set(manifest.name, manifest.version);
    }
  }
  const byIdentity = new Map<string, SpecEntry[]>();
  for (const { path, manifest, fixture } of files) {
    const isPublishable = manifest.private !== true && manifest.publishConfig !== undefined;
    for (const kind of [
      "dependencies",
      "optionalDependencies",
      "devDependencies",
      "overrides",
    ] as const) {
      for (const [key, spec] of Object.entries(manifest[kind] ?? {})) {
        if (isPublishable && spec === "workspace:*") {
          errors.push(
            `${path}: ${kind}.${key} must not use the workspace protocol in a published package`,
          );
          continue;
        }
        const parsed = parseSpec(spec, fixture);
        if (!parsed.valid) {
          errors.push(`${path}: ${kind}.${key}@${spec} is not an exact version`);
          continue;
        }
        const declaredInternalVersion = internalVersions.get(key);
        if (
          isPublishable &&
          declaredInternalVersion !== undefined &&
          spec !== declaredInternalVersion
        ) {
          errors.push(
            `${path}: ${kind}.${key} must be the lockstep version ${declaredInternalVersion}, got ${spec}`,
          );
        }
        if (
          isPublishable &&
          parsed.identity !== undefined &&
          parsed.identity !== key &&
          internalVersions.has(parsed.identity)
        ) {
          errors.push(
            `${path}: ${kind}.${key} must not alias internal package ${parsed.identity} (${spec})`,
          );
        }
        if (spec === "workspace:*" || parsed.normalized === undefined) {
          continue;
        }
        const identity = parsed.identity ?? key;
        const entry: SpecEntry = {
          key,
          identity,
          spec,
          normalized: parsed.normalized,
          path,
          kind,
        };
        byIdentity.set(identity, [...(byIdentity.get(identity) ?? []), entry]);
      }
    }
    for (const [name, range] of Object.entries(manifest.peerDependencies ?? {})) {
      if (isPublishable && range === "workspace:*") {
        errors.push(
          `${path}: peerDependencies.${name} must not use the workspace protocol in a published package`,
        );
        continue;
      }
      const internalVersion = internalVersions.get(name);
      if (isPublishable && internalVersion !== undefined && range !== internalVersion) {
        errors.push(
          `${path}: peerDependencies.${name} must be the lockstep version ${internalVersion}, got ${range}`,
        );
      }
      const floor = peerFloor(range);
      const dev = manifest.devDependencies?.[name];
      if (floor === undefined || dev !== floor) {
        errors.push(
          `${path}: peerDependencies.${name}@${range} floor ${floor ?? "unknown"} must equal devDependencies.${name}@${dev ?? "missing"}`,
        );
      }
    }
  }
  for (const [identity, entries] of byIdentity) {
    const versions = new Set(entries.map((entry) => entry.normalized));
    if (versions.size <= 1) {
      continue;
    }
    const details = entries
      .map(
        (entry) =>
          `${entry.path}: ${entry.kind}.${entry.key}@${entry.spec} (identity ${entry.identity}, version ${entry.normalized})`,
      )
      .join("; ");
    errors.push(`${identity} has more than one version: ${details}`);
  }
  for (const { path, manifest } of publishable) {
    if (manifest.name === "@qntx/ui") {
      const emojiVersion = internalVersions.get("@qntx/ui-emoji");
      if (emojiVersion !== undefined) {
        if (manifest.peerDependencies?.["@qntx/ui-emoji"] === undefined) {
          errors.push(
            `${path}: peerDependencies.@qntx/ui-emoji must be declared at lockstep version ${emojiVersion}`,
          );
        }
        if (manifest.peerDependenciesMeta?.["@qntx/ui-emoji"]?.optional !== true) {
          errors.push(`${path}: peerDependenciesMeta.@qntx/ui-emoji.optional must be true`);
        }
        for (const runtimeKind of ["dependencies", "optionalDependencies"] as const) {
          for (const [depKey, depSpec] of Object.entries(manifest[runtimeKind] ?? {})) {
            if (
              depKey === "@qntx/ui-emoji" ||
              runtimeIdentity(depKey, depSpec) === "@qntx/ui-emoji"
            ) {
              errors.push(
                `${path}: ${runtimeKind}.${depKey}: @qntx/ui-emoji must be an optional peerDependency, not a runtime dependency`,
              );
            }
          }
        }
      }
    }
    const { version } = manifest;
    if (version === undefined || (!STABLE_VERSION.test(version) && !NEXT_VERSION.test(version))) {
      errors.push(
        `${path}: publishable version ${version ?? "missing"} must be exactly X.Y.Z or X.Y.Z-next.N`,
      );
    }
  }
  const versions = new Set(publishable.map(({ manifest }) => manifest.version));
  if (versions.size > 1) {
    const details = publishable
      .map(({ path, manifest }) => `${path}=${manifest.version ?? "missing"}`)
      .join("; ");
    errors.push(`publishable workspace packages must share one version: ${details}`);
  }
  const lockPath = join(root, "bun.lock");
  if (existsSync(lockPath)) {
    const lock = parseJsonc(readFileSync(lockPath, "utf8")) as {
      workspaces?: Record<string, { version?: string }>;
    };
    for (const { path, manifest } of publishable) {
      const directory = path.slice(0, -"/package.json".length);
      const lockVersion = lock.workspaces?.[directory]?.version;
      if (lockVersion !== manifest.version) {
        errors.push(
          `bun.lock: workspaces.${directory} has version ${lockVersion ?? "missing"}, expected ${manifest.version ?? "missing"}`,
        );
      }
    }
  }
  return errors;
}

if (import.meta.main) {
  const errors = checkVersions(join(import.meta.dirname, ".."), Bun.JSONC.parse);
  for (const error of errors) {
    console.error(error);
  }
  if (errors.length > 0) {
    process.exit(1);
  }
  console.log("version check passed");
}
