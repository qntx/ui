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
  shadowStem,
  motionVars,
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
 * their utilities, and Uniwind resolves them from the light/dark `@variant` values at runtime. The
 * consumer imports `tailwindcss` and `uniwind` itself, before this stylesheet.
 */
export function emitUniwindCss(tokens: Tokens, scope: Scope = "all"): string {
  validate(tokens);
  const t = scales(tokens, scope);
  const all = scope === "all";
  const hasAccent = Object.hasOwn(t.colors, "accent.solid");
  const colorKeys = Object.keys(resolveTable(t.colors, "light", "native"));
  const variants: string[] = [];
  for (const theme of THEMES) {
    const resolved = resolveTable(t.colors, theme, "native");
    const accentSolid = resolved["accent.solid"];
    const accentFg = resolved["accent.fg"];
    const lines = [
      ...Object.entries(resolved).map(([key, value]) => `--color-${colorStem(key)}: ${value};`),
      ...(hasAccent && accentSolid !== undefined && accentFg !== undefined
        ? [`--color-accent-solid: ${accentSolid};`, `--text-color-accent: ${accentFg};`]
        : []),
      ...Object.entries(t.shadows).map(
        ([key, values]) => `--${shadowStem(key)}: ${values[theme]};`,
      ),
      ...radiusVars(tokens, t.radii, "native"),
    ];
    if (lines.length > 0) {
      variants.push(`    @variant ${theme} {`, ...indent(lines, "      "), "    }");
    }
  }
  const android = Object.fromEntries(
    Object.entries({ ...t.typography, ...t.nativeTypography }).filter(
      ([, step]) => step.android !== undefined || step.ios !== undefined,
    ),
  );
  const overrides = textSizeVars(android, "android");
  if (t.nativeFontFamily !== undefined) {
    overrides.push(
      `--font-sans: ${t.nativeFontFamily.sans.android};`,
      `--font-mono: ${t.nativeFontFamily.mono.android};`,
    );
  }
  variants.push(...block("@variant android", indent(overrides, "      "), "    "));
  // RN takes a single fontFamily — emit a real family, not the CSS fallback stack.
  const fontVars =
    t.nativeFontFamily === undefined
      ? []
      : [
          `--font-sans: ${t.nativeFontFamily.sans.ios};`,
          `--font-mono: ${t.nativeFontFamily.mono.ios};`,
        ];
  const themeVars = all
    ? [
        ...THEME_RESETS,
        "",
        ...fontVars,
        ...baseThemeVars(tokens, "native"),
        ...textSizeVars(t.typography, "ios"),
        ...textSizeVars(t.nativeTypography, "ios"),
        ...breakpointVars(tokens),
        ...motionVars(tokens),
        ...spacingVars(t.sizes, "native"),
      ]
    : [
        ...fontVars,
        ...textSizeVars(t.typography, "ios"),
        ...textSizeVars(t.nativeTypography, "ios"),
        ...spacingVars(t.sizes, "native"),
      ];
  // Register the themeable colours after the namespace reset so Tailwind emits colour utilities.
  const placeholders = [
    ...colorKeys.map((key) => `--color-${colorStem(key)}: unset;`),
    ...(hasAccent ? ["--color-accent-solid: unset;", "--text-color-accent: unset;"] : []),
    ...Object.keys(t.shadows).map((name) => `--${shadowStem(name)}: unset;`),
    ...(all ? [`--color-white: ${white};`, `--color-black: ${black};`] : []),
  ];
  const zs = zUtilities(t.zIndex);
  const radii = radiusUtilities(tokens, t.radii, "native");
  return [
    `/* ${HEADER} */`,
    ...block("@theme", indent(themeVars)),
    ...block("@theme", indent(placeholders)),
    ...(zs.length > 0 ? [...zs, ""] : []),
    ...(radii.length > 0 ? [...radii, ""] : []),
    ...(all
      ? ["@utility text-code { font-family: var(--font-mono); }", ...HAIRLINE_UTILITIES, ""]
      : []),
    ...(variants.length > 0 ? ["@layer theme {", "  :root {", ...variants, "  }", "}", ""] : []),
  ].join("\n");
}
