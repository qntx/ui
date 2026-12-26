import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import {
  collectSpecimens,
  sortSpecimenRecords,
  statesOnPlatform,
} from "../../../tools/gen-gallery.ts";

const platforms = ["ios", "android"] as const;
export type NativeGalleryPlatform = (typeof platforms)[number];
export type NativeGalleryCase = {
  readonly group: string;
  readonly component: string;
  readonly state: string;
  readonly link: string;
  readonly base: string;
  readonly stem: string;
};

export const GOLDENS = "tests/native-runtime/gallery/goldens";

function registry(root: string, platform: NativeGalleryPlatform) {
  const records = sortSpecimenRecords(collectSpecimens(root));
  const owners = new Set<string>();
  const cases = records.flatMap((specimen) => {
    const { group, component, file } = specimen;
    const stem = file.slice(0, -".specimen.tsx".length);
    owners.add(stem);
    return statesOnPlatform(specimen, platform).map((state) => {
      const identity = `${group}/${component}/${state}`;
      return {
        group,
        component,
        state,
        link: `qntxgallery://specimen/${identity}?theme=light`,
        base: `${platform}/${identity}`,
        stem,
      };
    });
  });
  if (cases.length === 0) {
    throw new Error(`empty ${platform} specimen registry`);
  }
  return { cases, owners };
}

export function collectNativeCases(
  root: string,
  platform: NativeGalleryPlatform,
): NativeGalleryCase[] {
  return registry(root, platform).cases;
}

export function validateGoldenInventory(root: string): string[] {
  const expected = new Set(
    platforms.flatMap((platform) =>
      collectNativeCases(root, platform).flatMap(({ base }) => [`${base}.png`, `${base}.json`]),
    ),
  );
  const directory = join(root, GOLDENS);
  const errors: string[] = [];
  if (existsSync(directory)) {
    for (const file of readdirSync(directory, { recursive: true, withFileTypes: true })) {
      if (file.isDirectory()) {
        continue;
      }
      const path = join(file.parentPath, file.name).slice(directory.length + 1);
      if (!expected.delete(path)) {
        errors.push(`${GOLDENS}/${path} is orphaned`);
      }
    }
  }
  return [...[...expected].map((path) => `${GOLDENS}/${path} is missing`), ...errors].toSorted();
}

const shared = new Set([
  "bun.lock",
  "package.json",
  "tools/gen-gallery.ts",
  "tools/gate.ts",
  "tests/visual/threshold.ts",
  ".github/workflows/ci.yml",
]);
const sharedPrefixes = [
  "apps/gallery-native/",
  "tests/native-runtime/",
  "packages/ui-tokens/",
  "packages/ui-emoji/",
  "packages/ui/",
];

export function selectNativeCases(
  root: string,
  platform: NativeGalleryPlatform,
  changedPaths: ReadonlyArray<string>,
): NativeGalleryCase[] {
  const { cases: all, owners } = registry(root, platform);
  const selected = new Set<string>();
  const goldens = new Set<string>();
  for (const path of changedPaths) {
    if (path.startsWith(`${GOLDENS}/`)) {
      goldens.add(path.slice(GOLDENS.length + 1).replace(/\.(png|json)$/, ""));
      continue;
    }
    if (
      path === "packages/ui/css/web.css" ||
      /\.(mdx?|web\.[^.]+|test\.[^.]+|spec\.[^.]+)$/.test(path) ||
      path.includes(platform === "ios" ? ".android." : ".ios.")
    ) {
      continue;
    }
    if (shared.has(path)) {
      return all;
    }
    if (!sharedPrefixes.some((prefix) => path.startsWith(prefix))) {
      continue;
    }
    const stem = path.replace(/(?:\.(?:specimen|native|ios|android|styles|types))?\.tsx?$/, "");
    if (!owners.has(stem)) {
      return all;
    }
    selected.add(stem);
  }
  return all.filter((entry) => selected.has(entry.stem) || goldens.has(entry.base));
}

export function selectedCases(root: string, platform: NativeGalleryPlatform): NativeGalleryCase[] {
  if (process.env["GITHUB_EVENT_NAME"] !== "pull_request") {
    return collectNativeCases(root, platform);
  }
  const base = process.env["GALLERY_BASE"];
  const head = process.env["GALLERY_HEAD"];
  if (!base || !head || !/^[\da-f]{40}$/.test(base) || !/^[\da-f]{40}$/.test(head)) {
    throw new Error("missing or invalid pull request base or head");
  }
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      timeout: 30000,
      maxBuffer: 16 * 1024 * 1024,
    });
  if (git("rev-parse", "HEAD").trim() !== head) {
    throw new Error("checkout differs from event head");
  }
  const paths = git("diff", "--name-only", "--no-renames", "-z", `${base}...${head}`, "--").split(
    "\0",
  );
  return selectNativeCases(root, platform, paths);
}

export function galleryPlatform(): NativeGalleryPlatform | undefined {
  const value = process.env["GALLERY_PLATFORM"];
  if (value !== undefined && value !== "ios" && value !== "android") {
    throw new Error("GALLERY_PLATFORM must be ios or android");
  }
  return value;
}

if (import.meta.main) {
  const platform = galleryPlatform();
  if (!platform) {
    throw new Error("missing GALLERY_PLATFORM");
  }
  console.log(`count=${selectedCases(process.cwd(), platform).length}`);
}
