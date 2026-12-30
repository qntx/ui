import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, expect, it } from "vite-plus/test";

import { checkConformance, legacyCeiling } from "./check-conformance";
import { providers, slug } from "./component-registry";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "ui-conformance-"));
  roots.push(root);
  function write(file: string, source = "") {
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
const implementation = `import { root, label } from "./test-control.styles";
export const TestControl = {
 Root: () => <View className={root()} />,
 Label: () => <Text className={label()} />
};`;

it("rejects incomplete and invalid slot recipes", async () => {
  const { root, write, check } = registeredFixture();
  const source = `${stem}.tsx`;
  const styles = `${stem}.styles.ts`;
  rmSync(join(root, styles));
  await expect(check()).resolves.toContainEqual(expect.stringContaining(styles));
  write(styles, recipes);
  await expect(check()).resolves.toStrictEqual([]);
  for (const [changed, reason] of [
    [recipes.replace('export const label = cva("text-ink");', ""), "Label"],
    [recipes.replace("label =", "other ="), "unexpected slot recipe other"],
    [recipes.replace("class-variance-authority", "./other"), "import cva"],
    [recipes.replace('cva("text-ink")', 'cva("text-ink", config)'), "literal"],
    [recipes.replace("variants: {", "variants: { ...other,"), "literal"],
    [recipes.replace('cva("text-ink")', "cva(...args)"), "literal"],
    [recipes.replace("variants: {", "variants: [], other: {"), "literal"],
    [
      `${recipes.replace("{ cva }", "{ cva, cva as extra }")}\nconst another = extra("flex");`,
      "extra cva",
    ],
    [recipes.replace('variant: "solid"', "variant: choice"), "literal"],
    [
      recipes.replace('ghost: "flex"', 'ghost: "text-muted"'),
      "missing contrast pair for text-muted",
    ],
    [recipes.replace('ghost: "flex"', 'ghost: "bg-card"'), "missing contrast pair for bg-card"],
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
  write(styles, `${recipes} export const detached = cn("flex");`);
  write(
    source,
    implementation
      .replace("{ root, label }", "{ root, label, detached }")
      .replace("root()", "cn(root(), detached)"),
  );
  await expect(check()).resolves.toContainEqual(
    expect.stringMatching(/test-control\.styles\.ts.*flex outside slot recipe/),
  );
  write(styles, recipes);
  write(source, implementation.replace("root()", 'cn(root(), "flex")'));
  const errors = await check();
  expect(errors.join("\n")).toContain("outside");
});

it("derives kebab-case names at catalogue acronym boundaries", () => {
  expect(slug("OTPField")).toBe("otp-field");
  expect(slug("IconButton")).toBe("icon-button");
});

const indexFile = "packages/ui/src/index.ts";
const manifestFile = "packages/ui/package.json";
const indexEntry = {
  browser: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
  "react-native": { types: "./dist/native/index.d.ts", default: "./dist/native/index.js" },
  default: { types: "./dist/web/index.d.mts", default: "./dist/web/index.mjs" },
};

it("only context providers qualify", async () => {
  const { root, write } = fixture();
  const copy = (file: string): string => {
    const source = readFileSync(join(import.meta.dirname, "..", file), "utf8");
    write(file, source);
    return source;
  };
  const src = "packages/ui/src";
  const scroll = `${src}/scroll/scroll-inset.tsx`;
  const gesture = `${src}/gestures/gesture-boundary.native.tsx`;
  const proof = `${src}/gestures/gesture-boundary.native.test.tsx`;
  const barrel =
    'export { ScrollInset } from "./scroll/scroll-inset"; export { GestureBoundary } from "./gestures/gesture-boundary";';
  write(indexFile, barrel);
  write(manifestFile, JSON.stringify({ exports: { ".": indexEntry } }));
  const original = copy(scroll);
  const native = copy(gesture);
  const webFile = `${src}/gestures/gesture-boundary.web.tsx`;
  const web = copy(webFile);
  const context = `${src}/scroll/scroll-context.ts`;
  const definition = copy(context);
  copy(`${src}/gestures/gesture-context.ts`);
  const evidence = copy(proof);
  for (const host of ["native", "web"]) {
    copy(`${src}/primitives/scroll-view.${host}.test.tsx`);
    copy(`${src}/primitives/list.${host}.test.tsx`);
  }
  const check = async () => checkConformance(root, [], {}, new Set());
  await expect(check()).resolves.toStrictEqual([]);
  expect(providers).toStrictEqual(["GestureBoundary", "ScrollInset"]);
  write(indexFile, barrel.replace("./scroll/scroll-inset", "./components/button"));
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/ScrollInset.*provider/));
  write(indexFile, barrel);
  for (const output of [
    "<button>{children}</button>",
    "<Button />",
    "createElement(View)",
    "children || <View />",
  ]) {
    write(
      scroll,
      original.replace("{children}</ScrollInsetContext>", `{${output}}</ScrollInsetContext>`),
    );
    await expect(check()).resolves.toContainEqual(expect.stringMatching(/ScrollInset.*context/));
  }
  write(
    scroll,
    original
      .replace("  children,", "  children: content,")
      .replace(
        "return <ScrollInsetContext",
        "const children = <Button>{content}</Button>; return <ScrollInsetContext",
      ),
  );
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/ScrollInset.*context/));
  write(
    scroll,
    original.replace(
      "return <ScrollInsetContext",
      "const ScrollInsetContext = Button; return <ScrollInsetContext",
    ),
  );
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/ScrollInset.*context/));
  write(scroll, original);
  write(context, definition.replace("createContext(0)", "Button"));
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/ScrollInset.*context/));
  write(context, definition);
  const override = `${src}/scroll/scroll-context.native.ts`;
  write(override, definition.replace("createContext(0)", "Button"));
  await expect(check()).resolves.toContainEqual(
    expect.stringMatching(/ScrollInset.*native.*context/),
  );
  rmSync(join(root, override));
  const ios = `${src}/scroll/scroll-inset.ios.tsx`;
  write(ios, "export function ScrollInset() { return <View />; }");
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/ScrollInset.*ios.*context/));
  rmSync(join(root, ios));
  write(gesture, native.replace("return (", "if (pan) return <View />; return ("));
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/GestureBoundary.*context/));
  write(gesture, native);
  for (const [file, source, statement, name] of [
    [webFile, web, "return children;", "GestureBoundary"],
    [scroll, original, "return <ScrollInsetContext", "ScrollInset"],
    [gesture, native, "return (", "GestureBoundary"],
  ] as const) {
    write(file, source.replace(statement, `children = <button>{children}</button>; ${statement}`));
    expect.soft(await check()).toContainEqual(expect.stringMatching(`${name}.*context`));
    write(file, source);
  }
  for (const module of ["@testing-library/react-native", "./gesture-boundary"]) {
    write(proof, evidence.replace(`from "${module}"`, 'from "./unrelated"'));
    expect.soft(await check()).toContainEqual(expect.stringMatching(/GestureBoundary.*evidence/));
  }
  for (const [before, after] of [
    ["<ChipRow", "<Unrelated"],
    ["<Slider variant=", "<Unrelated variant="],
    ["<Audio testID=", "<Unrelated testID="],
    ['attached(id, "PanGestureHandler")', "unrelated()"],
    ["scrub.gesture.gestureRelations.blocksHandlers", "unrelated.blocksHandlers"],
    ["scrub.events.end({ x: 70 });", "unrelated.events.end({ x: 70 });"],
    ["expect(done).toHaveBeenCalledTimes(1)", "expect(done).toHaveBeenCalledTimes(0)"],
    ["expect(done).toHaveBeenCalledTimes(1)", "expect(unrelated).toHaveBeenCalledTimes(1)"],
  ] as const) {
    write(proof, evidence.replace(before, after));
    expect.soft(await check()).toContainEqual(expect.stringMatching(/GestureBoundary.*evidence/));
  }
  write(proof, evidence);
  for (const host of ["native", "web"]) {
    for (const [module, consumer, title] of [
      ["scroll-view", "ScrollView", "only the outer vertical host pays"],
      ["list", "List", "changes clearance without moving the anchor"],
    ] as const) {
      const file = `${src}/primitives/${module}.${host}.test.tsx`;
      for (const child of ["{null}", `<${consumer} />`]) {
        write(
          file,
          `import { render } from "@testing-library/react${host === "native" ? "-native" : ""}";
          import { ScrollInset } from "../scroll/scroll-inset";
          import { ${consumer} } from "./${module}";
          it("${title}", async () => {
            const view = await render(<ScrollInset bottom={0}>${child}</ScrollInset>);
            expect(view.queryByTestId('anything')).toBe(null);
          });`,
        );
        expect.soft(await check()).toContainEqual(expect.stringMatching(/ScrollInset.*evidence/));
      }
      copy(file);
    }
  }
  for (const body of [
    "",
    "const strip={blocksHandlers:[]}; const commit=jest.fn(); await render(<GestureBoundary>{null}</GestureBoundary>); expect(strip.blocksHandlers).toStrictEqual([]); expect(commit).toHaveBeenCalledTimes(0);",
    "expect(<GestureBoundary>ok</GestureBoundary>).toBeDefined();",
    "const unused = <GestureBoundary>ok</GestureBoundary>; render(<Button />); expect(strip.blocksHandlers).toStrictEqual([]); expect(commit).toHaveBeenCalledTimes(1);",
    "const unused = () => render(<GestureBoundary>ok</GestureBoundary>); expect(strip.blocksHandlers).toStrictEqual([]); expect(commit).toHaveBeenCalledTimes(1);",
    "render(<GestureBoundary>ok</GestureBoundary>); expect(strip.blocksHandlers).toStrictEqual([]);",
    "render(<GestureBoundary>ok</GestureBoundary>); expect(commit).toHaveBeenCalledTimes(1);",
    "render(<GestureBoundary>ok</GestureBoundary>); expect(true).toBe(true);",
    "render(<GestureBoundary>ok</GestureBoundary>); const unused = () => { expect(strip.blocksHandlers).toStrictEqual([]); expect(commit).toHaveBeenCalledTimes(1); };",
  ]) {
    write(
      proof,
      `import { render } from "@testing-library/react-native";
      import { GestureBoundary } from "./gesture-boundary";
      import { ChipRow } from "../components/chip-row";
      import { Slider } from "../primitives/slider";
      import { Audio } from "../primitives/audio";
      import { GestureDetector } from "react-native-gesture-handler";
      it("only the claimed drag wins", async () => { ${body} });`,
    );
    expect.soft(await check()).toContainEqual(expect.stringMatching(/GestureBoundary.*evidence/));
  }
});

