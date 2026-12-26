import { readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

import config from "../../../apps/gallery-native/app.json";
import { PIXEL_THRESHOLD } from "../../visual/threshold.ts";
import type { NativeGalleryPlatform } from "./cases.ts";

type Node = {
  label?: string;
  text?: string;
  value?: string;
  enabled?: boolean;
  checked?: boolean;
  selected?: boolean;
  children: Node[];
};
type Box = { left: number; top: number; right: number; bottom: number };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function bounds(value: unknown): Box {
  const match = typeof value === "string" && /^\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]$/.exec(value);
  if (!match) {
    throw new Error("invalid Maestro hierarchy bounds");
  }
  const box = {
    left: Number(match[1]),
    top: Number(match[2]),
    right: Number(match[3]),
    bottom: Number(match[4]),
  };
  if (box.right <= box.left || box.bottom <= box.top) {
    throw new Error("empty Maestro hierarchy bounds");
  }
  return box;
}

// Maestro 2.14 TreeNode stores string attributes and optional top-level state booleans.
export function projectHierarchy(
  raw: unknown,
  marker: string,
  platform: NativeGalleryPlatform,
): { nodes: Node[]; masks: Box[] } | undefined {
  let ready: Box | undefined;
  let loadingButton: Box | undefined;
  const masks: Box[] = [];
  function visit(input: unknown, depth: number): Node[] {
    if (
      depth > 256 ||
      !record(input) ||
      !record(input["attributes"]) ||
      !Array.isArray(input["children"])
    ) {
      throw new Error("invalid Maestro hierarchy node");
    }
    const attrs = input["attributes"];
    const id = attrs["resource-id"];
    const label = attrs["accessibilityText"];
    // iOS exposes the live status bar in a separate window without resource IDs.
    if (platform === "ios" && depth === 1 && label !== config.expo.name) {
      return [];
    }
    if (
      typeof id === "string" &&
      /^(com\.android\.systemui:|com\.google\.android\.inputmethod\.|StatusBar)/.test(id)
    ) {
      return [];
    }
    if (id === "specimen-ready") {
      if (label === marker) {
        ready = bounds(attrs["bounds"]);
      }
      return [];
    }
    if (
      (marker.includes(" feedback/Spinner/") && label === "Loading") ||
      id === "media-video-autoplay"
    ) {
      masks.push(bounds(attrs["bounds"]));
    }
    if (id === "button-loading") {
      loadingButton = bounds(attrs["bounds"]);
    }
    const node: Node = {
      children: input["children"].flatMap((child: unknown) => visit(child, depth + 1)),
    };
    for (const key of ["label", "text", "value"] as const) {
      const value = key === "label" ? label : attrs[key];
      if (value !== undefined && value !== "") {
        if (typeof value !== "string") {
          throw new TypeError(`invalid hierarchy ${key}`);
        }
        node[key] = value;
      }
    }
    for (const key of ["enabled", "checked", "selected"] as const) {
      const flag = input[key];
      if (flag !== undefined) {
        if (typeof flag !== "boolean") {
          throw new TypeError(`invalid hierarchy ${key}`);
        }
        node[key] = flag;
      }
    }
    if ((typeof id === "string" && id.startsWith("specimen-")) || Object.keys(node).length === 1) {
      return node.children;
    }
    return [node];
  }
  const nodes = visit(raw, 0);
  if (!ready) {
    return undefined;
  }
  if (loadingButton) {
    // The button groups its accessibility children. Its centered sm arc and the
    // readiness marker both occupy 16 dp, measured here in Maestro coordinates.
    const width = ready.right - ready.left;
    const left = Math.floor((loadingButton.left + loadingButton.right - width) / 2);
    const top = Math.floor((loadingButton.top + loadingButton.bottom - width) / 2);
    masks.push({ left, top, right: left + width, bottom: top + width });
  }
  return { nodes, masks };
}

export function compareCapture(base: string, diff: string, actual: PNG, nodes: Node[]): string[] {
  const errors: string[] = [];
  const expected: unknown = JSON.parse(readFileSync(`${base}.json`, "utf8"));
  if (!isDeepStrictEqual(expected, nodes)) {
    errors.push("accessibility tree differs");
  }
  const golden = PNG.sync.read(readFileSync(`${base}.png`));
  const { width, height } = actual;
  if (width !== golden.width || height !== golden.height) {
    errors.push("image dimensions differ");
  } else {
    const output = new PNG({ width, height });
    const changed = pixelmatch(golden.data, actual.data, output.data, width, height, {
      threshold: PIXEL_THRESHOLD,
      includeAA: true,
    });
    if (changed > 0) {
      writeFileSync(`${diff}.png`, PNG.sync.write(output));
      errors.push(`${changed} changed pixels`);
    }
  }
  return errors;
}
