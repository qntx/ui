import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { PNG } from "pngjs";
import { afterEach, expect, it } from "vite-plus/test";

import { checkConformance, legacyCeiling } from "./check-conformance";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "ui-conformance-"));
  roots.push(root);
  function write(file: string, source: string | Buffer) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }
  return { root, write };
}

const stem = "packages/ui/src/components/test-control";
const recipes = `import { cva } from "class-variance-authority";
export const root = cva("flex", { variants: { variant: { solid: "bg-surface", ghost: "flex" } }, defaultVariants: { variant: "solid" }, compoundVariants: [{ variant: ["solid", "ghost"], className: "flex" }] });
export const label = cva("text-ink");`;
const implementation = `import type {TestControlRootProps,TestControlLabelProps} from "./test-control.types";
import { root, label } from "./test-control.styles";
export const TestControl = {
 Root: ({ className, children,disabled,onPress,variant }:TestControlRootProps) => <View data-slot="test-control-root" data-disabled={disabled} onPress={onPress} className={cn(root({variant}), className)}>{children}</View>,
 Label: ({ className, children }:TestControlLabelProps) => <Text data-slot="test-control-label" className={cn(label(), className)}>{children}</Text>
};`;

it("rejects incomplete and invalid slot recipes", async () => {
  const { root, write } = registeredFixture();
  const source = `${stem}.tsx`;
  const styles = `${stem}.styles.ts`;
  const check = async () => checkConformance(root, [], { TestControl: control }, new Set());
  rmSync(join(root, styles));
  await expect(check()).resolves.toContainEqual(expect.stringContaining(styles));
  write(styles, recipes);
  await expect(check()).resolves.toStrictEqual([]);
  for (const [changed, reason] of [
    [recipes.replace('export const label = cva("text-ink");', ""), "Label"],
    [recipes.replace("label =", "other ="), "Label"],
    [`${recipes}\nconst extra = cva("flex");`, "extra"],
    [recipes.replace("bg-surface", "bg-[#aaa]"), "arbitrary"],
    [recipes.replace("bg-surface", "ml-2"), "logical"],
    [recipes.replace("bg-surface", "h-10"), "raw"],
    [recipes.replace("bg-surface", "made-up-token"), "compiles to nothing"],
    [recipes.replace("bg-surface", "bg-red-500"), "semantic"],
  ] as const) {
    write(styles, changed);
    const errors = await check();
    expect(errors.join("\n")).toContain(reason);
  }
  write(styles, recipes);
  write(source, implementation.replace("root({variant})", 'root({variant}), "flex"'));
  const errors = await check();
  expect(errors.join("\n")).toContain("outside");
});

const indexFile = "packages/ui/src/index.ts";
const manifestFile = "packages/ui/package.json";
const indexEntry = {
  browser: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
  "react-native": { types: "./dist/native/index.d.ts", default: "./dist/native/index.js" },
  default: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
};

it("partitions exports exactly once and forbids legacy additions", async () => {
  const { root, write } = fixture();
  const base = new Set(["OldControl", "Removed"]);
  const check = async (names: string[]) => checkConformance(root, names, {}, base);
  write(manifestFile, JSON.stringify({ exports: { ".": indexEntry } }));
  write(indexFile, 'export { Legacy as OldControl, type Other } from "./old";');
  await expect(check(["OldControl"])).resolves.toStrictEqual([]);
  await expect(check(["OldControl", "Removed"])).resolves.toContainEqual(
    expect.stringMatching(/Removed.*stale/),
  );
  await expect(check(["OldControl", "OldControl"])).resolves.toContainEqual(
    expect.stringMatching(/OldControl.*duplicate/),
  );
  write(indexFile, 'export { Legacy as OldControl, Widget as NewControl } from "./old";');
  await expect(check(["OldControl"])).resolves.toContainEqual(
    expect.stringMatching(/NewControl.*unregistered/),
  );
  await expect(check(["OldControl", "NewControl"])).resolves.toContainEqual(
    expect.stringMatching(/NewControl.*legacy/),
  );
  write(indexFile, 'export * from "./other"');
  await expect(check([])).rejects.toThrow(/index.ts.*star/);
  write(indexFile, 'export { Button, Thing as Button } from "./other"');
  await expect(check([])).rejects.toThrow(/index.ts.*Button/);
  write(indexFile, 'export { OldControl } from "./old"');
  write(manifestFile, JSON.stringify({ exports: { ".": indexEntry, "./rogue": indexEntry } }));
  await expect(check(["OldControl"])).resolves.toContainEqual(
    expect.stringMatching(/package.json.*rogue/),
  );
});

