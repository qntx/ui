import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, expect, it } from "vite-plus/test";

import { checkInventory, readInventorySources, validateInventory } from "./check-inventory";
import { componentInventory } from "./component-inventory";
import type { InventoryPlatform } from "./component-inventory";

const root = join(import.meta.dirname, "..");
const temporaryRoots: string[] = [];

afterEach(() => {
  for (const path of temporaryRoots.splice(0)) {
    rmSync(path, { recursive: true, force: true });
  }
});

function inventoryFixture(files: Readonly<Record<string, string>>): string {
  const fixture = mkdtempSync(join(tmpdir(), "inventory-fixture-"));
  temporaryRoots.push(fixture);
  for (const [path, source] of Object.entries(files)) {
    const target = join(fixture, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, source);
  }
  return fixture;
}

const expectedShellPlatforms = [
  ["createScrollToTopController", ["web", "ios", "android"]],
  ["useRegisterScrollToTop", ["web", "ios", "android"]],
  ["useScrollToTop", ["web", "ios", "android"]],
  ["useTabPage", ["web", "ios", "android"]],
  ["useTopBar", ["ios", "android"]],
  ["useTopBarGeometry", ["ios", "android"]],
  ["PagerGestureContext", ["ios", "android"]],
  ["useFloatingTabBarInset", ["ios", "android"]],
  ["useChromeBlurTarget", ["android"]],
  ["ShellGestureBlocker", ["ios", "android"]],
  ["useShellGestureBlocker", ["ios", "android"]],
  ["ShellGestureContext", ["ios", "android"]],
  ["tabBarToastOffset", ["ios", "android"]],
  ["ScrollChromeContext", ["ios", "android"]],
  ["scrollChromeStep", ["ios", "android"]],
  ["TabBarAccessoryContext", ["ios", "android"]],
  ["TabBarAccessoryReporterContext", ["android"]],
  ["FLOATING_TAB_BAR", ["ios", "android"]],
  ["IOS_TAB_BAR", ["web", "ios"]],
  ["IOS_TAB_BAR_TOAST_CLEARANCE", ["ios"]],
  ["tabBarFrame", ["web", "ios", "android"]],
  ["LeaveGuardContext", ["web", "ios", "android"]],
  ["useLeaveGuard", ["web", "ios", "android"]],
  ["TabBarSuppressedContext", ["web", "ios", "android"]],
  ["TabBarSuppressionContext", ["web", "ios", "android"]],
  ["useSuppressTabBar", ["web", "ios", "android"]],
  ["useTabBarSuppressed", ["web", "ios", "android"]],
  ["ScrollToTopScope", ["web", "ios", "android"]],
  ["StreamTap", ["web", "ios", "android"]],
  ["ChromeBlurTargetProvider", ["android"]],
] as const;

function inventoryItem(name: string) {
  const item = componentInventory.find((row) => row.name === name);
  if (item === undefined) {
    throw new Error(`${name} is missing from the component inventory`);
  }
  return item;
}

function togglePlatform(
  platforms: ReadonlyArray<InventoryPlatform>,
  platform: InventoryPlatform,
): InventoryPlatform[] {
  return platforms.includes(platform)
    ? platforms.filter((candidate) => candidate !== platform)
    : [...platforms, platform];
}