it("partitions exports exactly once and forbids legacy additions", async () => {
  const { root, write } = fixture();
  const base = new Set(["OldControl", "Removed"]);
  const check = async (names: string[]) => checkConformance(root, names, {}, base, []);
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

function registeredFixture() {
  const { root, write } = fixture();
  const entry = JSON.stringify(indexEntry).replaceAll("/index.", "/components/test-control.");
  write(
    manifestFile,
    JSON.stringify({ exports: { ".": indexEntry, "./test-control": JSON.parse(entry) } }),
  );
  write(indexFile, 'export { TestControl } from "./components/test-control";');
  write(`${stem}.tsx`, implementation);
  write(`${stem}.types.ts`);
  write(`${stem}.styles.ts`, recipes);
  const states = ["Rest", "Disabled", "Rtl", "ReducedMotion", "ReducedTransparency", "LargeText"];
  write(
    `${stem}.specimen.tsx`,
    `import { TestControl } from "./test-control";
    export const specimens = defineSpecimens({ component:"TestControl", group:"actions", platforms:["web","ios","android"],
    states:{${states.map((s) => `${s}:()=> <TestControl.Root>${s}</TestControl.Root>`).join(",")}} });`,
  );
  for (const state of states) {
    for (const theme of ["light", "dark"]) {
      for (const platform of ["375", "ios", "android"]) {
        write(
          `tests/visual/${platform === "375" ? "__screenshots__/gallery.spec.ts" : `native/${platform}`}/gallery-actions-TestControl-${state}-${platform}-${theme}.png`,
        );
      }
    }
  }
  for (const suffix of ["web.test.tsx", "native.test.tsx", "types.test.ts"]) {
    write(`${stem}.${suffix}`);
  }
  write("tests/consumer/vite/src/test-control.tsx");
  write("tests/consumer/vite/test-control.html");
  write("docs/components/test-control.mdx");
  write("CHANGELOG.md", "- TestControl ships");
  const check = async () => checkConformance(root, [], { TestControl: control }, new Set(), []);
  return { root, write, check };
}

it("requires the files for each registered component, platform, state and theme", async () => {
  const { root, write, check } = registeredFixture();
  await expect(check()).resolves.toStrictEqual([]);
  for (const file of [
    `${stem}.types.ts`,
    `${stem}.web.test.tsx`,
    `${stem}.native.test.tsx`,
    `${stem}.types.test.ts`,
    `${stem}.specimen.tsx`,
    "tests/consumer/vite/src/test-control.tsx",
    "tests/consumer/vite/test-control.html",
    "docs/components/test-control.mdx",
    "tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-TestControl-Disabled-375-dark.png",
    "tests/visual/native/ios/gallery-actions-TestControl-Rest-ios-light.png",
    "tests/visual/native/android/gallery-actions-TestControl-LargeText-android-dark.png",
  ]) {
    const path = join(root, file);
    const before = readFileSync(path, "utf8");
    rmSync(path);
    await expect(check()).resolves.toContainEqual(expect.stringContaining(file));
    write(file, before);
  }
  write("CHANGELOG.md", "- TestControlGroup ships");
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/TestControl.*CHANGELOG/));
});

