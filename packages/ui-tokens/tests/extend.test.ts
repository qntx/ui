import { describe, expect, it } from "vite-plus/test";

import { classPolicy } from "../src/class-policy";
import { contrastViolations } from "../src/contrast";
import { core } from "../src/core";
import { classRegistry, emitModule } from "../src/emit/module";
import { emitTailwindCss } from "../src/emit/tailwind";
import { emitUniwindCss } from "../src/emit/uniwind";
import { extendTokens } from "../src/extend";
import { NATIVE_ENTRY, utilities, WEB_ENTRY } from "./support";

const product = extendTokens(core, {
  colors: {
    brand: { light: "#6B2DD1", dark: "#B28CFF" },
    brandFill: { light: "#F3ECFF", dark: "#2A1F3D" },
  },
  wide: { light: { brandFill: "#FFFFFF" }, dark: { brandFill: "#161616" } },
  typography: { "test-lg": { size: 19, lineHeight: 26 } },
  nativeTypography: { "test-dense": { size: 16.5, lineHeight: 22 } },
  radii: { pebble: 20 },
  sizes: { sidebar: 280, inset: { web: 24, native: 16 } },
  zIndex: { overlayLayer: 15 },
  contrast: [["brand", "bg.surface", 4.5]],
});

/** The product stylesheet a consumer imports after the core one. */
const webEntry = (delta: string): string => `${WEB_ENTRY}\n${delta}`;
const nativeEntry = (delta: string): string => `${NATIVE_ENTRY}\n${delta}`;

describe("extendTokens", () => {
  it("merges the extension over core and keeps it apart for the emitters", () => {
    expect(product.brands.meowl.colors.brand).toStrictEqual({ light: "#6B2DD1", dark: "#B28CFF" });
    expect(product.brands.meowl.colors["fg.default"]).toBe(core.brands.meowl.colors["fg.default"]);
    expect(product.brands.meowl.wide.light).toStrictEqual({
      ...core.brands.meowl.wide.light,
      brandFill: "#FFFFFF",
    });
    expect(product.contrast).toHaveLength(core.contrast.length + 1);
    expect(Object.keys(product.extension.colors)).toStrictEqual(["brand", "brandFill"]);
  });

  it("refuses to redefine a core key", () => {
    expect(() =>
      // @ts-expect-error -- a core key is `never` in an extension
      extendTokens(core, { colors: { "fg.default": { light: "#000000", dark: "#FFFFFF" } } }),
    ).toThrow("extension redefines core colors.fg.default");
  });

  it("refuses a wide overlay entry that is not an extension colour", () => {
    expect(() =>
      // @ts-expect-error -- a core colour is not one of the extension's own colours
      extendTokens(core, { wide: { light: { ink: "#000000" }, dark: {} } }),
    ).toThrow("extension wide.light.ink is not an extension colour");
    expect(() =>
      extendTokens(core, {
        colors: { brand: { light: "#6B2DD1", dark: "#B28CFF" } },
        // @ts-expect-error -- unknown names are not extension colours either
        wide: { light: { missing: "#000000" }, dark: {} },
      }),
    ).toThrow("extension wide.light.missing is not an extension colour");
  });

  it("refuses typography names that collide with colour names", () => {
    expect(() =>
      extendTokens(core, {
        colors: { brand: { light: "#6B2DD1", dark: "#B28CFF" } },
        typography: { brand: { size: 19, lineHeight: 26 } },
      }),
    ).toThrow('token name(s) "brand" exist in both');
    expect(() =>
      extendTokens(core, { nativeTypography: { ink: { size: 16, lineHeight: 22 } } }),
    ).toThrow('token name(s) "ink" exist in both');
  });

  it("checks the extension's contrast pairs and accents with the core ones", () => {
    expect(contrastViolations(product)).toStrictEqual([]);
    const weak = extendTokens(core, {
      colors: { faint: { light: "#EEEEEE", dark: "#222222" } },
      contrast: [["faint", "bg.surface", 4.5]],
    });
    expect(contrastViolations(weak)).toHaveLength(4);
    for (const emit of [emitModule, emitUniwindCss, emitTailwindCss]) {
      expect(() => emit(weak)).toThrow("faint/bg.surface");
    }
  });

  it("extends the class policy and the class registry", () => {
    const policy = classPolicy(product);
    expect(policy.semanticColorNames.has("brand-fill")).toBe(true);
    expect(policy.textSizes.has("test-lg")).toBe(true);
    expect(policy.exactClasses.has("rounded-pebble")).toBe(true);
    expect(policy.exactClasses.has("rounded-se-pebble")).toBe(true);
    expect(policy.exactClasses.has("shadow-popover")).toBe(true);
    expect(classRegistry(product, "extension")).toStrictEqual({
      typography: ["test-lg", "test-dense"],
      radii: ["pebble"],
      sizes: ["sidebar", "inset"],
      zIndex: ["overlay-layer"],
      shadows: [],
    });
  });
});

