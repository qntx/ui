import { describe, expect, it } from "vite-plus/test";

import { classPolicy } from "../src/class-policy";
import { contrastViolations } from "../src/contrast";
import { core } from "../src/core";
import { classRegistry, emitModule } from "../src/emit/module";
import { emitTailwindCss } from "../src/emit/tailwind";
import { emitUniwindCss } from "../src/emit/uniwind";
import { extendTokens } from "../src/extend";
import type { ThemeTokens, Tokens } from "../src/schema";
import { customTheme } from "./custom-theme";
import { declarations, NATIVE_ENTRY, utilities, WEB_ENTRY } from "./support";

const product = extendTokens(core, {
  colors: {
    market: { light: "#6B2DD1", dark: "#B28CFF" },
    marketFill: { light: "#F3ECFF", dark: "#2A1F3D" },
  },
  wide: { light: { marketFill: "#FFFFFF" }, dark: { marketFill: "#161616" } },
  typography: { "test-lg": { size: 19, lineHeight: 26 } },
  nativeTypography: { "test-dense": { size: 16.5, lineHeight: 22 } },
  radii: { pebble: 20 },
  sizes: { sidebar: 280, inset: { web: 24, native: 16 } },
  zIndex: { overlayLayer: 15 },
  contrast: [["market", "bg.surface", 4.5]],
});

const themedProduct = extendTokens(core, {
  theme: customTheme,
  colors: {
    product: { light: "#5936B8", dark: "#C7B8FF" },
    productFill: { light: "#F0EAFF", dark: "#241647" },
  },
  wide: { light: { productFill: "#FFFFFF" }, dark: { productFill: "#171717" } },
  radii: { pebble: 20 },
  contrast: [["product", "productFill", 4.5]],
});

const missingThemeTables = [
  ["colors", (({ colors: _colors, ...theme }) => theme)(customTheme)],
  ["wide", (({ wide: _wide, ...theme }) => theme)(customTheme)],
  ["accents", (({ accents: _accents, ...theme }) => theme)(customTheme)],
  ["radii", (({ radii: _radii, ...theme }) => theme)(customTheme)],
  ["shadows", (({ shadows: _shadows, ...theme }) => theme)(customTheme)],
  ["fontFamily", (({ fontFamily: _fontFamily, ...theme }) => theme)(customTheme)],
  ["nativeFontFamily", (({ nativeFontFamily: _nativeFontFamily, ...theme }) => theme)(customTheme)],
] as const;

const missingThemeKeys = [
  [
    "missing dark role bg.canvas",
    {
      ...customTheme,
      colors: {
        ...customTheme.colors,
        "bg.canvas": { light: customTheme.colors["bg.canvas"].light },
      },
    },
  ],
  [
    "missing wide.dark",
    { ...customTheme, wide: (({ dark: _dark, ...wide }) => wide)(customTheme.wide) },
  ],
  [
    "missing accents.copper.dark",
    { ...customTheme, accents: { copper: { light: customTheme.accents.copper.light } } },
  ],
  [
    "missing radii.card",
    { ...customTheme, radii: (({ card: _card, ...radii }) => radii)(customTheme.radii) },
  ],
  [
    "missing shadows.popover",
    {
      ...customTheme,
      shadows: (({ popover: _popover, ...shadows }) => shadows)(customTheme.shadows),
    },
  ],
  [
    "missing fontFamily.mono.stack",
    {
      ...customTheme,
      fontFamily: (({ mono: _mono, ...fontFamily }) => fontFamily)(customTheme.fontFamily),
    },
  ],
] as const;

/** The product stylesheet a consumer imports after the core one. */
const webEntry = (delta: string): string => `${WEB_ENTRY}\n${delta}`;
const nativeEntry = (delta: string): string => `${NATIVE_ENTRY}\n${delta}`;