it("requires registered states on each platform", async () => {
  const { root, write, check } = registeredFixture();
  const path = `${stem}.specimen.tsx`;
  const source = readFileSync(join(root, path), "utf8");
  const platforms = ["web", "ios", "android"];
  for (const platform of platforms) {
    write(
      path,
      source.replace(
        JSON.stringify(platforms),
        JSON.stringify(platforms.filter((item) => item !== platform)),
      ),
    );
    await expect(check()).resolves.toContainEqual(
      expect.stringContaining(`missing ${platform} state Disabled`),
    );
  }
  write(path, source.replace("Rtl:", "Other:"));
  await expect(check()).resolves.toContainEqual(expect.stringContaining("missing web state Rtl"));
});

it("requires named parts, behaviour metadata and contrast pairs covered by tokens", async () => {
  const { root, write } = registeredFixture();
  await expect(
    checkConformance(root, ["TestControl"], { TestControl: control }, new Set(["TestControl"]), []),
  ).resolves.toContainEqual(expect.stringMatching(/TestControl.*overlap/));
  for (const [partial, reason] of [
    [{ parts: {} }, "parts"],
    [{ parts: { ...control.parts, bad: control.parts.Label } }, "parts"],
    [{ contrast: [] }, "missing contrast"],
    [{ contrast: [["fg.default", "bg.canvas"]] }, "absent from recipe"],
    [{ apg: "" }, "APG"],
    [{ behaviour: " " }, "behaviour"],
  ] as const) {
    const errors = await checkConformance(
      root,
      [],
      { TestControl: { ...control, ...partial } },
      new Set(),
      [],
    );
    expect(errors.join("\n")).toContain(reason);
  }
  write(`${stem}.styles.ts`, recipes.replace("text-ink", "text-danger"));
  const errors = await checkConformance(
    root,
    [],
    { TestControl: { ...control, contrast: [["danger", "panel"]] } },
    new Set(),
    [],
  );
  expect(errors.join("\n")).toContain("absent from recipe or token checks");
});

