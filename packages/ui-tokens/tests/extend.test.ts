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
  accents: { brand: { light: "#6B2DD1", dark: "#B28CFF" } },
  typography: { "test-lg": { size: 19, lineHeight: 26 } },
  nativeTypography: { "test-dense": { size: 16.5, lineHeight: 22 } },
  radii: { pebble: 20 },
  sizes: { sidebar: 280, inset: { web: 24, native: 16 } },
  zIndex: { overlayLayer: 15 },
  shadows: { lift: { light: "rgba(0,0,0,0.1) 0 4px 16px", dark: "transparent 0 0 0" } },
  contrast: [["brand", "card", 4.5]],
});

/** The product stylesheet a consumer imports after the core one. */
const webEntry = (delta: string): string => `${WEB_ENTRY}\n${delta}`;
const nativeEntry = (delta: string): string => `${NATIVE_ENTRY}\n${delta}`;

describe("extendTokens", () => {
  it("merges the extension over core and keeps it apart for the emitters", () => {
    expect(product.colors.brand).toStrictEqual({ light: "#6B2DD1", dark: "#B28CFF" });
    expect(product.colors.ink).toBe(core.colors.ink);
    expect(product.wide.light).toStrictEqual({ ...core.wide.light, brandFill: "#FFFFFF" });
    expect(product.contrast).toHaveLength(core.contrast.length + 1);
    expect(Object.keys(product.extension.colors)).toStrictEqual(["brand", "brandFill"]);
  });

  it("refuses to redefine a core key", () => {
    expect(() =>
      // @ts-expect-error -- a core key is `never` in an extension
      extendTokens(core, { colors: { ink: { light: "#000000", dark: "#FFFFFF" } } }),
    ).toThrow("extension redefines core colors.ink");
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
      contrast: [["faint", "card", 4.5]],
    });
    expect(contrastViolations(weak)).toHaveLength(2);
  });

  it("extends the class policy and the class registry", () => {
    const policy = classPolicy(product);
    expect(policy.semanticColorNames.has("brand-fill")).toBe(true);
    expect(policy.textSizes.has("test-lg")).toBe(true);
    expect(policy.exactClasses.has("rounded-pebble")).toBe(true);
    expect(policy.exactClasses.has("rounded-se-pebble")).toBe(true);
    expect(policy.exactClasses.has("shadow-lift")).toBe(true);
    expect(classRegistry(product, "extension")).toStrictEqual({
      typography: ["test-lg", "test-dense"],
      radii: ["pebble"],
      sizes: ["sidebar", "inset"],
      zIndex: ["overlay-layer"],
      shadows: ["lift"],
    });
  });
});

describe("extension stylesheets", () => {
  const webDelta = emitTailwindCss(product, "extension");
  const nativeDelta = emitUniwindCss(product, "extension");

  it("emit only the extension's entries", () => {
    expect(webDelta).toContain("--qntx-brand: #6B2DD1;");
    expect(webDelta).toContain("--color-brand-fill: var(--qntx-brand-fill);");
    expect(webDelta).not.toContain("--qntx-ink:");
    expect(webDelta).not.toContain("--color-*: initial;");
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
      "shadow-lift",
      "bg-surface",
    ]);
    expect(css).toContain("--qntx-brand: #6B2DD1;");
    expect(css).toContain("--text-test-lg: calc(1.1875rem * var(--qntx-text-scale));");
    expect(css).toContain("border-radius: 20px;");
    expect(css).toContain("--spacing-sidebar: 280px;");
    expect(css).toContain("--spacing-inset: 24px;");
    expect(css).toContain("z-index: 15;");
    expect(css).toContain("--qntx-shadow-lift: rgba(0,0,0,0.1) 0 4px 16px;");
    expect(css).toContain('[data-accent="brand"]');
    expect(css).toMatch(/@media \(min-width: 500px\) \{[^@]*--qntx-brand-fill: #FFFFFF;/);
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
