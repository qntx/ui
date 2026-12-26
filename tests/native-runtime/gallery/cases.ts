import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import {
  collectSpecimens,
  sortSpecimenRecords,
  statesOnPlatform,
} from "../../../tools/gen-gallery.ts";
import type { SpecimenRecord } from "../../../tools/gen-gallery.ts";

export type NativeGalleryPlatform = "ios" | "android";

export const NATIVE_GALLERY_PLATFORMS = ["ios", "android"] as const;

export type NativeGalleryCase = {
  readonly platform: NativeGalleryPlatform;
  readonly group: string;
  readonly component: string;
  readonly state: string;
  readonly link: string;
  readonly goldenBase: string;
};

export type NativeCaseSelection = {
  readonly cases: NativeGalleryCase[];
  readonly all: boolean;
};

const GOLDENS = "tests/native-runtime/gallery/goldens";
const UI_SRC = "packages/ui/src";

const posix = (path: string): string => path.replaceAll("\\", "/");

const caseKey = (entry: {
  readonly group: string;
  readonly component: string;
  readonly state: string;
}): string => `${entry.group}/${entry.component}/${entry.state}`;

const goldenBase = (entry: {
  readonly platform: NativeGalleryPlatform;
  readonly group: string;
  readonly component: string;
  readonly state: string;
}): string =>
  `${GOLDENS}/${entry.platform}/${entry.group}/${entry.component}/${entry.state}`;

function specimenCases(root: string): {
  readonly specimens: SpecimenRecord[];
  readonly byPlatform: Record<NativeGalleryPlatform, NativeGalleryCase[]>;
} {
  const specimens = sortSpecimenRecords(collectSpecimens(root));
  if (specimens.length === 0) {
    throw new Error("native gallery specimen registry is empty");
  }
  const byPlatform = { ios: [], android: [] } as Record<
    NativeGalleryPlatform,
    NativeGalleryCase[]
  >;
  for (const platform of NATIVE_GALLERY_PLATFORMS) {
    for (const specimen of specimens) {
      for (const state of statesOnPlatform(specimen, platform)) {
        const base = { platform, group: specimen.group, component: specimen.component, state };
        byPlatform[platform].push({
          ...base,
          link: `qntxgallery://specimen/${specimen.group}/${specimen.component}/${state}?theme=light`,
          goldenBase: goldenBase(base),
        });
      }
    }
    if (byPlatform[platform].length === 0) {
      throw new Error(`native gallery specimen registry has no ${platform} cases`);
    }
  }
  return { specimens, byPlatform };
}

/** Every current deep-link case on one platform, ordered like the generated specimen registry. */
export function collectNativeCases(
  root: string,
  platform: NativeGalleryPlatform,
): NativeGalleryCase[] {
  return specimenCases(root).byPlatform[platform];
}

function* walkFiles(directory: string): Generator<string> {
  if (!existsSync(directory)) {
    return;
  }
  for (const entry of readdirSync(directory).toSorted()) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      yield* walkFiles(path);
    } else {
      yield path;
    }
  }
}

type GoldenFile = {
  readonly path: string;
  readonly platform: NativeGalleryPlatform;
  readonly group: string;
  readonly component: string;
  readonly state: string;
  readonly extension: "png" | "json";
};

function parseGoldenPath(path: string): GoldenFile | undefined {
  const parts = posix(path).split("/");
  if (parts.length !== 8) {
    return undefined;
  }
  const [tests, nativeRuntime, gallery, goldens, platform, group, component, file] = parts;
  if (
    tests !== "tests" ||
    nativeRuntime !== "native-runtime" ||
    gallery !== "gallery" ||
    goldens !== "goldens" ||
    (platform !== "ios" && platform !== "android") ||
    group === undefined ||
    component === undefined ||
    file === undefined
  ) {
    return undefined;
  }
  const extension = file.endsWith(".png") ? "png" : file.endsWith(".json") ? "json" : undefined;
  if (extension === undefined) {
    return undefined;
  }
  const state = file.slice(0, -(extension.length + 1));
  if (state === "") {
    return undefined;
  }
  return { path, platform, group, component, state, extension };
}

/**
 * Structural golden errors that are independent of the current diff: every present capture has its
 * semantics pair, every file belongs to a current case and the layout carries no extra files.
 */
