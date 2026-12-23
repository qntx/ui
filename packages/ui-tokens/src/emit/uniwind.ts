import { resolveTable } from "../derive";
import { white, black } from "../primitives";
import type { Tokens } from "../schema";
import {
  validate,
  baseThemeVars,
  block,
  breakpointVars,
  HEADER,
  indent,
  colorStem,
  motionVars,
  px,
  radiusUtilities,
  scales,
  radiusVars,
  spacingVars,
  textSizeVars,
  THEME_RESETS,
  THEMES,
  zUtilities,
} from "./shared";
import type { Scope } from "./shared";

// Native-only utilities: Uniwind resolves `hairlineWidth()` to a 1-device-pixel line. Web keeps
// plain `border-*` at 1px, so these are emitted into the Uniwind stylesheet only.
const HAIRLINE_UTILITIES = [
  "@utility border-hairline {\n  border-width: hairlineWidth();\n}",
  "@utility border-t-hairline {\n  border-top-width: hairlineWidth();\n}",
  "@utility border-b-hairline {\n  border-bottom-width: hairlineWidth();\n}",
  "@utility border-x-hairline {\n  border-inline-width: hairlineWidth();\n}",
  "@utility h-hairline {\n  height: hairlineWidth();\n}",
  "@utility w-hairline {\n  width: hairlineWidth();\n}",
];

/**
 * The Uniwind stylesheet. Themeable colours register as `unset` placeholders so Tailwind emits
 * their utilities, and Uniwind resolves them from the per-theme `@variant` values at runtime. The
 * consumer imports `tailwindcss` and `uniwind` itself, before this stylesheet.
 */
export function emitUniwindCss(tokens: Tokens, scope: Scope = "all"): string {
  validate(tokens);
  const t = scales(tokens, scope);
  const all = scope === "all";
  const colorKeys = Object.keys(t.colors);
  const variants: string[] = [];
  const custom: string[] = [];
  for (const brand of t.brands) {
    for (const theme of THEMES) {
      const name = brand.name === "meowl" ? theme : `${brand.name}-${theme}`;
      if (brand.full && name !== theme) {
        custom.push(`@custom-variant ${name} (&:where(.${name}, .${name} *));`);
      }
      const lines = [
        ...Object.entries(resolveTable(brand.colors, theme, "native")).map(
          ([key, value]) => `--color-${colorStem(key)}: ${value};`,
        ),
        ...Object.entries(brand.shadows).map(
          ([key, values]) => `--shadow-${key}: ${values[theme]};`,
        ),
        ...radiusVars(tokens, brand.radii, "native"),
      ];
      if (lines.length > 0) {
        variants.push(`    @variant ${name} {`, ...indent(lines, "      "), "    }");
      }
    }
  }
  if (all) {
    // Uniwind resolves platform @variants inside @layer theme — Android gets real families while
    // the @theme default (iOS) stands.
    variants.push(
      "    @variant android {",
      `      --font-sans: ${tokens.nativeFontFamily.sans.android};`,
      `      --font-mono: ${tokens.nativeFontFamily.mono.android};`,
      "    }",
    );
  }
  const themeVars = all
    ? [
        ...THEME_RESETS,
        "",
        // RN takes a single fontFamily — emit a real family, not the CSS fallback stack.
        `--font-sans: ${tokens.nativeFontFamily.sans.ios};`,
        `--font-mono: ${tokens.nativeFontFamily.mono.ios};`,
        ...baseThemeVars(tokens, "native"),
        ...textSizeVars(t.typography, px),
        ...textSizeVars(t.nativeTypography, px),
        ...breakpointVars(tokens),
        ...motionVars(tokens),
        ...spacingVars(t.sizes, "native"),
      ]
    : [
        ...textSizeVars(t.typography, px),
        ...textSizeVars(t.nativeTypography, px),
        ...spacingVars(t.sizes, "native"),
      ];
  // Register the themeable colours after the namespace reset so Tailwind emits colour utilities.
  const placeholders = [
    ...colorKeys.map((key) => `--color-${colorStem(key)}: unset;`),
    ...Object.keys(t.shadows).map((name) => `--shadow-${name}: unset;`),
    ...(all ? [`--color-white: ${white};`, `--color-black: ${black};`] : []),
  ];
  const zs = zUtilities(t.zIndex);
  const radii = radiusUtilities(tokens, t.radii, "native");
  return [
    `/* ${HEADER} */`,
    ...custom,
    ...block("@theme", indent(themeVars)),
    ...block("@theme", indent(placeholders)),
    ...(zs.length > 0 ? [...zs, ""] : []),
    ...(radii.length > 0 ? [...radii, ""] : []),
    ...(all ? [...HAIRLINE_UTILITIES, ""] : []),
    ...(variants.length > 0 ? ["@layer theme {", "  :root {", ...variants, "  }", "}", ""] : []),
  ].join("\n");
}
