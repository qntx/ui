import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { OUTPUTS } from "../scripts/gen";
import * as build from "../src/build";
import { resolveTable } from "../src/derive";
import { colorStem } from "../src/emit/shared";
import * as values from "../src/index";
import type { FontFallback } from "../src/schema";
import { declarations, NATIVE_ENTRY, utilities, WEB_ENTRY } from "./support";

const variantNames = {
  meowl: { light: "light", dark: "dark" },
  qntx: { light: "qntx-light", dark: "qntx-dark" },
};
function webValue(brand: string, theme: string, key: string, value: string): string {
  return brand === "meowl" && key === "accent.solid"
    ? `var(--qntx-choice-${theme}, ${value})`
    : value;
}

function qntxFontFallbacks(): FontFallback[] {
  const fallback = build.core.brands.qntx.fontFallback;
  if (fallback === undefined) {
    throw new Error("qntx font fallbacks are missing");
  }
  return Object.values(fallback);
}

describe("generated outputs", () => {
  it("resolves four combinations and preserves Meowl", async () => {
    const classes = [
      "rounded-control",
      "rounded-field",
      "rounded-card",
      "shadow-popover",
      "size-icon-button-md",
      "bg-base",
      "text-ink",
      "border-line",
      "bg-accent-soft-hover",
    ];
    const steps = [
      ["sm", 32, 12],
      ["md", 36, 16],
      ["lg", 44, 20],
    ] as const;
    for (const [name] of steps) {
      classes.push(`min-h-control-${name}`, `px-control-${name}`);
    }
    const web = await utilities(WEB_ENTRY, classes);
    const native = await utilities(NATIVE_ENTRY, classes);
    for (const css of [web, native]) {
      for (const cls of classes) {
        expect(declarations(css, cls)).not.toBe("");
      }
      for (const [name, height, padding] of steps) {
        expect(declarations(css, `min-h-control-${name}`)).toContain(
          `min-height: var(--min-height-control-${name})`,
        );
        expect(declarations(css, `px-control-${name}`)).toContain(
          `padding-inline: var(--spacing-control-${name})`,
        );
        expect(css).toContain(`--min-height-control-${name}: ${height}px;`);
        expect(css).toContain(`--spacing-control-${name}: ${padding}px;`);
      }
      expect(css).toContain(
        `--spacing-icon-button-md: ${build.core.iconButton.sizes.md.diameter}px;`,
      );
      expect(declarations(css, "rounded-control")).toContain("border-radius: 9999px;");
      expect(declarations(css, "rounded-field")).toContain("border-radius: 12px;");
      expect(declarations(css, "rounded-card")).toContain(
        "border-radius: var(--qntx-radius-card);",
      );
    }
    const nativeSource = build.emitUniwindCss(build.core);

    for (const fallback of qntxFontFallbacks()) {
      const sources = fallback.local.map((name) => `local("${name}")`).join(", ");
      expect(web).toContain(`font-family: "${fallback.family}";`);
      expect(web).toContain(`src: ${sources};`);
      expect(web).toContain(`size-adjust: ${fallback.sizeAdjust};`);
      expect(web).toContain(`ascent-override: ${fallback.ascentOverride};`);
      expect(web).toContain(`descent-override: ${fallback.descentOverride};`);
      expect(web).toContain(`line-gap-override: ${fallback.lineGapOverride};`);
    }
    expect(web).toContain(
      ":root:not([data-brand]), [data-brand] {\n  font-family: var(--font-sans);",
    );

    expect(values.brandNames).toStrictEqual(["meowl", "qntx"]);
    expect(values.themeNames).toStrictEqual(["light", "dark"]);
    const { colors, radii } = values;
    for (const brand of values.brandNames) {
      for (const theme of values.themeNames) {
        const roles = colors[brand][theme];
        const model = build.core.brands[brand];
        const selector = `[data-brand="${brand}"]`;
        const palette = web.split(selector)[1]?.split("}")[0];
        const variant = variantNames[brand][theme];
        const block = nativeSource.split(`@variant ${variant} {`)[1]?.split("}")[0];
        const resolved = resolveTable(model.colors, theme, "native");
        expect(palette).toContain(`--qntx-radius-card: ${radii[brand].card}px;`);
        expect(block).toContain(`--qntx-radius-card: ${radii[brand].card}px;`);
        expect(block).toContain(`--shadow-popover: ${model.shadows.popover[theme]};`);
        for (const [key, value] of Object.entries(roles)) {
          const stem = colorStem(key);
          const expected = webValue(brand, theme, key, value);
          expect(palette).toContain(`--qntx-${theme}-${stem}: ${expected};`);
          expect(web).toContain(`--qntx-${stem}: var(--qntx-${theme}-${stem});`);
          expect(block).toContain(`--color-${stem}: ${resolved[key]};`);
        }
        expect(Object.keys(roles).toSorted()).toStrictEqual(
          Object.keys(colors.meowl.light).toSorted(),
        );
        expect(roles["fg.default"]).toBe(roles.primary);
      }
    }
    expect(colors.meowl.light).toMatchObject({
      "bg.canvas": "#E7E7E7",
      "bg.surface": "#FFFFFF",
      "bg.subtle": "#F5F5F5",
      "border.subtle": "#EBEBEB",
      "fg.default": "#0A0A0A",
    });
    expect(colors.meowl.dark).toMatchObject({
      "bg.canvas": "#000000",
      "bg.surface": "#161616",
      "bg.subtle": "#1A1A1A",
      "border.subtle": "#2A2A2A",
      "fg.default": "#F3F5F7",
    });
    expect(colors.qntx.light["accent.solid"]).toBe(colors.qntx.light["fg.default"]);
    expect(colors.qntx.dark["accent.solid"]).toBe(colors.qntx.dark["fg.default"]);
    expect(native).toContain("--color-line: #D9D9D9;");
    expect(native).toContain("--color-line: #323233;");
    expect(radii.meowl).toMatchObject({ card: 36, block: 24, nested: 12 });
    expect(radii.qntx).toMatchObject({ card: 20, block: 12, nested: 8 });
  });

  it("exports exactly the runtime and generator values from E.4", () => {
    expect(Object.keys(values).toSorted()).toStrictEqual([
      "brandNames",
      "colors",
      "cornerRadiusFactor",
      "fontScale",
      "motion",
      "radii",
      "sizes",
      "themeNames",
      "typography",
    ]);
    expect(Object.keys(build).toSorted()).toStrictEqual([
      "classPolicy",
      "contrastViolations",
      "core",
      "emitModule",
      "emitTailwindCss",
      "emitUniwindCss",
      "extendTokens",
    ]);
  });

  it("rejects a missing role before emitting any format", () => {
    const { meowl, qntx } = build.core.brands;
    const broken = {
      ...build.core,
      brands: {
        meowl,
        qntx: { ...qntx, colors: { ...qntx.colors, glass: { light: "", dark: "#333333" } } },
      },
    };
    for (const emit of [build.emitModule, build.emitUniwindCss, build.emitTailwindCss]) {
      expect(() => emit(broken)).toThrow("missing qntx light role glass");
    }
  });

  it("rejects misspelled roles and primitive utility names", () => {
    const policy = build.classPolicy(build.core);
    // @ts-expect-error -- misspelled roles cannot reach a boot reader
    const typo: values.ColorRole = "bg.canavs";
    expect(typo in values.colors.meowl.light).toBe(false);
    for (const name of ["mono-1", "red-9", "[red]", "canavs", "bg-canvas"]) {
      expect(policy.semanticColorNames.has(name)).toBe(false);
    }
    for (const cls of ["rounded-surface", "shadow-overlay"]) {
      expect(policy.exactClasses.has(cls)).toBe(false);
    }
  });

  it.each(OUTPUTS.map(([name, emit]) => ({ name, emit })))(
    "$name matches the core tokens",
    ({ name, emit }) => {
      const committed = readFileSync(join(import.meta.dirname, "..", name), "utf8");
      expect(committed).toBe(emit());
    },
  );
});
