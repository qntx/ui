import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { PNG } from "pngjs";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { parseGalleryLink, subscribeGallery } from "../../../apps/gallery-native/src/route.ts";
import { collectNativeCases, selectNativeCases, validateGoldenInventory } from "./cases.ts";
import { compareCapture, projectHierarchy } from "./compare.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function fixtureRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "native-gallery-cases-"));
  roots.push(root);
  writeSpecimen(
    root,
    "primitives/alpha.specimen.tsx",
    `platforms: ["web", "ios", "android"],
  statePlatforms: { IosOnly: ["ios"], WebOnly: ["web"] },
  states: {
    Default: () => null,
    IosOnly: () => null,
    WebOnly: () => null,
  },`,
  );
  writeSpecimen(
    root,
    "components/beta.specimen.tsx",
    `platforms: ["web", "ios", "android"],
  states: {
    First: () => null,
    Second: () => null,
  },`,
  );
  return root;
}

function writeSpecimen(root: string, path: string, fields: string): void {
  const file = join(root, "packages/ui/src", path);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(
    file,
    `import { defineSpecimens } from "../gallery/define-specimens";
export const specimens = defineSpecimens({
  group: "actions",
  component: "${path.includes("alpha") ? "Alpha" : "Beta"}",
  ${fields}
});
`,
  );
}

function writeGolden(
  root: string,
  platform: string,
  group: string,
  component: string,
  state: string,
): void {
  const directory = join(root, "tests/native-runtime/gallery/goldens", platform, group, component);
  mkdirSync(directory, { recursive: true });
  for (const extension of ["png", "json"]) {
    writeFileSync(join(directory, `${state}.${extension}`), extension === "png" ? "png" : "{}");
  }
}

const keys = (
  cases: ReadonlyArray<{ group: string; component: string; state: string }>,
): string[] => cases.map((entry) => `${entry.group}/${entry.component}/${entry.state}`);

describe("native gallery cases", () => {
  it("selects changed native states and rejects incomplete pairs", () => {
    const root = fixtureRoot();

    expect(keys(collectNativeCases(root, "ios"))).toStrictEqual([
      "actions/Alpha/Default",
      "actions/Alpha/IosOnly",
      "actions/Beta/First",
      "actions/Beta/Second",
    ]);
    expect(keys(collectNativeCases(root, "android"))).toStrictEqual([
      "actions/Alpha/Default",
      "actions/Beta/First",
      "actions/Beta/Second",
    ]);

    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.ios.tsx"])),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "android", ["packages/ui/src/primitives/alpha.ios.tsx"])),
    ).toStrictEqual([]);
    expect(
      keys(selectNativeCases(root, "android", ["packages/ui/src/primitives/alpha.android.tsx"])),
    ).toStrictEqual(["actions/Alpha/Default"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.native.tsx"])),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.styles.ts"])),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.types.ts"])),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.specimen.tsx"])),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.web.tsx"])),
    ).toStrictEqual([]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/provider/ui-provider.tsx"])),
    ).toStrictEqual(keys(collectNativeCases(root, "ios")));
    expect(
      keys(
        selectNativeCases(root, "ios", [
          "tests/native-runtime/gallery/goldens/ios/actions/Alpha/IosOnly.png",
        ]),
      ),
    ).toStrictEqual(["actions/Alpha/IosOnly"]);
    expect(keys(selectNativeCases(root, "ios", ["docs/rfc/0005-rebuild.md"]))).toStrictEqual([]);

    for (const path of [
      "bun.lock",
      "packages/ui-tokens/src/index.ts",
      "tests/native-runtime/redbox.ts",
      "tools/gen-gallery.ts",
      "apps/gallery-native/src/App.tsx",
    ]) {
      expect(selectNativeCases(root, "android", [path])).toHaveLength(3);
    }
    expect(validateGoldenInventory(root)).toHaveLength(14);
    for (const platform of ["ios", "android"] as const) {
      for (const entry of collectNativeCases(root, platform)) {
        writeGolden(root, platform, entry.group, entry.component, entry.state);
      }
    }
    expect(validateGoldenInventory(root)).toStrictEqual([]);
    rmSync(join(root, "tests/native-runtime/gallery/goldens/ios/actions/Alpha/IosOnly.json"));
    rmSync(join(root, "tests/native-runtime/gallery/goldens/ios/actions/Beta/First.png"));
    writeGolden(root, "ios", "actions", "Missing", "Default");
    expect(validateGoldenInventory(root)).toStrictEqual([
      "tests/native-runtime/gallery/goldens/ios/actions/Alpha/IosOnly.json is missing",
      "tests/native-runtime/gallery/goldens/ios/actions/Beta/First.png is missing",
      "tests/native-runtime/gallery/goldens/ios/actions/Missing/Default.json is orphaned",
      "tests/native-runtime/gallery/goldens/ios/actions/Missing/Default.png is orphaned",
    ]);
  });

  it("ignores web-only specimens even when other components have native states", () => {
    const root = fixtureRoot();
    writeSpecimen(
      root,
      "components/beta.specimen.tsx",
      'platforms: ["web"], states: { First: () => null },',
    );
    expect(
      selectNativeCases(root, "ios", ["packages/ui/src/components/beta.specimen.tsx"]),
    ).toStrictEqual([]);
  });

  it("rejects duplicate and empty registries", () => {
    const root = fixtureRoot();
    writeSpecimen(
      root,
      "components/beta.specimen.tsx",
      'platforms: ["ios","android"], states: { First: () => null, First: () => null },',
    );
    expect(() => collectNativeCases(root, "ios")).toThrow(/duplicate state/);
    rmSync(join(root, "packages/ui/src"), { recursive: true });
    mkdirSync(join(root, "packages/ui/src"));
    expect(() => collectNativeCases(root, "ios")).toThrow(/empty/);
  });
});