it("partitions exports, planned, outgoing and deferred items and rejects omitted, duplicate or orphan entries", () => {
  const sources = readInventorySources(root);
  expect(validateInventory(sources, componentInventory)).toStrictEqual([]);

  for (const name of [
    "TopBarScreen",
    "TabPager",
    "TabPagerHeader",
    "GlassPillButton",
    "SheetHeader",
    "SheetTitle",
  ]) {
    expect.soft(componentInventory.find((item) => item.name === name)).toMatchObject({
      classification: "control",
      disposition: "outgoing",
      ownerIssue: 72,
      studyIssue: 70,
    });
    const reassigned = componentInventory.map((item) =>
      item.name === name ? { ...item, ownerIssue: 73 } : item,
    );
    expect.soft(validateInventory(sources, reassigned).join("\n")).toContain(`${name}: #72`);
    const wrongStudy = componentInventory.map((item) =>
      item.name === name ? { ...item, studyIssue: 66 } : item,
    );
    expect.soft(validateInventory(sources, wrongStudy).join("\n")).toContain(`${name}: #72`);
  }

  for (const [name, platforms] of expectedShellPlatforms) {
    const item = inventoryItem(name);
    expect.soft(item).toMatchObject({
      classification: "infrastructure",
      disposition: "outgoing",
      ownerIssue: 72,
      studyIssue: 70,
    });
    expect.soft(item.platforms, name).toStrictEqual(platforms);

    for (const platform of ["web", "ios", "android"] as const) {
      const wrongPlatforms = componentInventory.map((row) =>
        row.name === name ? { ...row, platforms: togglePlatform(row.platforms, platform) } : row,
      );
      expect
        .soft(validateInventory(sources, wrongPlatforms).join("\n"), `${name} ${platform}`)
        .toMatch(new RegExp(`${name}.*platforms`));
    }

    const wrongOwner = componentInventory.map((row) =>
      row.name === name ? { ...row, ownerIssue: 73 } : row,
    );
    expect.soft(validateInventory(sources, wrongOwner).join("\n")).toContain(`${name}: #72`);
    const wrongStudy = componentInventory.map((row) =>
      row.name === name ? { ...row, studyIssue: 66 } : row,
    );
    expect.soft(validateInventory(sources, wrongStudy).join("\n")).toContain(`${name}: #72`);
    const wrongClassification = componentInventory.map((row) =>
      row.name === name ? { ...row, classification: "control" as const } : row,
    );
    expect
      .soft(validateInventory(sources, wrongClassification).join("\n"))
      .toMatch(new RegExp(`${name}.*infrastructure`));
    const wrongDisposition = componentInventory.map((row) =>
      row.name === name ? { ...row, disposition: "rebuild" as const } : row,
    );
    expect
      .soft(validateInventory(sources, wrongDisposition).join("\n"))
      .toMatch(new RegExp(`${name}.*outgoing`));
    const without = componentInventory.filter((row) => row.name !== name);
    expect.soft(validateInventory(sources, without).join("\n")).toContain(`${name}: omitted`);
  }
  expect(sources.outgoing.has("useBlurTarget")).toBe(false);
  expect(sources.outgoing.has("BlurTargetProvider")).toBe(false);
  for (const [name, change, cause] of [
    ["AddressText", { ownerIssue: 72 }, "#31"],
    ["Button", { ownerIssue: 72 }, "#72"],
    ["AddressText", { studyIssue: 70 }, "#66"],
    ["BlurTargetProvider", { ownerIssue: 72 }, "#73"],
    ["BlurTargetProvider", { studyIssue: 70 }, "#71"],
    ["Button", { family: "deferred" }, "family"],
    ["DataTable", { family: "forms" }, "family"],
    ["Button", { classification: "infrastructure" }, "control"],
    ["TopBarScreen", { classification: "infrastructure" }, "control"],
  ] as const) {
    const changed = componentInventory.map((row) =>
      row.name === name ? { ...row, ...change } : row,
    );
    expect
      .soft(validateInventory(sources, changed).join("\n"), name)
      .toMatch(new RegExp(`${name}.*${cause}`));
  }

  const coverage = (specimens: typeof sources.specimens, exemptions: typeof sources.exemptions) =>
    validateInventory({ ...sources, specimens, exemptions }, componentInventory).join("\n");
  const withoutButton = sources.specimens.filter((specimen) => specimen.component !== "Button");
  expect.soft(coverage(withoutButton, sources.exemptions)).toMatch(/Button.*no specimen/);
  const withoutView = { ...sources.exemptions };
  delete withoutView["View"];
  expect.soft(coverage(sources.specimens, withoutView)).toMatch(/View.*no specimen/);
  expect
    .soft(coverage(sources.specimens, { ...sources.exemptions, Toggle: "Covered elsewhere" }))
    .toMatch(/stale exemption Toggle/);
  expect
    .soft(coverage(sources.specimens, { ...sources.exemptions, Button: "Covered elsewhere" }))
    .toMatch(/Button.*has a specimen/);
  const extraPlatform = sources.specimens.map((s) =>
    s.component === "Button" ? { ...s, platforms: ["web", "web", "android"] } : s,
  );
  expect
    .soft(coverage(extraPlatform, sources.exemptions))
    .toMatch(/Button.*platforms do not match/);
  const first = inventoryItem("Button");

  const wrongPlatforms = componentInventory.map((item) =>
    item.name === "NumericKeypad" ? { ...item, platforms: ["ios", "android"] as const } : item,
  );
  expect(validateInventory(sources, wrongPlatforms).join("\n")).toMatch(
    /NumericKeypad.*platforms do not match specimen/,
  );

  const omitted = componentInventory.filter((item) => item.name !== "Button");
  expect(validateInventory(sources, omitted).join("\n")).toMatch(/Button.*omitted/);

  const duplicated = [...componentInventory, first];
  expect(validateInventory(sources, duplicated).join("\n")).toMatch(
    new RegExp(`${first.name}.*duplicate`),
  );

  const orphan = [...componentInventory, { ...first, name: "OrphanControl" }];
  expect(validateInventory(sources, orphan).join("\n")).toMatch(/OrphanControl.*orphan/);

  const withoutPlanned = { ...sources, r6: new Set(sources.r6) };
  withoutPlanned.r6.delete("Toggle");
  expect(validateInventory(withoutPlanned, componentInventory).join("\n")).toMatch(
    /Toggle.*orphan/,
  );

  const withoutOutgoing = { ...sources, outgoing: new Map(sources.outgoing) };
  withoutOutgoing.outgoing.delete("AddressText");
  expect(validateInventory(withoutOutgoing, componentInventory).join("\n")).toMatch(
    /AddressText.*outgoing/,
  );

  const omitShellHook = componentInventory.filter((item) => item.name !== "useLeaveGuard");
  expect(validateInventory(sources, omitShellHook).join("\n")).toMatch(/useLeaveGuard.*omitted/);

  const omitShellContext = componentInventory.filter(
    (item) => item.name !== "TabBarAccessoryContext",
  );
  expect(validateInventory(sources, omitShellContext).join("\n")).toMatch(
    /TabBarAccessoryContext.*omitted/,
  );

  const omitModuleConstant = componentInventory.filter((item) => item.name !== "FLOATING_TAB_BAR");
  expect(validateInventory(sources, omitModuleConstant).join("\n")).toMatch(
    /FLOATING_TAB_BAR.*omitted/,
  );

  const hookAsControl = componentInventory.map((item) =>
    item.name === "useLeaveGuard" ? { ...item, classification: "control" as const } : item,
  );
  expect(validateInventory(sources, hookAsControl).join("\n")).toMatch(
    /useLeaveGuard.*infrastructure/,
  );

  const withoutDeferred = { ...sources, deferred: new Set(sources.deferred) };
  withoutDeferred.deferred.delete("DataTable");
  expect(validateInventory(withoutDeferred, componentInventory).join("\n")).toMatch(
    /DataTable.*deferred/,
  );

  const validRfc = readFileSync(join(root, "docs", "rfc", "0005-rebuild.md"), "utf8");
  const barrel = join("packages", "ui", "src", "index.ts");
  const rfc = join("docs", "rfc", "0005-rebuild.md");
  const validBarrel = readFileSync(join(root, barrel), "utf8");
  const duplicateHook = inventoryFixture({
    [rfc]: validRfc,
    [barrel]: `${validBarrel}\nexport { useTopBar } from "./other";`,
  });
  expect.soft(() => checkInventory(duplicateHook)).toThrow(/index\.ts.*duplicate.*useTopBar/);

  for (const [original, replacement, cause] of [
    ["Button, IconButton", "Button, Button, IconButton", /R6.*duplicate.*Button/],
    ["DataTable, own", "DataTable, DataTable, own", /deferred.*duplicate.*DataTable/],
    ["Audio, ImageViewer", "Audio, Bad-Name, ImageViewer", /R6.*invalid.*Bad-Name/],
    ["DataTable, own", "DataTable, Bad-Name, own", /deferred.*invalid.*Bad-Name/],
    [
      "`AddressText`, `Amount`",
      "`AddressText`, `AddressText`, `Amount`",
      /R4.*duplicate.*AddressText/,
    ],
  ] as const) {
    const fixture = inventoryFixture({
      [rfc]: validRfc.replace(original, replacement),
      [barrel]: validBarrel,
    });
    expect.soft(() => checkInventory(fixture), replacement).toThrow(cause);
  }

  expect(() => readInventorySources(inventoryFixture({}))).toThrow(/0005-rebuild\.md/);
  expect(() => readInventorySources(inventoryFixture({ [rfc]: validRfc }))).toThrow(/index\.ts/);
  expect(() =>
    readInventorySources(inventoryFixture({ [rfc]: validRfc, [barrel]: "export {" })),
  ).toThrow(/index\.ts/);
  expect(() =>
    readInventorySources(
      inventoryFixture({
        [rfc]: validRfc,
        [barrel]: "",
        [join("packages", "ui", "src", "components", "broken.specimen.tsx")]:
          "export const specimens = defineSpecimens({});",
      }),
    ),
  ).toThrow(/broken\.specimen\.tsx.*missing field group/);
  expect(() =>
    readInventorySources(
      inventoryFixture({ [rfc]: validRfc.replace("### R4.", "### RX."), [barrel]: "" }),
    ),
  ).toThrow(/R4 section is missing/);
});
