import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import {
  collectNativeCases,
  selectNativeCases,
  validateGoldenInventory,
} from "./cases.ts";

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
  extensions: readonly ["png", "json"] | ["png"] | ["json"],
): void {
  const directory = join(root, "tests/native-runtime/gallery/goldens", platform, group, component);
  mkdirSync(directory, { recursive: true });
  for (const extension of extensions) {
    writeFileSync(join(directory, `${state}.${extension}`), extension === "png" ? "png" : "{}");
  }
}

const keys = (cases: ReadonlyArray<{ group: string; component: string; state: string }>): string[] =>
  cases.map((entry) => `${entry.group}/${entry.component}/${entry.state}`);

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
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.ios.tsx"]).cases),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(
        selectNativeCases(root, "android", ["packages/ui/src/primitives/alpha.ios.tsx"]).cases,
      ),
    ).toStrictEqual([]);
    expect(
      keys(
        selectNativeCases(root, "android", ["packages/ui/src/primitives/alpha.android.tsx"]).cases,
      ),
    ).toStrictEqual(["actions/Alpha/Default"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.native.tsx"]).cases),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.styles.ts"]).cases),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.types.ts"]).cases),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.specimen.tsx"]).cases),
    ).toStrictEqual(["actions/Alpha/Default", "actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/primitives/alpha.web.tsx"]).cases),
    ).toStrictEqual([]);
    expect(
      keys(selectNativeCases(root, "ios", ["packages/ui/src/provider/ui-provider.tsx"]).cases),
    ).toStrictEqual(keys(collectNativeCases(root, "ios")));
    expect(
      keys(
        selectNativeCases(root, "ios", [
          "tests/native-runtime/gallery/goldens/ios/actions/Alpha/IosOnly.png",
        ]).cases,
      ),
    ).toStrictEqual(["actions/Alpha/IosOnly"]);
    expect(
      keys(selectNativeCases(root, "ios", ["docs/rfc/0005-rebuild.md"]).cases),
    ).toStrictEqual([]);

    writeGolden(root, "ios", "actions", "Alpha", "Default", ["png", "json"]);
    writeGolden(root, "ios", "actions", "Alpha", "IosOnly", ["png"]);
    writeGolden(root, "ios", "actions", "Beta", "First", ["json"]);
    writeGolden(root, "ios", "actions", "Missing", "Default", ["png", "json"]);
    expect(validateGoldenInventory(root)).toStrictEqual([
      "tests/native-runtime/gallery/goldens/ios/actions/Alpha/IosOnly.png has no json pair",
      "tests/native-runtime/gallery/goldens/ios/actions/Beta/First.json has no png pair",
      "tests/native-runtime/gallery/goldens/ios/actions/Missing/Default.json is not a current ios case",
      "tests/native-runtime/gallery/goldens/ios/actions/Missing/Default.png is not a current ios case",
    ]);
  });
});
