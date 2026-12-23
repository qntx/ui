import { clsx } from "clsx";
import type { ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

import type { ClassRegistry } from "@qntx/ui-tokens/build";

import { classes } from "./generated/tokens.gen";

const SPACING_GROUPS = [
  "p",
  "px",
  "py",
  "ps",
  "pe",
  "pbs",
  "pbe",
  "pt",
  "pr",
  "pb",
  "pl",
  "m",
  "mx",
  "my",
  "ms",
  "me",
  "mbs",
  "mbe",
  "mt",
  "mr",
  "mb",
  "ml",
  "gap",
  "gap-x",
  "gap-y",
  "size",
  "w",
  "min-w",
  "max-w",
  "h",
  "min-h",
  "max-h",
  "inset",
  "inset-x",
  "inset-y",
  "inset-bs",
  "inset-be",
  "top",
  "right",
  "bottom",
  "left",
  "start",
  "end",
] as const;

// Token radii outside Tailwind's own scale (sm..xl/full/none stay core utilities).
const RADIUS_CORE = new Set(["sm", "md", "lg", "xl", "full", "none"]);

const RADIUS_GROUPS = [
  "rounded",
  "rounded-t",
  "rounded-b",
  "rounded-s",
  "rounded-e",
  "rounded-ss",
  "rounded-se",
  "rounded-es",
  "rounded-ee",
] as const;

/** A class merger: `clsx` joining plus `tailwind-merge` conflict resolution. */
export type Cn = (...inputs: ClassValue[]) => string;

/**
 * A class merger that knows the token names of `registries` (core, plus a product extension), so
 * custom sizes, radii, spacing, z-order and shadows merge with their real group — without them,
 * `text-2xs` lands in the colour group and silently drops a preceding `text-muted`.
 */
export function createCn(...registries: ReadonlyArray<ClassRegistry>): Cn {
  const names = (pick: (registry: ClassRegistry) => ReadonlyArray<string>): string[] =>
    registries.flatMap(pick);
  const spacingNames = names((r) => r.sizes);
  const radiusNames = names((r) => r.radii).filter((name) => !RADIUS_CORE.has(name));
  const twMerge = extendTailwindMerge({
    extend: {
      classGroups: {
        "font-size": [{ text: names((r) => r.typography) }],
        // Level radii are custom names, so tailwind-merge would not merge rounded-block with
        // rounded-nested or the classic sizes without this registration — on every side group too.
        ...Object.fromEntries(RADIUS_GROUPS.map((group) => [group, [{ [group]: radiusNames }]])),
        z: [{ z: names((r) => r.zIndex) }],
        shadow: [{ shadow: names((r) => r.shadows) }],
        ...Object.fromEntries(SPACING_GROUPS.map((group) => [group, [{ [group]: spacingNames }]])),
      },
    },
  });
  return (...inputs) => twMerge(clsx(...inputs));
}

/**
 * The core class merger. Module-scope code merges only core classes with it; a component merging a
 * class name it received uses `useCn()`, which also knows the product's token names.
 */
export const cn: Cn = createCn(classes);