it("reads the legacy ceiling from the actual merge base and fails on unreadable history", () => {
  const { root, write } = fixture();
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
  git("init", "-q");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  expect(() => legacyCeiling(root)).toThrow(/merge base/);
  write(indexFile, 'export { Legacy as OldControl } from "./old";');
  git("add", ".");
  git("commit", "-qm", "test: initial");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  expect(legacyCeiling(root)).toStrictEqual(new Set(["OldControl"]));
  write("tools/component-registry.ts", 'export const legacy = ["OldControl"];');
  git("add", ".");
  git("commit", "-qm", "test: enumerate");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  write("tools/component-registry.ts", 'export const legacy = ["NewControl"];');
  git("commit", "-qam", "test: swap");
  expect(legacyCeiling(root)).toStrictEqual(new Set(["OldControl"]));
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  write("tools/component-registry.ts", "export const legacy = getNames();");
  git("commit", "-qam", "test: malformed");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  expect(() => legacyCeiling(root)).toThrow(/component-registry.ts/);
});

const control = {
  bundle: { gzip: 1000, dependencies: [] },
  behaviour: "Base UI Button",
  apg: "Button Pattern",
  parts: {
    Root: { kind: "action", role: "button", states: { disabled: "Disabled" } },
    Label: { kind: "content", states: {} },
  },
  specimens: {
    rest: "Rest",
    rtl: "Rtl",
    reducedMotion: "ReducedMotion",
    reducedTransparency: "ReducedTransparency",
    largeText: "LargeText",
  },
  contrast: [["fg.default", "bg.subtle"]],
} as const;

const props = `import type { ReactNode } from "react";
export type TestControlRootProps = { className?: string; disabled?: boolean; onPress?: () => void; variant?: "solid" | "ghost" } & (
  { children: string; "aria-label"?: string } | { children?: ReactNode; "aria-label": string });
export type TestControlLabelProps = { className?: string; children: ReactNode };
`;

function registeredFixture() {
  const { root, write } = fixture();
  const entry = JSON.stringify(indexEntry).replaceAll("/index.", "/components/test-control.");
  write(
    manifestFile,
    JSON.stringify({ exports: { ".": indexEntry, "./test-control": JSON.parse(entry) } }),
  );
  write(indexFile, 'export { TestControl } from "./components/test-control";');
  write(`${stem}.tsx`, implementation);
  write(`${stem}.types.ts`, props);
  write(`${stem}.styles.ts`, recipes);
  const states = ["Rest", "Disabled", "Rtl", "ReducedMotion", "ReducedTransparency", "LargeText"];
  write(
    `${stem}.specimen.tsx`,
    `import { TestControl } from "./test-control";
    export const specimens = defineSpecimens({ component:"TestControl", group:"actions", platforms:["web","ios","android"],
    states:{${states.map((s) => `${s}:()=> <TestControl.Root>${s}</TestControl.Root>`).join(",")}} });`,
  );
  const png = PNG.sync.write(new PNG({ width: 44, height: 44 }));
  for (const state of states) {
    for (const theme of ["light", "dark"]) {
      for (const platform of ["375", "ios", "android"]) {
        write(
          `tests/visual/${platform === "375" ? "__screenshots__/gallery.spec.ts" : `native/${platform}`}/gallery-actions-TestControl-${state}-${platform}-${theme}.png`,
          png,
        );
      }
    }
  }
  for (const platform of ["web", "native"]) {
    write(
      `${stem}.${platform}.test.tsx`,
      `import { TestControl } from "./test-control";
      it("activates",async()=>{ const view = await render(<TestControl.Root>Save</TestControl.Root>);
        await user.${platform === "web" ? "keyboard" : "press"}(view); expect(onPress).toHaveBeenCalled(); });`,
    );
  }
  write(
    `${stem}.types.test.ts`,
    `import type {TestControlRootProps} from "./test-control.types";
    it("allows content",()=>{expectTypeOf({ children:"Save" }).toMatchTypeOf<TestControlRootProps>();
    // @ts-expect-error missing accessible name
    const unnamed: TestControlRootProps = {}; });`,
  );
  write(
    "tests/consumer/vite/src/test-control.tsx",
    'import { TestControl } from "@qntx/ui/test-control"; createRoot(root).render(<TestControl.Root>Save</TestControl.Root>);',
  );
  write(
    "tests/consumer/vite/test-control.html",
    '<script type="module" src="/src/test-control.tsx"></script>',
  );
  write("docs/components/test-control.mdx", "# TestControl\nBase UI Button\nButton Pattern");
  write("CHANGELOG.md", "- TestControl ships");
  return { root, write };
}