describe("extendTokens", () => {
  it("merges additive keys over the selected theme and keeps them apart for emitters", () => {
    expect(product.theme.colors.market).toStrictEqual({ light: "#6B2DD1", dark: "#B28CFF" });
    expect(product.theme.colors["fg.default"]).toBe(core.theme.colors["fg.default"]);
    expect(product.theme.wide.light).toStrictEqual({ marketFill: "#FFFFFF" });
    expect(product.contrast).toHaveLength(core.contrast.length + 1);
    expect(Object.keys(product.extension.colors)).toStrictEqual(["market", "marketFill"]);
  });

  it("accepts additive keys beside a theme typed as ThemeTokens", () => {
    const extendAnnotated = (theme: ThemeTokens) =>
      extendTokens(core, {
        theme,
        colors: { product: { light: "#5936B8", dark: "#C7B8FF" } },
        radii: { pebble: 20 },
      });
    const annotated = extendAnnotated(core.theme);
    expect(annotated.theme.colors.product).toStrictEqual({ light: "#5936B8", dark: "#C7B8FF" });
    expect(annotated.theme.radii.pebble).toBe(20);
  });

  it("rejects incomplete themes and duplicate additions", () => {
    // @ts-expect-error -- a theme is complete token data, not a partial patch
    expect(() => extendTokens(core, { theme: { colors: {} } })).toThrow("missing");
    expect(() =>
      // @ts-expect-error -- a selected theme role cannot be re-added as a product colour
      extendTokens(core, { colors: { "fg.default": { light: "#000000", dark: "#FFFFFF" } } }),
    ).toThrow("extension redefines theme colors.fg.default");
    expect(() =>
      // @ts-expect-error -- a selected theme radius cannot be re-added either
      extendTokens(core, { radii: { card: 20 } }),
    ).toThrow("extension redefines theme radii.card");

    const missingFallback = {
      ...customTheme,
      fontFamily: {
        ...customTheme.fontFamily,
        sans: { stack: "system-ui, sans-serif" },
      },
    };
    expect(() =>
      // @ts-expect-error -- both fontFamily keys are required even when fallback is null
      extendTokens(core, { theme: missingFallback }),
    ).toThrow("missing fontFamily.sans.fallback");

    const malformedSplit = {
      ...customTheme,
      colors: {
        ...customTheme.colors,
        "bg.canvas": { light: { web: "#FFFFFF" }, dark: "#111111" },
      },
    };
    expect(() =>
      // @ts-expect-error -- a platform split must supply web and native
      extendTokens(core, { theme: malformedSplit }),
    ).toThrow("malformed platform split colors.bg.canvas.light");

    for (const [table, broken] of missingThemeTables) {
      expect(() =>
        // @ts-expect-error -- each complete theme table is required
        extendTokens(core, { theme: broken }),
      ).toThrow(`missing theme.${table}`);
    }

    for (const [message, broken] of missingThemeKeys) {
      expect(() =>
        // @ts-expect-error -- every required key is present in both appearances
        extendTokens(core, { theme: broken }),
      ).toThrow(message);
    }
  });

  it("rejects missing individual theme fields before any output", () => {
    const missingStack = {
      ...customTheme,
      fontFamily: {
        ...customTheme.fontFamily,
        sans: { fallback: null },
      },
    };
    const fallback = { ...(core.theme.fontFamily.sans.fallback as object) } as Record<
      string,
      unknown
    >;
    delete fallback["sizeAdjust"];
    const missingFallbackField = {
      ...customTheme,
      fontFamily: {
        ...customTheme.fontFamily,
        sans: { ...core.theme.fontFamily.sans, fallback },
      },
    };
    const missingShadowDark = {
      ...customTheme,
      shadows: {
        ...customTheme.shadows,
        sheet: { light: "rgba(0,0,0,0.2) 0 1px 2px" },
      },
    };
    for (const [message, theme] of [
      ["missing fontFamily.sans.stack", missingStack],
      ["malformed fontFamily.sans.fallback.sizeAdjust", missingFallbackField],
      ["missing shadows.sheet.dark", missingShadowDark],
    ] as const) {
      expect(() =>
        // @ts-expect-error -- malformed runtime input must not reach generation
        extendTokens(core, { theme }),
      ).toThrow(message);
      const tokens = { ...core, theme };
      for (const emit of [emitModule, emitUniwindCss, emitTailwindCss]) {
        // @ts-expect-error -- malformed runtime input must not reach output either
        expect(() => emit(tokens)).toThrow(message);
      }
    }
  });

  it("refuses a wide overlay entry that is not an extension colour", () => {
    expect(() =>
      // @ts-expect-error -- a theme colour is not one of the extension's own colours
      extendTokens(core, { wide: { light: { ink: "#000000" }, dark: {} } }),
    ).toThrow("extension wide.light.ink is not an extension colour");
    expect(() =>
      extendTokens(core, {
        colors: { market: { light: "#6B2DD1", dark: "#B28CFF" } },
        // @ts-expect-error -- unknown names are not extension colours either
        wide: { light: { missing: "#000000" }, dark: {} },
      }),
    ).toThrow("extension wide.light.missing is not an extension colour");
  });

  it("rejects collisions with emitted bindings", () => {
    for (const key of [
      "shadow.popover",
      "white",
      "black",
      "radius.card",
      "squircle.card",
      "text.scale",
      "choice.light",
      "light.primary",
      "dark.card",
      "light.shadow.float",
    ] as const) {
      const colors = {
        ...customTheme.colors,
        [key]: { light: "#123456", dark: "#654321" },
      };
      const theme = { ...customTheme, colors };
      expect(() => extendTokens(core, { theme })).toThrow(`reserved colour utility ${key}`);
      expect(() =>
        extendTokens(core, { colors: { [key]: { light: "#123456", dark: "#654321" } } }),
      ).toThrow(`reserved colour utility ${key}`);
      const tokens = { ...core, theme };
      for (const scope of ["all", "extension"] as const) {
        for (const emit of [emitModule, emitTailwindCss, emitUniwindCss]) {
          expect(() => emit(tokens, scope)).toThrow(`reserved colour utility ${key}`);
        }
      }
    }
  });

  it("refuses typography names that collide with colour names", () => {
    expect(() =>
      extendTokens(core, {
        colors: { market: { light: "#6B2DD1", dark: "#B28CFF" } },
        typography: { market: { size: 19, lineHeight: 26 } },
      }),
    ).toThrow('token name(s) "market" exist in both');
    expect(() =>
      extendTokens(core, { nativeTypography: { ink: { size: 16, lineHeight: 22 } } }),
    ).toThrow('token name(s) "ink" exist in both');
  });

  it("checks the extension's contrast pairs and accents with the selected theme", () => {
    expect(contrastViolations(product)).toStrictEqual([]);
    expect(contrastViolations(themedProduct)).toStrictEqual([]);
    const weak = extendTokens(core, {
      colors: { faint: { light: "#EEEEEE", dark: "#222222" } },
      contrast: [["faint", "bg.surface", 4.5]],
    });
    expect(contrastViolations(weak)).toHaveLength(4);
    for (const emit of [emitModule, emitUniwindCss, emitTailwindCss]) {
      expect(() => emit(weak)).toThrow("faint/bg.surface");
    }
  });

  it("extends the class policy and the additive class registry", () => {
    const policy = classPolicy(product);
    expect(policy.semanticColorNames.has("market-fill")).toBe(true);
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

  it("replaces the complete theme while product keys stay additive", () => {
    expect(themedProduct.theme.colors["bg.canvas"].light).toStrictEqual({
      web: "#F7F4EE",
      native: "#F5F1EA",
    });
    expect(themedProduct.theme.radii.card).toBe(18);
    expect(themedProduct.theme.fontFamily.sans).toStrictEqual({
      stack: "system-ui, sans-serif",
      fallback: null,
    });
    expect(themedProduct.theme.accents.copper).toStrictEqual({
      light: "#8A4B16",
      dark: "#F2A35E",
    });
    expect(themedProduct.theme.wide.light["bg.canvas"]).toBe("#FFFFFF");
    expect(themedProduct.theme.colors.product).toStrictEqual({
      light: "#5936B8",
      dark: "#C7B8FF",
    });
    expect(Object.keys(themedProduct.extension.colors)).toStrictEqual(["product", "productFill"]);
  });
});

describe("radius utility names", () => {
  const tokens = extendTokens(core, { radii: { "product.card": 18, productInset: 7 } });
  const classes = ["rounded-product-card", "rounded-se-product-inset"];

  it("registers the normalized names while preserving JS keys", () => {
    for (const key of ["product.card", "productCard", "product-card"]) {
      const extension = extendTokens(core, { radii: { [key]: 18 } });
      expect(classRegistry(extension, "extension").radii).toStrictEqual(["product-card"]);
      const policy = classPolicy(extension);
      for (const side of ["", "t-", "b-", "s-", "e-", "ss-", "se-", "es-", "ee-"]) {
        expect(policy.exactClasses.has(`rounded-${side}product-card`)).toBe(true);
      }
      expect(emitModule(extension, "extension")).toContain(`"${key}": 18`);
    }
  });

  it.each([
    { platform: "web", entry: webEntry, emit: emitTailwindCss },
    { platform: "native", entry: nativeEntry, emit: emitUniwindCss },
  ])("compiles dotted and camel-case radii on $platform", async ({ entry, emit }) => {
    const css = await utilities(entry(emit(tokens, "extension")), classes);
    expect(declarations(css, "rounded-product-card")).toContain("border-radius: 18px;");
    expect(declarations(css, "rounded-se-product-inset")).toContain(
      "border-start-end-radius: 7px;",
    );
  });
});

describe("final utility names", () => {
  const scopes = [
    ["all", '@import "tailwindcss";', '@import "tailwindcss"; @import "uniwind";'],
    ["extension", WEB_ENTRY, NATIVE_ENTRY],
  ] as const;
  const spellings = (prefix: string) => [`${prefix}.card`, `${prefix}Card`, `${prefix}-card`];

  function rejectsBeforeOutput(tokens: Tokens, error: string) {
    for (const [scope] of scopes) {
      for (const emit of [emitModule, emitTailwindCss, emitUniwindCss]) {
        expect(() => emit(tokens, scope)).toThrow(error);
      }
    }
  }

  it("rejects ambiguous radius utilities", () => {
    const logical = ["t", "b", "s", "e", "ss", "se", "es", "ee"];
    const physical = ["l", "r", "tl", "tr", "bl", "br"];
    const conflicts = new Map([["none", "Tailwind at rounded-none"]]);
    for (const side of logical) {
      for (const key of spellings(side)) {
        conflicts.set(key, `card at rounded-${side}-card`);
      }
    }
    for (const side of [...logical, ...physical]) {
      for (const key of [`${side}.none`, `${side}None`, `${side}-none`]) {
        conflicts.set(key, `Tailwind at rounded-${side}-none`);
      }
    }
    for (const side of physical) {
      conflicts.set(`${side}.full`, `Tailwind at rounded-${side}-full`);
    }
    for (const [key, conflict] of conflicts) {
      const radii = { [key]: 18 };
      const error = `${key} conflicts with ${conflict}`;
      expect(() => extendTokens(core, { radii })).toThrow(error);
      const additive = { ...core.theme, radii: { ...core.theme.radii, ...radii } };
      rejectsBeforeOutput({ ...core, theme: additive, extension: { radii } }, error);
      const theme = { ...customTheme, radii: { ...customTheme.radii, ...radii } };
      expect(() => extendTokens(core, { theme })).toThrow(error);
      rejectsBeforeOutput({ ...core, theme }, error);
    }
  });

  it("rejects compiler-owned shadow utilities", () => {
    for (const key of ["none", "inherit", "initial"]) {
      const theme = {
        ...core.theme,
        shadows: { ...core.theme.shadows, [key]: core.theme.shadows.popover },
      };
      const error = `${key} conflicts with Tailwind at shadow-${key}`;
      expect(() => extendTokens(core, { theme })).toThrow(error);
      rejectsBeforeOutput({ ...core, theme }, error);
    }
  });

  it("keeps compiler utilities intact alongside distinct names", async () => {
    const theme = {
      ...core.theme,
      shadows: { ...core.theme.shadows, "product.none": core.theme.shadows.popover },
    };
    const tokens = extendTokens(core, { theme, radii: { "product.none": 18 } });
    const expected = {
      "rounded-none": "border-radius: 0;",
      "rounded-se-none": "border-start-end-radius: 0;",
      "rounded-l-full": "border-top-left-radius: calc(infinity * 1px);",
      "rounded-product-none": "border-radius: 18px;",
      "shadow-none": "--tw-shadow: 0 0 #0000;",
      "shadow-inherit": "--tw-shadow-color: inherit;",
      "shadow-initial": "--tw-shadow-color: initial;",
      "shadow-product-none": "box-shadow:",
    };
    const classes = Object.keys(expected);
    for (const [scope, web, native] of scopes) {
      const webCss = await utilities(`${web}\n${emitTailwindCss(tokens, scope)}`, classes);
      const nativeCss = await utilities(`${native}\n${emitUniwindCss(tokens, scope)}`, classes);
      for (const [cls, declaration] of Object.entries(expected)) {
        expect(declarations(webCss, cls)).toContain(declaration);
        expect(declarations(nativeCss, cls)).toContain(declaration);
      }
    }
  });

  it("reports the binding shared by a replacement and addition", () => {
    const theme = { ...customTheme, radii: { ...customTheme.radii, "product.card": 18 } };
    expect(() => extendTokens(core, { theme, radii: { productCard: 7 } })).toThrow(
      "radii.productCard at rounded-product-card",
    );
    expect(() => extendTokens(core, { theme, radii: { "se.product.card": 7 } })).toThrow(
      "se.product.card conflicts with product.card at rounded-se-product-card",
    );
  });

  it("rejects duplicate normalized shadow bindings", () => {
    const keys = spellings("product");
    for (const [index, first] of keys.entries()) {
      for (const second of keys.slice(index + 1)) {
        const shadows = {
          ...customTheme.shadows,
          [first]: customTheme.shadows.float,
          [second]: customTheme.shadows.popover,
        };
        const theme = { ...customTheme, shadows };
        const error = `${second} conflicts with ${first} at shadow-product-card`;
        expect(() => extendTokens(core, { theme })).toThrow(error);
        rejectsBeforeOutput({ ...core, theme }, error);
      }
    }
  });

  it("compiles normalized replacement shadows", async () => {
    const shadow = customTheme.shadows.popover;
    for (const key of spellings("product")) {
      const theme = { ...customTheme, shadows: { ...customTheme.shadows, [key]: shadow } };
      const tokens = extendTokens(core, { theme, radii: { "se.tile": 18 } });
      expect(tokens.theme.shadows[key]).toStrictEqual(shadow);
      const classes = ["shadow-product-card", "rounded-se-tile"];
      const policy = classPolicy(tokens);
      for (const cls of classes) {
        expect(policy.exactClasses.has(cls)).toBe(true);
      }
      for (const [scope, web, native] of scopes) {
        const webCss = await utilities(`${web}\n${emitTailwindCss(tokens, scope)}`, classes);
        const nativeCss = await utilities(`${native}\n${emitUniwindCss(tokens, scope)}`, classes);
        for (const css of [webCss, nativeCss]) {
          expect(declarations(css, "rounded-se-tile")).toContain("border-radius: 18px;");
          expect(declarations(css, "shadow-product-card")).toContain("box-shadow:");
        }
        expect(declarations(webCss, "shadow-product-card")).toContain(
          "--tw-shadow: var(--qntx-shadow-product-card);",
        );
        for (const name of ["light", "dark"] as const) {
          expect(webCss).toContain(`--qntx-${name}-shadow-product-card: ${shadow[name]};`);
          expect(nativeCss).toContain(`--shadow-product-card: ${shadow[name]};`);
        }
        const registry = classRegistry(tokens, scope);
        expect(registry.shadows).toStrictEqual(["float", "popover", "product-card"]);
        expect(registry.radii).toContain("se-tile");
        expect(emitModule(tokens, scope)).toContain('"se.tile": 18');
      }
    }
  });
});

describe("extension stylesheets", () => {
  const webDelta = emitTailwindCss(product, "extension");
  const nativeDelta = emitUniwindCss(product, "extension");

  it("emit only additive entries when no theme is supplied", () => {
    expect(webDelta).toContain("--qntx-light-market: #6B2DD1;");
    expect(webDelta).toContain("--color-market-fill: var(--qntx-market-fill);");
    expect(webDelta).not.toContain("--qntx-ink:");
    expect(webDelta).not.toContain("--color-*: initial;");
    expect(webDelta).not.toContain("font-family: var(--font-sans);");
    expect(webDelta).not.toContain("@custom-variant web");
    expect(nativeDelta).toContain("--color-market: unset;");
    expect(nativeDelta).not.toContain("--color-ink: unset;");
    expect(nativeDelta).not.toContain("@variant android");
  });

  it("resolve the extension's utilities on web after the core stylesheet", async () => {
    const css = await utilities(webEntry(webDelta), [
      "bg-market",
      "text-test-lg",
      "rounded-pebble",
      "w-sidebar",
      "p-inset",
      "z-overlay-layer",
      "shadow-popover",
      "bg-surface",
    ]);
    expect(css).toContain("--qntx-light-market: #6B2DD1;");
    expect(css).toContain("--text-test-lg: calc(1.1875rem * var(--qntx-text-scale));");
    expect(css).toContain("border-radius: 20px;");
    expect(css).toContain("--spacing-sidebar: 280px;");
    expect(css).toContain("--spacing-inset: 24px;");
    expect(css).toContain("z-index: 15;");
    expect(css).toContain(".shadow-popover ");
    expect(css).toMatch(/@media \(min-width: 500px\) \{[^@]*--qntx-light-market-fill: #FFFFFF;/);
    for (const cls of ["bg-market", "text-test-lg", "rounded-pebble", "w-sidebar", "bg-surface"]) {
      expect(css).toContain(`.${cls} `);
    }
  });

  it("resolve the extension's utilities on native after the core stylesheet", async () => {
    const css = await utilities(nativeEntry(nativeDelta), [
      "bg-market",
      "text-test-dense",
      "rounded-pebble",
      "p-inset",
    ]);
    expect(css).toContain("--text-test-dense: 16.5px;");
    expect(css).toContain("--spacing-inset: 16px;");
    for (const cls of ["bg-market", "text-test-dense", "rounded-pebble", "p-inset"]) {
      expect(css).toContain(`.${cls} `);
    }
  });

  it("emit the extension's module with its class registry", () => {
    const module = emitModule(product, "extension");
    expect(module).toContain('"market": "#6B2DD1"');
    expect(module).toContain("export const classes = {");
    expect(module).not.toContain('"ink"');
    expect(module).not.toContain("export const motion");
  });
});

describe("active accent output", () => {
  it("falls back to the applicable primary instead of the static accent role", () => {
    const theme = {
      ...customTheme,
      colors: {
        ...customTheme.colors,
        primary: { light: "#5936B8", dark: "#C7B8FF" },
      },
      wide: {
        light: { ...customTheme.wide.light, primary: "#331F66" },
        dark: { ...customTheme.wide.dark, primary: "#DCD2FF" },
      },
    };
    const tokens = extendTokens(core, { theme });
    for (const scope of ["all", "extension"] as const) {
      const css = emitTailwindCss(tokens, scope);
      expect(css).toContain(
        "--qntx-light-accent: var(--qntx-choice-light, var(--qntx-light-primary));",
      );
      expect(css).toContain(
        "--qntx-dark-accent: var(--qntx-choice-dark, var(--qntx-dark-primary));",
      );
      expect(css).toMatch(/@media \(min-width: 500px\) \{[^@]*--qntx-light-primary: #331F66;/);
    }
  });

  it("rejects a wide override of the dynamic accent slot", () => {
    const theme = {
      ...customTheme,
      wide: {
        light: { ...customTheme.wide.light, "accent.solid": "#5936B8" },
        dark: customTheme.wide.dark,
      },
    };
    expect(() => extendTokens(core, { theme })).toThrow(
      "wide light.accent.solid is not static; override primary",
    );
  });
});

describe("replacement theme outputs", () => {
  const webDelta = emitTailwindCss(themedProduct, "extension");
  const nativeDelta = emitUniwindCss(themedProduct, "extension");
  const module = emitModule(themedProduct, "extension");

  it("emit the complete replacement theme after core, plus the additive keys", () => {
    expect(webDelta).toContain("--qntx-light-base: #F7F4EE;");
    expect(webDelta).toContain("--qntx-dark-base: #101614;");
    expect(webDelta).toContain("--font-sans: system-ui, sans-serif;");
    expect(webDelta).toContain("--qntx-radius-card: 18px;");
    expect(webDelta).toContain('[data-accent="copper"]');
    expect(webDelta).toContain("--qntx-light-product: #5936B8;");
    expect(webDelta).toMatch(/@media \(min-width: 500px\) \{[^@]*--qntx-light-base: #FFFFFF;/);
    expect(webDelta).toMatch(
      /@media \(min-width: 500px\) \{[^@]*--qntx-light-product-fill: #FFFFFF;/,
    );

    expect(nativeDelta).toContain("--color-base: #F5F1EA;");
    expect(nativeDelta).toContain("--color-base: #0D120F;");
    expect(nativeDelta).not.toContain("#F7F4EE");
    expect(nativeDelta).toContain("--color-product: #C7B8FF;");
    expect(nativeDelta).toContain("--qntx-radius-card: 18px;");
    expect(nativeDelta).toContain("--font-sans: Helvetica Neue;");
    expect(nativeDelta).toContain("--font-sans: sans-serif-medium;");
    expect(nativeDelta).toContain("--font-mono: Courier;");
    const nativeAll = emitUniwindCss(themedProduct, "all");
    expect(nativeAll).toContain("--font-sans: Helvetica Neue;");
    expect(nativeAll).toContain("--font-sans: sans-serif-medium;");

    expect(module).toContain('"bg.canvas": "#F7F4EE"');
    expect(module).toContain('"bg.canvas": "#F5F1EA"');
    expect(module).toContain('"card": 18');
    expect(module).toContain('"copper"');
    expect(module).toContain('"bg.canvas": "#FFFFFF"');
    expect(module).toContain('"productFill": "#171717"');
    expect(module).toContain('"sm": 500');
    expect(module).toContain("export const classes = {");
  });

  it("resolve the replacement and product utilities on both platforms", async () => {
    const web = await utilities(webEntry(webDelta), [
      "bg-base",
      "bg-product-fill",
      "text-product",
      "rounded-card",
      "rounded-pebble",
    ]);
    for (const cls of [
      "bg-base",
      "bg-product-fill",
      "text-product",
      "rounded-card",
      "rounded-pebble",
    ]) {
      expect(web).toContain(`.${cls} `);
    }
    const native = await utilities(nativeEntry(nativeDelta), [
      "bg-base",
      "bg-product-fill",
      "text-product",
      "rounded-card",
      "rounded-pebble",
    ]);
    for (const cls of [
      "bg-base",
      "bg-product-fill",
      "text-product",
      "rounded-card",
      "rounded-pebble",
    ]) {
      expect(native).toContain(`.${cls} `);
    }
  });
});

it("rejects removed brand settings, invalid names and unsupported extension keys", () => {
  expect(() =>
    // @ts-expect-error -- the brand registry and derivation entry point are removed
    extendTokens(core, { brand: { name: "orchid" } }),
  ).toThrow("unknown extension key brand");
  // @ts-expect-error -- accents are part of the complete theme, not an additive table
  expect(() => extendTokens(core, { accents: {} })).toThrow("unknown extension key");
  expect(() =>
    extendTokens(core, { colors: { "bad key": { light: "#000000", dark: "#FFFFFF" } } }),
  ).toThrow("invalid token name");
});

it("prevents product utilities from overwriting component spacing or shared text", () => {
  expect(() => extendTokens(core, { sizes: { controlMd: 7 } })).toThrow("controlMd");
  expect(() =>
    extendTokens(core, { nativeTypography: { body: { size: 12, lineHeight: 16 } } }),
  ).toThrow("body");
  // @ts-expect-error -- a pair must use theme or product roles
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

describe("structured accent validation", () => {
  it("rejects malformed structured accent entries before output", () => {
    const cases: ReadonlyArray<readonly [string, unknown]> = [
      ["missing accents.cobalt.dark.solid", { solid: "" }],
      ["invalid accents.cobalt.dark.fg", { solid: "#2C67EC", fg: "not-a-color" }],
      ["invalid accents.cobalt.dark.contrast", { solid: "#2C67EC", contrast: "not-a-color" }],
      ["unknown accents.cobalt.dark key extra", { solid: "#2C67EC", extra: "#FFFFFF" }],
    ];
    for (const [message, badDark] of cases) {
      const theme = {
        ...customTheme,
        accents: {
          cobalt: {
            light: { solid: "#1F62F0", contrast: "#FFFFFF" },
            dark: badDark,
          },
        },
      };
      expect(() =>
        // @ts-expect-error -- malformed runtime accent input must fail validation
        extendTokens(core, { theme }),
      ).toThrow(message);
    }
  });
});
