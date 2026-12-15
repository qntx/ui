import type { ComponentType } from "react";

export const SPECIMEN_GROUPS = [
  "foundations",
  "actions",
  "navigation",
  "identity",
  "content",
  "feedback",
  "forms",
  "settings",
  "overlays",
  "media",
  "surfaces",
] as const;
export type SpecimenGroup = (typeof SPECIMEN_GROUPS)[number];

export type SpecimenPlatform = "web" | "ios" | "android";

/**
 * One component's gallery specimen: every visual state it can render in isolation, with fixed data
 * and no network. `states` keys are PascalCase — they double as the deep-link's `<state>` segment.
 */
export type Specimens = {
  readonly group: SpecimenGroup;
  /**
   * The exact export name of the rendered component — a component export of the package's
   * `src/index.ts`, or of the sibling `<base>` module for a product's own specimens.
   */
  readonly component: string;
  readonly platforms: ReadonlyArray<SpecimenPlatform>;
  /** Per-state platform narrowing; a state absent here uses the specimen's `platforms`. */
  readonly statePlatforms?: Readonly<Record<string, ReadonlyArray<SpecimenPlatform>>>;
  /** The visual matrix also shoots this specimen at 1280px. */
  readonly responsive?: true;
  readonly states: Readonly<Record<string, ComponentType>>;
};

export function defineSpecimens<const T extends Specimens>(specimens: T): T {
  return specimens;
}

/** The states that render on `platform`, after a specimen's per-state narrowing. */
export function statesForPlatform(
  specimen: Specimens,
  platform: SpecimenPlatform,
): Array<[string, ComponentType]> {
  return Object.entries(specimen.states).filter(([name]) =>
    (specimen.statePlatforms?.[name] ?? specimen.platforms).includes(platform),
  );
}
