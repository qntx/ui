import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { OUTPUTS } from "../scripts/gen";
import * as build from "../src/build";
import type { FontFamily, FontFallback, ThemeTokens } from "../src/build";
import { resolveTable } from "../src/derive";
import { colorStem } from "../src/emit/shared";
import * as values from "../src/index";
import { declarations, NATIVE_ENTRY, utilities, WEB_ENTRY } from "./support";

function metricFallback(family: FontFamily): FontFallback {
  if (family.fallback === null) {
    throw new Error("the neutral font fallback is missing");
  }
  return family.fallback;
}

function themedWebValue(theme: string, key: string, value: string): string {
  if (key === "accent.solid") {
    return `var(--qntx-choice-${theme}, var(--qntx-${theme}-primary))`;
  }
  if (key === "accent.fg") {
    return `var(--qntx-choice-${theme}-fg, var(--qntx-${theme}-primary))`;
  }
  if (key === "accent.contrast") {
    return `var(--qntx-choice-${theme}-contrast, ${value})`;
  }
  return value;
}

describe("generated outputs", () => {
  it("resolves both appearances on web and native with the neutral defaults", async () => {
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
      expect(declarations(css, "rounded-control")).toContain("border-radius: 8px;");
      expect(declarations(css, "rounded-field")).toContain("border-radius: 8px;");
      expect(declarations(css, "rounded-card")).toContain(
        "border-radius: var(--qntx-radius-card);",
      );
    }

    for (const family of Object.values(build.core.theme.fontFamily)) {
      const fallback = metricFallback(family);
      const sources = fallback.local.map((name) => `local("${name}")`).join(", ");
      expect(web).toContain(`font-family: "${fallback.family}";`);
      expect(web).toContain(`src: ${sources};`);
      expect(web).toContain(`size-adjust: ${fallback.sizeAdjust};`);
      expect(web).toContain(`ascent-override: ${fallback.ascentOverride};`);
      expect(web).toContain(`descent-override: ${fallback.descentOverride};`);
      expect(web).toContain(`line-gap-override: ${fallback.lineGapOverride};`);
    }
    expect(build.emitTailwindCss(build.core)).toContain(
      ":root {\n  font-family: var(--font-sans);",
    );

    expect(values.themeNames).toStrictEqual(["light", "dark"]);
    expect(Object.keys(values.colors).toSorted()).toStrictEqual(["native", "web"]);
    const nativeSource = build.emitUniwindCss(build.core);
    for (const theme of values.themeNames) {
      const roles = values.colors.web[theme];
      expect(values.colors.native[theme]).toStrictEqual(roles);
      expect(Object.keys(roles).toSorted()).toStrictEqual(
        Object.keys(resolveTable(build.core.theme.colors, theme, "web")).toSorted(),
      );
      const block = nativeSource.split(`@variant ${theme} {`)[1]?.split("}")[0];
      expect(block).toContain("--qntx-radius-card: 12px;");
      expect(block).toContain(`--shadow-popover: ${build.core.theme.shadows.popover[theme]};`);
      for (const [key, value] of Object.entries(roles)) {
        const stem = colorStem(key);
        const themed = themedWebValue(theme, key, value);
        expect(web).toContain(`--qntx-${theme}-${stem}: ${themed};`);
        expect(web).toContain(`--qntx-${stem}: var(--qntx-${theme}-${stem});`);
        expect(block).toContain(`--color-${stem}: ${value};`);
      }
    }
    expect(values.colors.web.light).toMatchObject({
      "bg.canvas": "#F7F7F7",
      "bg.surface": "#FFFFFF",
      "bg.subtle": "#F2F2F2",
      "bg.raised": "#FFFFFF",
      "bg.muted": "#EDEDED",
      "border.default": "#737373",
      "fg.default": "#171717",
      "fg.secondary": "#404040",
      "fg.muted": "#555555",
      primary: "#171717",
      primaryHover: "#303030",
      onPrimary: "#FFFFFF",
      danger: "#931C24",
      gain: "#125729",
      warning: "#684200",
      "danger.solid": "#B4232B",
      "danger.border": "#B4232B",
      "focus.ring": "#404040",
    });
    expect(values.colors.web.dark).toMatchObject({
      "bg.canvas": "#111111",
      "bg.surface": "#171717",
      "bg.subtle": "#262626",
      "bg.raised": "#222222",
      "bg.muted": "#2C2C2C",
      "border.default": "#999999",
      "fg.default": "#F5F5F5",
      "fg.secondary": "#D6D6D6",
      "fg.muted": "#BDBDBD",
      primary: "#F5F5F5",
      primaryHover: "#DEDEDE",
      onPrimary: "#111111",
      danger: "#FFBABC",
      gain: "#9EE6AE",
      warning: "#FFDA91",
      "danger.solid": "#DE2F39",
      "danger.border": "#EC5D5E",
      "focus.ring": "#D6D6D6",
    });
    expect(values.radii).toMatchObject({ card: 12, block: 12, nested: 6, control: 8, field: 8 });
    expect(native).toContain("--color-line: rgba(0,0,0,0.06);");
    expect(native).toContain("--color-line: rgba(255,255,255,0.08);");
  });

  it("ships one neutral theme", () => {
    expect("brands" in build.core).toBe(false);
    expect(build.core.theme.wide).toStrictEqual({ light: {}, dark: {} });
    expect(build.core.theme.accents).toStrictEqual({});
    const exportedTheme: ThemeTokens = build.core.theme;
    expect(exportedTheme).toBe(build.core.theme);
    expect(values.themeNames).toStrictEqual(["light", "dark"]);
    expect("brandNames" in values).toBe(false);
    expect(build.emitTailwindCss(build.core)).not.toContain("data-brand");
    expect(build.emitUniwindCss(build.core)).not.toContain("qntx-light");
  });

  it("exports exactly the runtime and generator values", () => {
    expect(Object.keys(values).toSorted()).toStrictEqual([
      "accents",
      "breakpoints",
      "colors",
      "cornerRadiusFactor",
      "fontScale",
      "motion",
      "radii",
      "resolveAccent",
      "resolveAccentTokens",
      "sizes",
      "themeNames",
      "typography",
      "wide",
    ]);
    expect(Object.keys(build).toSorted()).toStrictEqual([
      "classPolicy",
      "contrastViolations",
      "core",
      "deriveAccentFg",
      "emitModule",
      "emitTailwindCss",
      "emitUniwindCss",
      "extendTokens",
    ]);
  });

  it("rejects a missing role before emitting any format", () => {
    const broken = {
      ...build.core,
      theme: {
        ...build.core.theme,
        colors: {
          ...build.core.theme.colors,
          glass: { light: "", dark: "#333333" },
        },
      },
    };
    for (const emit of [build.emitModule, build.emitUniwindCss, build.emitTailwindCss]) {
      expect(() => emit(broken)).toThrow("missing light role glass");
    }
  });

  it("rejects misspelled roles and primitive utility names", () => {
    const policy = build.classPolicy(build.core);
    // @ts-expect-error -- misspelled roles cannot reach a boot reader
    const typo: values.ColorRole = "bg.canavs";
    expect(typo in values.colors.web.light).toBe(false);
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
