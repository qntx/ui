import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, expect, it } from "vite-plus/test";

import { checkInventory, readInventorySources, validateInventory } from "./check-inventory";
import { componentInventory } from "./component-inventory";
import type { InventoryItem, InventoryPlatform } from "./component-inventory";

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

const foundationControls = ["Icon", "Pressable", "PressableSurface", "Text"];
const foundationInfrastructure = [
  "BlurTarget",
  "BlurTargetProvider",
  "EdgeFade",
  "Entrance",
  "GestureBoundary",
  "Glass",
  "GlassSurface",
  "KeyboardAvoid",
  "KeyboardSticky",
  "Path",
  "Rect",
  "Reveal",
  "SafeArea",
  "ScopedTheme",
  "ScreenBlurTarget",
  "ScrollInset",
  "SoftEdgeBand",
  "Spacer",
  "SquircleView",
  "Sticky",
  "Svg",
  "ThemeSync",
  "UiProvider",
  "View",
];

const exemptPlatformGroups = [
  [["BlurTarget", "BlurTargetProvider", "ScreenBlurTarget"], ["android"]],
  [
    ["GestureBoundary", "KeyboardAvoid", "KeyboardSticky", "SafeArea"],
    ["ios", "android"],
  ],
  [["Sticky"], ["web"]],
  [
    [
      "ActionSheetSlot",
      "ConfirmDialogSlot",
      "Entrance",
      "IconButtonFace",
      "List",
      "Path",
      "Pressable",
      "Rect",
      "Reveal",
      "ScopedTheme",
      "ScrollInset",
      "ScrollView",
      "Spacer",
      "Svg",
      "ThemeSync",
      "UiProvider",
      "View",
    ],
    ["web", "ios", "android"],
  ],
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

  function reject(name: string, change: Partial<InventoryItem>, cause: string) {
    const changed = componentInventory.map((row) =>
      row.name === name ? { ...row, ...change } : row,
    );
    expect
      .soft(validateInventory(sources, changed).join("\n"), `${name} ${JSON.stringify(change)}`)
      .toMatch(new RegExp(`^${name}: .*${cause}`, "m"));
  }

  function checkPlatforms(item: InventoryItem, platforms: ReadonlyArray<InventoryPlatform>) {
    expect.soft(item.platforms, item.name).toStrictEqual(platforms);
    for (const platform of ["web", "ios", "android"] as const) {
      reject(item.name, { platforms: togglePlatform(item.platforms, platform) }, "platforms");
    }
  }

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
    reject(name, { ownerIssue: 73 }, "#72");
    reject(name, { studyIssue: 66 }, "#72");
  }

  for (const [name, platforms] of expectedShellPlatforms) {
    const item = inventoryItem(name);
    expect.soft(item).toMatchObject({
      classification: "infrastructure",
      disposition: "outgoing",
      ownerIssue: 72,
      studyIssue: 70,
    });
    checkPlatforms(item, platforms);

    reject(name, { ownerIssue: 73 }, "#72");
    reject(name, { studyIssue: 66 }, "#72");
    reject(name, { classification: "control" }, "infrastructure");
    reject(name, { disposition: "rebuild" }, "outgoing");
    const without = componentInventory.filter((row) => row.name !== name);
    expect.soft(validateInventory(sources, without).join("\n")).toContain(`${name}: omitted`);
  }
  expect(sources.outgoing.has("useBlurTarget")).toBe(false);
  expect(sources.outgoing.has("BlurTargetProvider")).toBe(false);

  for (const [names, platforms] of exemptPlatformGroups) {
    for (const name of names) {
      checkPlatforms(inventoryItem(name), platforms);
    }
  }

  const foundations = new Set([...foundationControls, ...foundationInfrastructure]);
  for (const name of foundations) {
    const ownerIssue = name === "Icon" ? 35 : 73;
    const control = foundationControls.includes(name);
    const classification = control ? "control" : "infrastructure";
    expect.soft(inventoryItem(name), name).toMatchObject({
      family: "foundations",
      ownerIssue,
      studyIssue: 71,
      classification,
    });
    reject(name, { ownerIssue: name === "Icon" ? 73 : 35 }, `#${ownerIssue}`);
    reject(name, { studyIssue: 70 }, "#71");
    reject(name, { classification: control ? "infrastructure" : "control" }, classification);
  }
  for (const { name } of componentInventory) {
    reject(name, { ownerIssue: 31 }, "#31");
    if (!foundations.has(name)) {
      reject(name, { ownerIssue: 73 }, "#73");
    }
  }
  const replacementInfrastructure = new Set([
    "ActionSheetSlot",
    "ConfirmDialogSlot",
    "SettingsSectionSlice",
    "ToastHost",
  ]);
  for (const name of sources.exports) {
    if (sources.outgoing.has(name) || sources.r6.has(name) || foundations.has(name)) {
      continue;
    }
    const infrastructure = replacementInfrastructure.has(name);
    reject(
      name,
      { classification: infrastructure ? "control" : "infrastructure" },
      infrastructure ? "infrastructure" : "control",
    );
  }
  for (const [name, change, cause] of [
    ["GestureBoundary", { disposition: "replace" }, "foundation"],
    ["ScrollInset", { disposition: "replace" }, "foundation"],
    ["Button", { ownerIssue: 35 }, "#48"],
    ["Button", { studyIssue: 70 }, "#66"],
    ["Icon", { disposition: "foundation" }, "foundation"],
    ["Button", { disposition: "foundation" }, "foundation"],
    ["Button", { ownerIssue: 72 }, "#72"],
    ["BlurTargetProvider", { ownerIssue: 72 }, "#73"],
    ["BlurTargetProvider", { studyIssue: 70 }, "#71"],
    ["Button", { family: "deferred" }, "family"],
    ["DataTable", { family: "forms" }, "family"],
    ["Button", { classification: "infrastructure" }, "control"],
    ["TopBarScreen", { classification: "infrastructure" }, "control"],
  ] as const) {
    reject(name, change, cause);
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
    item.name === "ChipRow" ? { ...item, platforms: ["ios", "android"] as const } : item,
  );
  expect(validateInventory(sources, wrongPlatforms).join("\n")).toMatch(
    /ChipRow.*platforms do not match specimen/,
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
  withoutOutgoing.outgoing.delete("TopBarScreen");
  expect(validateInventory(withoutOutgoing, componentInventory).join("\n")).toMatch(
    /TopBarScreen.*outgoing/,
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

  const restoredWallet = inventoryFixture({
    [rfc]: validRfc,
    [barrel]: `${validBarrel}\nexport { AddressText } from "./components/address-text";`,
  });
  expect
    .soft(() => checkInventory(restoredWallet))
    .toThrow(/removed wallet name AddressText is still exported/);

  for (const [original, replacement, cause] of [
    ["Button, IconButton", "Button, Button, IconButton", /R6.*duplicate.*Button/],
    ["DataTable, own", "DataTable, DataTable, own", /deferred.*duplicate.*DataTable/],
    ["Audio, ImageViewer", "Audio, Bad-Name, ImageViewer", /R6.*invalid.*Bad-Name/],
    ["DataTable, own", "DataTable, Bad-Name, own", /deferred.*invalid.*Bad-Name/],
    [
      "`TopBarScreen`, `TabPager`",
      "`TopBarScreen`, `TopBarScreen`, `TabPager`",
      /R4.*duplicate.*TopBarScreen/,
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