it("joins registered parts to both platforms and nonempty evidence", async () => {
  const { root, write } = registeredFixture();
  const check = async () => checkConformance(root, [], { TestControl: control }, new Set());
  await expect(check()).resolves.toStrictEqual([]);
  await expect(
    checkConformance(root, ["TestControl"], { TestControl: control }, new Set(["TestControl"])),
  ).resolves.toContainEqual(expect.stringMatching(/TestControl.*overlap/));
  for (const [path, change, replacement, reason] of [
    [manifestFile, "/test-control.mjs", "/other.mjs", "conditions"],
    [`${stem}.tsx`, "{children}", "Save", "copy"],
    [`${stem}.tsx`, "cn(root({variant}), className)", "root({variant})", "className"],
    [
      `${stem}.tsx`,
      "export const TestControl",
      "export const Extra = () => null; export const TestControl",
      "unrelated subpath",
    ],
    [`${stem}.tsx`, "label(), className", "root({variant}), className", "label"],
    [`${stem}.tsx`, "TestControlLabelProps)", "OtherProps)", "TestControlLabelProps"],
    [`${stem}.tsx`, 'data-slot="test-control-root"', "", "test-control-root"],
    [`${stem}.tsx`, "data-disabled", "disabled", "data-disabled"],
    [`${stem}.tsx`, "label(), className", "className, label()", "className"],
    [`${stem}.types.ts`, "className", "style", "className"],
    [`${stem}.types.ts`, "children: ReactNode", "body: ReactNode", "children"],
    [`${stem}.types.ts`, "disabled?: boolean", "render?: boolean", "render"],
    [`${stem}.styles.ts`, "solid:", "loud:", "variant"],
    [`${stem}.types.ts`, "solid", "loud", "variant"],
    [`${stem}.types.ts`, "onPress", "onClick", "onPress"],
    [`${stem}.types.ts`, '"aria-label":', '"aria-label"?:', "aria-label"],
    [`${stem}.specimen.tsx`, "Disabled:", "Missing:", "Disabled"],
    [`${stem}.native.test.tsx`, "expect", "log", "native.test"],
    [`${stem}.web.test.tsx`, "<TestControl.Root>Save</TestControl.Root>", "<Other />", "web.test"],
    [
      `${stem}.types.test.ts`,
      "toMatchTypeOf<TestControlRootProps>",
      "toMatchTypeOf<OtherProps>",
      "types.test",
    ],
    [`${stem}.web.test.tsx`, "keyboard", "click", "web.test"],
    [`${stem}.web.test.tsx`, "it(", "it.each([])(", "web.test"],
    [`${stem}.web.test.tsx`, "it(", "it.skip(", "web.test"],
    [`${stem}.types.test.ts`, "expectTypeOf", "log", "types.test"],
    ["tests/consumer/vite/src/test-control.tsx", "@qntx/ui/test-control", "@qntx/ui", "consumer"],
    ["docs/components/test-control.mdx", "Button Pattern", "", "mdx"],
    ["CHANGELOG.md", "TestControl", "", "CHANGELOG"],
  ] as const) {
    const before = readFileSync(join(root, path), "utf8");
    write(path, before.replace(change, replacement));
    const errors = await check();
    expect(errors.join("\n")).toContain(reason);
    write(path, before);
  }
  const manifest = readFileSync(join(root, manifestFile), "utf8");
  write(
    manifestFile,
    manifest.replaceAll(
      "native/components/test-control.",
      "native/components/test-control.native.",
    ),
  );
  write(
    `${stem}.native.tsx`,
    'import {Host, Button} from "@expo/ui/jetpack-compose"; export function TestControl(){return <Host><View><Button>Press</Button></View></Host>;}',
  );
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/native.tsx.*Host/));
  rmSync(join(root, `${stem}.native.tsx`));
  write(manifestFile, manifest);
  for (const partial of [
    { parts: {} },
    { parts: { Root: control.parts.Root } },
    { parts: { ...control.parts, Root: { ...control.parts.Root, states: {} } } },
    { contrast: [] },
    { contrast: [["fg.default", "bg.canvas"]] as const },
    { apg: "" },
  ]) {
    const errors = await checkConformance(
      root,
      [],
      { TestControl: { ...control, ...partial } },
      new Set(),
    );
    expect(errors).not.toHaveLength(0);
  }
  rmSync(
    join(
      root,
      "tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-TestControl-Disabled-375-dark.png",
    ),
  );
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/Disabled-375-dark.png/));
});

it("checks the resolved hosts even when no shared implementation exists", async () => {
  const { root, write } = registeredFixture();
  const check = async () => checkConformance(root, [], { TestControl: control }, new Set());
  rmSync(join(root, `${stem}.tsx`));
  const manifest = readFileSync(join(root, manifestFile), "utf8");
  write(
    manifestFile,
    manifest
      .replaceAll("web/components/test-control.", "web/components/test-control.web.")
      .replaceAll("native/components/test-control.", "native/components/test-control.native."),
  );
  for (const platform of ["web", "native"]) {
    write(`${stem}.${platform}.tsx`, implementation);
  }
  await expect(check()).resolves.toStrictEqual([]);
  write(`${stem}.tsx`, implementation);
  for (const platform of ["web", "native"]) {
    const file = `${stem}.${platform}.tsx`;
    write(file, implementation.replace("data-disabled", "disabled"));
    const errors = await check();
    expect(errors.join("\n")).toContain(`${file}: test-control-root needs data-disabled`);
    write(file, implementation);
  }
});