describe("extension stylesheets", () => {
  const webDelta = emitTailwindCss(product, "extension");
  const nativeDelta = emitUniwindCss(product, "extension");

  it("emit only the extension's entries", () => {
    expect(webDelta).toContain("--qntx-light-brand: #6B2DD1;");
    expect(webDelta).toContain("--color-brand-fill: var(--qntx-brand-fill);");
    expect(webDelta).not.toContain("--qntx-ink:");
    expect(webDelta).not.toContain("--color-*: initial;");
    expect(webDelta).not.toContain("font-family: var(--font-sans);");
    expect(webDelta).not.toContain("@custom-variant web");
    expect(nativeDelta).toContain("--color-brand: unset;");
    expect(nativeDelta).not.toContain("--color-ink: unset;");
    expect(nativeDelta).not.toContain("@variant android");
  });

  it("resolve the extension's utilities on web after the core stylesheet", async () => {
    const css = await utilities(webEntry(webDelta), [
      "bg-brand",
      "text-test-lg",
      "rounded-pebble",
      "w-sidebar",
      "p-inset",
      "z-overlay-layer",
      "shadow-popover",
      "bg-surface",
    ]);
    expect(css).toContain("--qntx-light-brand: #6B2DD1;");
    expect(css).toContain("--text-test-lg: calc(1.1875rem * var(--qntx-text-scale));");
    expect(css).toContain("border-radius: 20px;");
    expect(css).toContain("--spacing-sidebar: 280px;");
    expect(css).toContain("--spacing-inset: 24px;");
    expect(css).toContain("z-index: 15;");
    expect(css).toContain(".shadow-popover ");
    expect(css).toMatch(/@media \(min-width: 500px\) \{[^@]*--qntx-light-brand-fill: #FFFFFF;/);
    for (const cls of ["bg-brand", "text-test-lg", "rounded-pebble", "w-sidebar", "bg-surface"]) {
      expect(css).toContain(`.${cls} `);
    }
  });

  it("resolve the extension's utilities on native after the core stylesheet", async () => {
    const css = await utilities(nativeEntry(nativeDelta), [
      "bg-brand",
      "text-test-dense",
      "rounded-pebble",
      "p-inset",
    ]);
    expect(css).toContain("--text-test-dense: 16.5px;");
    expect(css).toContain("--spacing-inset: 16px;");
    for (const cls of ["bg-brand", "text-test-dense", "rounded-pebble", "p-inset"]) {
      expect(css).toContain(`.${cls} `);
    }
  });

  it("emit the extension's module with its class registry", () => {
    const module = emitModule(product, "extension");
    expect(module).toContain('"brand": "#6B2DD1"');
    expect(module).toContain("export const classes = {");
    expect(module).not.toContain('"ink"');
    expect(module).not.toContain("export const motion");
  });
});

const brand = {
  name: "orchid",
  neutralHue: 265,
  accentHue: 290,
  radii: { card: 18, block: 14, nested: 10 },
  materials: {
    glass: { light: "#FAFAFA", dark: "#222222" },
    glassHighlight: { light: "#FFFFFF", dark: "#111111" },
    shadows: {
      float: { light: "0 4px 16px black", dark: "0 4px 16px white" },
      popover: { light: "0 2px 8px black", dark: "0 2px 8px white" },
    },
  },
} as const;

it("emits a complete additional brand with its own accent, corners and materials", async () => {
  const custom = extendTokens(core, { brand });
  expect(contrastViolations(custom)).toStrictEqual([]);
  const web = emitTailwindCss(custom, "extension");
  const native = emitUniwindCss(custom, "extension");
  expect(web).toContain('[data-brand="orchid"]');
  expect(web).toContain("--qntx-light-shadow-float: 0 4px 16px black;");
  expect(web).toContain("--qntx-radius-card: 18px;");
  expect(web).not.toContain("[data-accent=");
  expect(native).toContain("@variant orchid-dark");
  expect(native).toContain("--color-glass: #222222;");
  expect(native).toContain("--shadow-popover: 0 2px 8px white;");
  expect(native).not.toContain("@variant qntx-dark");
  expect(emitModule(custom, "extension")).toContain('"orchid"');
  await expect(utilities(nativeEntry(native), ["bg-accent"])).resolves.toContain(".orchid-light");
  await expect(utilities(webEntry(web), ["bg-accent"])).resolves.toContain("--qntx-light-accent:");
});

it("rejects invalid brands, duplicate stems and unsupported settings", () => {
  expect(() => extendTokens(core, { brand: { ...brand, name: "meowl" } })).toThrow(
    "duplicate brand",
  );
  expect(() => extendTokens(core, { brand: { ...brand, accentHue: Number.NaN } })).toThrow("hue");
  expect(() =>
    extendTokens(core, { brand: { ...brand, radii: { ...brand.radii, block: -1 } } }),
  ).toThrow("radius");
  expect(() => extendTokens(core, { colors: { ink: brand.materials.glass } })).toThrow("redefines");
  // @ts-expect-error -- accents belong to brands
  expect(() => extendTokens(core, { accents: {} })).toThrow("unknown extension key");
});

it("prevents product utilities from overwriting component spacing or shared text", () => {
  expect(() => extendTokens(core, { sizes: { controlMd: 7 } })).toThrow("controlMd");
  expect(() =>
    extendTokens(core, { nativeTypography: { body: { size: 12, lineHeight: 16 } } }),
  ).toThrow("body");
  // @ts-expect-error -- a pair must use core or product roles
  const typo = extendTokens(core, { contrast: [["fg.defualt", "bg.canvas", 4.5]] });
  expect(() => emitModule(typo)).toThrow("unknown colour");
});

it("catches a broken wide contrast pair", () => {
  const weak = extendTokens(core, {
    colors: {
      mark: { light: "#000000", dark: "#FFFFFF" },
      tile: { light: "#FFFFFF", dark: "#000000" },
    },
    wide: { light: { tile: "#000000" }, dark: {} },
    contrast: [["mark", "tile", 4.5]],
  });
  expect(() => emitTailwindCss(weak)).toThrow("mark/tile");
});
