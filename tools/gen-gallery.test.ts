import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { collectSpecimens, collectVisualShots } from "./gen-gallery.ts";
import type { SpecimenRecord } from "./gen-gallery.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function fixtureRoot(source: string): string {
  const root = mkdtempSync(join(tmpdir(), "gen-gallery-"));
  roots.push(root);
  const directory = join(root, "packages/ui/src/components");
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, "button.specimen.tsx"), source);
  return root;
}

function specimenSource(extra = ""): string {
  return `import { defineSpecimens } from "../../gallery/define-specimens";
export const specimens = defineSpecimens({
  group: "actions",
  component: "Button",
  platforms: ["web", "ios"],
  ${extra}
  states: { Default: () => null },
});
`;
}

describe("collectSpecimens drivers", () => {
  it("collects literal drivers keyed by state", () => {
    const root = fixtureRoot(
      specimenSource(`drivers: {
        Default: [
          { action: "hover", target: "button-primary" },
          { action: "click", target: "open-menu", popup: "[data-testid=menu-popup]", thenClick: "menu-item-sort" },
        ],
      },`),
    );

    expect(collectSpecimens(root)[0]?.drivers).toStrictEqual({
      Default: [
        { action: "hover", target: "button-primary" },
        {
          action: "click",
          target: "open-menu",
          popup: "[data-testid=menu-popup]",
          thenClick: "menu-item-sort",
        },
      ],
    });
  });

  it.each([
    ["a non-object drivers field", "drivers: [],", "drivers must be an object literal"],
    [
      "an unknown state",
      `drivers: { Missing: [{ action: "hover", target: "button" }] },`,
      "drivers names unknown state Missing",
    ],
    [
      "a web-absent state",
      `statePlatforms: { Default: ["ios"] },\n  drivers: { Default: [{ action: "hover", target: "button" }] },`,
      "drivers names Default, which does not render on web",
    ],
    [
      "an unknown action",
      `drivers: { Default: [{ action: "drag", target: "button" }] },`,
      "unknown driver action",
    ],
    [
      "a missing target",
      `drivers: { Default: [{ action: "hover" }] },`,
      "driver target must be a non-empty string literal",
    ],
    [
      "a non-string popup",
      `drivers: { Default: [{ action: "click", target: "button", popup: 1 }] },`,
      "driver popup must be a non-empty string literal",
    ],
    [
      "an unknown driver field",
      `drivers: { Default: [{ action: "hover", target: "button", wait: 1 }] },`,
      "unknown driver field wait",
    ],
    [
      "thenClick on a non-click action",
      `drivers: { Default: [{ action: "hover", target: "button", popup: "[role=menu]", thenClick: "item" }] },`,
      "driver thenClick requires the click action",
    ],
    [
      "thenClick without a popup",
      `drivers: { Default: [{ action: "click", target: "button", thenClick: "item" }] },`,
      "driver thenClick requires popup",
    ],
    [
      "open combined with another shot",
      `drivers: { Default: [{ action: "open", target: "content" }, { action: "hover", target: "button" }] },`,
      "drivers.Default must not combine open with another shot",
    ],
  ])("rejects %s", (_name, extra, message) => {
    const root = fixtureRoot(specimenSource(extra));

    expect(() => collectSpecimens(root)).toThrow(message);
  });
});

describe("collectVisualShots", () => {
  function record(overrides: Partial<SpecimenRecord>): SpecimenRecord {
    return {
      file: "packages/ui/src/components/button.specimen.tsx",
      package: "ui",
      group: "actions",
      component: "Button",
      platforms: ["web"],
      statePlatforms: {},
      responsive: false,
      states: ["Default"],
      drivers: {},
      ...overrides,
    };
  }

  it("expands static, driver and extra dimension cases without a full product", () => {
    const shots = collectVisualShots([
      record({
        states: ["Default", "Open"],
        drivers: {
          Default: [
            { action: "hover", target: "button" },
            { action: "click", target: "button", popup: "[role=menu]" },
          ],
          Open: [{ action: "open", target: "content", popup: "[role=dialog]" }],
        },
      }),
    ]);

    expect(shots.map((shot) => shot.filename)).toStrictEqual([
      "gallery-actions-Button-Default-375-light.png",
      "gallery-actions-Button-Default-375-light-meowl-ltr-default-hover-0.png",
      "gallery-actions-Button-Default-375-light-meowl-ltr-default-click-1.png",
      "gallery-actions-Button-Default-375-dark.png",
      "gallery-actions-Button-Default-375-dark-meowl-ltr-default-hover-0.png",
      "gallery-actions-Button-Default-375-dark-meowl-ltr-default-click-1.png",
      "gallery-actions-Button-Open-375-light.png",
      "gallery-actions-Button-Open-375-dark.png",
      "gallery-actions-Button-Default-375-light-meowl-rtl-default-static-0.png",
      "gallery-actions-Button-Default-375-light-meowl-ltr-largest-static-0.png",
      "gallery-actions-Button-Default-375-light-qntx-ltr-default-static-0.png",
      "gallery-actions-Button-Default-375-dark-qntx-ltr-default-static-0.png",
    ]);
    expect(shots.filter((shot) => shot.overlay)).toHaveLength(4);
  });

  it("keeps the unsuffixed open shot and suffixes only its extra dimensions", () => {
    const shots = collectVisualShots([
      record({
        drivers: {
          Default: [{ action: "open", target: "content", popup: "[role=dialog]" }],
        },
      }),
    ]);

    expect(shots.map((shot) => [shot.action, shot.filename])).toStrictEqual([
      ["open", "gallery-actions-Button-Default-375-light.png"],
      ["open", "gallery-actions-Button-Default-375-dark.png"],
      ["open", "gallery-actions-Button-Default-375-light-meowl-rtl-default-open-0.png"],
      ["open", "gallery-actions-Button-Default-375-light-meowl-ltr-largest-open-0.png"],
      ["open", "gallery-actions-Button-Default-375-light-qntx-ltr-default-open-0.png"],
      ["open", "gallery-actions-Button-Default-375-dark-qntx-ltr-default-open-0.png"],
    ]);
  });

  it("uses 1280 only for responsive specimens", () => {
    expect(
      collectVisualShots([record({ responsive: true })]).map((shot) => shot.filename),
    ).toStrictEqual([
      "gallery-actions-Button-Default-375-light.png",
      "gallery-actions-Button-Default-1280-light.png",
      "gallery-actions-Button-Default-375-dark.png",
      "gallery-actions-Button-Default-1280-dark.png",
      "gallery-actions-Button-Default-375-light-meowl-rtl-default-static-0.png",
      "gallery-actions-Button-Default-375-light-meowl-ltr-largest-static-0.png",
      "gallery-actions-Button-Default-375-light-qntx-ltr-default-static-0.png",
      "gallery-actions-Button-Default-375-dark-qntx-ltr-default-static-0.png",
    ]);
  });
});