it("accepts exact optional public props and accessibility hints", async () => {
  const { root, write } = registeredFixture();
  write(
    `${stem}.types.ts`,
    props
      .replace(
        "className?: string",
        "testID?: string | undefined; accessibilityHint?: string; className?: string | undefined",
      )
      .replace("onPress?: () => void", "onPress?: (() => void) | undefined")
      .replace('"ghost"', '"ghost" | undefined'),
  );
  await expect(
    checkConformance(root, [], { TestControl: control }, new Set()),
  ).resolves.toStrictEqual([]);
});

it.each([
  ["styles.ts", recipes, ', ghost: "flex"', "", "ghost"],
  ["styles.ts", recipes, 'ghost: "flex"', 'ghost: "flex", soft: "flex"', "soft"],
  ["styles.ts", recipes, 'variant: "solid"', 'variant: "outline"', "outline"],
  ["styles.ts", recipes, '["solid", "ghost"]', '["ghost","outline"]', "outline"],
  ["types.ts", props, 'variant?: "solid" | "ghost"', "", "variant"],
  ["tsx", implementation, "root({variant})", "root()", "variant"],
  ["tsx", implementation, "root({variant})", 'root({variant:"solid"})', "variant"],
] as const)(
  "matches recipe and prop domains in %s case %#",
  async (suffix, source, change, replacement, reason) => {
    const { root, write } = registeredFixture();
    write(`${stem}.${suffix}`, source.replace(change, replacement));
    const errors = await checkConformance(root, [], { TestControl: control }, new Set());
    expect(errors.join("\n")).toContain(reason);
  },
);

it("accepts a boolean state variant forwarded to its slot", async () => {
  const { root, write } = registeredFixture();
  write(
    `${stem}.styles.ts`,
    recipes.replace("variants: {", 'variants: { disabled: {true: "opacity-50"},'),
  );
  write(`${stem}.tsx`, implementation.replace("root({variant})", "root({variant,disabled})"));
  await expect(
    checkConformance(root, [], { TestControl: control }, new Set()),
  ).resolves.toStrictEqual([]);
});

it("accepts nested and parameterized discovered cases", async () => {
  const { root, write } = registeredFixture();
  for (const suffix of ["web.test.tsx", "native.test.tsx", "types.test.ts"]) {
    const file = `${stem}.${suffix}`;
    const text = readFileSync(join(root, file), "utf8");
    write(file, `${text.replace('it("', 'describe("parts",()=>{ it.each([1])("')}});`);
  }
  await expect(
    checkConformance(root, [], { TestControl: control }, new Set()),
  ).resolves.toStrictEqual([]);
});

it.each([
  "{copy}",
  "{alias}",
  "{flag ? copy : children}",
  '{copy + "!"}',
  `{\`Save \${children}\`}`,
])("rejects copy through %s", async (expr) => {
  const { root, write } = registeredFixture();
  write(
    `${stem}.tsx`,
    `const copy = "Save"; const alias = copy;\n${implementation.replace("{children}", expr)}`,
  );
  await expect(
    checkConformance(root, [], { TestControl: control }, new Set()),
  ).resolves.toContainEqual(expect.stringMatching(/copy/));
});

it("rejects copy in accessibility attributes but allows caller text", async () => {
  const { root, write } = registeredFixture();
  const source = implementation.replace(
    "data-disabled=",
    "accessibilityHint={hint} data-disabled=",
  );
  write(`${stem}.tsx`, `const hint = "Save";\n${source}`);
  await expect(
    checkConformance(root, [], { TestControl: control }, new Set()),
  ).resolves.toContainEqual(expect.stringMatching(/copy/));
  write(
    `${stem}.tsx`,
    source.replace("children,disabled", "children, accessibilityHint:hint,disabled"),
  );
  await expect(
    checkConformance(root, [], { TestControl: control }, new Set()),
  ).resolves.toStrictEqual([]);
});

it("rejects placeholder PNGs for native visual evidence", async () => {
  const { root, write } = registeredFixture();
  write(
    "tests/visual/native/ios/gallery-actions-TestControl-Rest-ios-light.png",
    PNG.sync.write(new PNG({ width: 1, height: 1 })),
  );
  await expect(
    checkConformance(root, [], { TestControl: control }, new Set()),
  ).resolves.toContainEqual(expect.stringMatching(/Rest-ios-light.png/));
});