describe("native launch URLs", () => {
  it("rejects non-gallery options and malformed links", () => {
    const base = "qntxgallery://specimen/actions/Button/Variants";
    for (const suffix of [
      "?theme=blue",
      "?brand=qntx",
      "?theme=dark&theme=light",
      "/extra",
      "#fragment",
      "%ZZ",
    ]) {
      expect(parseGalleryLink(base + suffix)).toStrictEqual({ kind: "unknown" });
    }
    expect(parseGalleryLink(base)).toMatchObject({ route: { theme: "light" } });
    expect(parseGalleryLink(`${base}?theme=dark`)).toMatchObject({ route: { theme: "dark" } });
  });

  it("keeps the latest event over a late launch URL and forgets it on restart", async () => {
    const seen: unknown[] = [];
    const initial = Promise.withResolvers<string | undefined>();
    let event: (url: string) => void = () => {
      throw new Error("not subscribed");
    };
    const stop = subscribeGallery(
      vi.fn().mockReturnValue(initial.promise),
      (listener) => {
        event = listener;
        return () => {
          event = () => {
            throw new Error("removed");
          };
        };
      },
      (link) => seen.push(link),
    );
    const url = "qntxgallery://specimen/actions/Button/Variants";
    event(url);
    event(`${url}?theme=dark`);
    initial.resolve(undefined);
    await initial.promise;
    expect(seen).toMatchObject([{ route: { theme: "light" } }, { route: { theme: "dark" } }]);
    stop();
    expect(() => event(url)).toThrow("removed");
    const restart = subscribeGallery(
      vi.fn().mockResolvedValue(undefined),
      () => stop,
      (link) => seen.push(link),
    );
    await Promise.resolve();
    expect(seen.at(-1)).toStrictEqual({ kind: "unknown" });
    restart();
  });
});

it("keeps the iOS app window and ignores the clock in its unnamed sibling", () => {
  const marker = "specimen-ready overlays/Sheet/Scoped light";
  const label = (accessibilityText: string) => ({
    attributes: { accessibilityText },
    children: [],
  });
  const app = {
    attributes: { accessibilityText: "qntx gallery" },
    children: [
      label("Scoped sheet body"),
      {
        attributes: {
          "resource-id": "specimen-ready",
          accessibilityText: marker,
          bounds: "[32,721][48,737]",
        },
        children: [],
      },
      label("Footer action"),
    ],
  };
  const system = {
    attributes: { "resource-id": "" },
    children: [label("12:35 AM"), label("Cellular")],
  };
  for (const children of [
    [app, system],
    [system, app],
  ]) {
    const tree = projectHierarchy({ attributes: {}, children }, marker, "ios");
    expect(tree?.nodes).toStrictEqual([
      {
        label: "qntx gallery",
        children: [
          { label: "Scoped sheet body", children: [] },
          { label: "Footer action", children: [] },
        ],
      },
    ]);
  }
});

it("matches specimen pixels and accessibility tree", () => {
  const marker = "specimen-ready actions/Button/Variants light";
  const raw = (label: string) => ({
    attributes: {},
    children: [
      {
        attributes: { "resource-id": "com.android.systemui:id/clock", text: "09:41" },
        children: [],
      },
      {
        attributes: {
          "resource-id": "specimen-ready",
          accessibilityText: marker,
          bounds: "[5,5][7,7]",
        },
        children: [],
      },
      {
        attributes: {
          "resource-id": "id-42",
          accessibilityText: label,
          value: "one",
          text: "OK",
          bounds: "[0,0][3,3]",
        },
        enabled: true,
        checked: false,
        selected: true,
        children: [],
      },
    ],
  });
  const tree = projectHierarchy(raw("Save"), marker, "android");
  expect(tree?.nodes).toStrictEqual([
    {
      label: "Save",
      text: "OK",
      value: "one",
      enabled: true,
      checked: false,
      selected: true,
      children: [],
    },
  ]);
  expect(projectHierarchy(raw("Save"), `${marker}x`, "android")).toBeUndefined();
  expect(() => projectHierarchy({ children: [3] }, marker, "android")).toThrow(/hierarchy/);
  const image = new PNG({ width: 4, height: 4 });
  image.data.fill(255);
  const root = mkdtempSync(join(tmpdir(), "native-gallery-compare-"));
  roots.push(root);
  const base = join(root, "control");
  writeFileSync(`${base}.png`, PNG.sync.write(image));
  writeFileSync(`${base}.json`, JSON.stringify(tree?.nodes));
  const compare = (label: string) =>
    compareCapture(
      base,
      join(root, "diff"),
      image,
      projectHierarchy(raw(label), marker, "android")!.nodes,
    );
  expect(compare("Save")).toStrictEqual([]);
  expect(compare("Send")).toStrictEqual(["accessibility tree differs"]);
  image.data.fill(0, 0, 3);
  expect(compare("Save")).toStrictEqual(["1 changed pixels"]);
  writeFileSync(`${base}.png`, "not a PNG");
  expect(() => compare("Save")).toThrow(/unrecognised content/);
});