export function validateGoldenInventory(root: string): string[] {
  const inventory = specimenCases(root);
  const pairErrors: string[] = [];
  const orphanErrors: string[] = [];
  const shapeErrors: string[] = [];
  for (const platform of NATIVE_GALLERY_PLATFORMS) {
    const current = new Set(inventory.byPlatform[platform].map(caseKey));
    const files: GoldenFile[] = [];
    const platformDirectory = join(root, GOLDENS, platform);
    for (const file of walkFiles(platformDirectory)) {
      const relative = posix(file.slice(root.length + 1));
      const parsed = parseGoldenPath(relative);
      if (parsed === undefined) {
        shapeErrors.push(`${relative} is not <platform>/<group>/<component>/<state>.{png,json}`);
      } else {
        files.push(parsed);
      }
    }
    const byBase = new Map<string, Set<"png" | "json">>();
    for (const file of files) {
      const key = caseKey(file);
      const extensions = byBase.get(key) ?? new Set<"png" | "json">();
      extensions.add(file.extension);
      byBase.set(key, extensions);
    }
    for (const file of files) {
      const key = caseKey(file);
      const extensions = byBase.get(key) ?? new Set<"png" | "json">();
      const missing = file.extension === "png" ? "json" : "png";
      if (!extensions.has(missing)) {
        pairErrors.push(`${file.path} has no ${missing} pair`);
      }
      if (!current.has(key)) {
        orphanErrors.push(`${file.path} is not a current ${platform} case`);
      }
    }
  }
  return [...pairErrors, ...orphanErrors, ...shapeErrors];
}

const implementationStem = (path: string): string | undefined => {
  for (const suffix of [
    ".specimen.tsx",
    ".ios.tsx",
    ".android.tsx",
    ".native.tsx",
    ".web.tsx",
    ".ios.ts",
    ".android.ts",
    ".native.ts",
    ".web.ts",
    ".styles.ts",
    ".types.ts",
    ".tsx",
    ".ts",
  ]) {
    if (path.endsWith(suffix)) {
      return path.slice(0, -suffix.length);
    }
  }
  return undefined;
};

const platformRelevant = (path: string, platform: NativeGalleryPlatform): boolean => {
  if (path.includes(".web.")) {
    return false;
  }
  if (path.includes(".ios.") && platform !== "ios") {
    return false;
  }
  if (path.includes(".android.") && platform !== "android") {
    return false;
  }
  return true;
};

const nonRuntimePath = (path: string): boolean =>
  /\.(md|mdx)$/.test(path) ||
  path.includes(".test.") ||
  path.includes(".spec.") ||
  path.includes("/api/") ||
  path.endsWith("/README.md");

const sharedNativeInput = (path: string): boolean =>
  path === "bun.lock" ||
  path === "package.json" ||
  path.startsWith("apps/gallery-native/") ||
  (path.startsWith("tests/native-runtime/gallery/") && !path.startsWith(`${GOLDENS}/`)) ||
  path.startsWith("packages/ui-tokens/") ||
  path === "packages/ui/package.json" ||
  path === "packages/ui/vite.config.ts" ||
  path === "packages/ui/tsconfig.ios.json" ||
  path === "packages/ui/tsconfig.android.json";

/** Selects current cases affected by repo-relative changed paths for one native platform. */
export function selectNativeCases(
  root: string,
  platform: NativeGalleryPlatform,
  changedPaths: ReadonlyArray<string>,
): NativeCaseSelection {
  const inventory = specimenCases(root);
  const all = inventory.byPlatform[platform];
  const owners = new Map<string, SpecimenRecord>();
  const byFile = new Map<string, SpecimenRecord>();
  for (const specimen of inventory.specimens) {
    const file = posix(specimen.file);
    byFile.set(file, specimen);
    if (file.endsWith(".specimen.tsx")) {
      owners.set(file.slice(0, -".specimen.tsx".length), specimen);
    }
  }

  let selectAll = false;
  const selectedOwners = new Set<string>();
  const selectedStates = new Set<string>();
  for (const raw of changedPaths) {
    const path = posix(raw).replace(/^\.\//, "");
    if (!platformRelevant(path, platform) || nonRuntimePath(path)) {
      continue;
    }
    if (path.startsWith(`${GOLDENS}/`)) {
      const golden = parseGoldenPath(path);
      if (golden?.platform === platform) {
        const key = caseKey(golden);
        if (all.some((entry) => caseKey(entry) === key)) {
          selectedStates.add(key);
        }
      }
      continue;
    }
    if (sharedNativeInput(path)) {
      selectAll = true;
      continue;
    }
    if (path.startsWith(`${UI_SRC}/`)) {
      const specimen = byFile.get(path);
      if (specimen !== undefined) {
        selectedOwners.add(`${specimen.group}/${specimen.component}`);
        continue;
      }
      const stem = implementationStem(path);
      const owner = stem === undefined ? undefined : owners.get(stem);
      if (owner !== undefined) {
        selectedOwners.add(`${owner.group}/${owner.component}`);
      } else {
        selectAll = true;
      }
    }
  }

  const cases = selectAll
    ? all
    : all.filter((entry) => {
        const key = caseKey(entry);
        return selectedStates.has(key) || selectedOwners.has(`${entry.group}/${entry.component}`);
      });
  return { cases, all: selectAll };
}