it("checks conditions and named exports on the packed subpath", async () => {
  const { root, write, check } = registeredFixture();
  const manifest = readFileSync(join(root, manifestFile), "utf8");
  for (const path of [
    "web/components/test-control.mjs",
    "native/components/test-control.d.ts",
    "web/index.d.mts",
  ]) {
    write(manifestFile, manifest.replace(path, "wrong"));
    await expect(check()).resolves.toContainEqual(
      expect.stringMatching(/package.json.*conditions/),
    );
  }
  write(manifestFile, manifest);
  const source = `${stem}.tsx`;
  write(source, `${implementation}\nexport const Extra = () => null;`);
  await expect(check()).resolves.toContainEqual(
    expect.stringMatching(/unrelated subpath export Extra/),
  );
  write(source, "export {};");
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/missing named export/));
  rmSync(join(root, source));
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/missing entry/));
});

it("checks classes in platform entries and their shared fallback", async () => {
  const { root, write, check } = registeredFixture();
  const manifest = readFileSync(join(root, manifestFile), "utf8");
  const web = manifest.replaceAll(
    "web/components/test-control.",
    "web/components/test-control.web.",
  );
  const outside = implementation.replace("root()", '"flex"');
  write(manifestFile, web);
  write(`${stem}.web.tsx`, implementation);
  write(`${stem}.tsx`, outside);
  await expect(check()).resolves.toContainEqual(expect.stringMatching(/test-control.tsx.*outside/));
  write(
    manifestFile,
    web.replaceAll("native/components/test-control.", "native/components/test-control.native."),
  );
  write(`${stem}.native.tsx`, implementation);
  await expect(check()).resolves.toStrictEqual([]);
  rmSync(join(root, `${stem}.tsx`));
  await expect(check()).resolves.toStrictEqual([]);
  for (const platform of ["web", "native", "ios", "android"]) {
    const file = `${stem}.${platform}.tsx`;
    write(file, outside);
    const errors = await check();
    expect(errors.some((error) => error.includes(file) && error.includes("outside"))).toBe(true);
    write(file, implementation);
  }
});
