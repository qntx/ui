import { resolveTable } from "../derive";
import { white, black } from "../primitives";
import type { FontFallback, Tokens } from "../schema";
import {
  validate,
  baseThemeVars,
  block,
  breakpointVars,
  HEADER,
  indent,
  colorStem,
  motionVars,
  PREFIX,
  px,
  radiusUtilities,
  rem,
  scales,
  radiusVars,
  spacingVars,
  textSizeVars,
  THEME_RESETS,
  THEMES,
  zUtilities,
} from "./shared";
import type { Scope } from "./shared";

/** SET-FONT-SIZE: web sizes scale with `--qntx-text-scale`, set per `<html data-text-size>`. */
const scaledRem = (n: number): string => `calc(${rem(n)} * var(--${PREFIX}-text-scale))`;

function textScaleBlocks(tokens: Tokens): string[] {
  return [
    ...block(":root", [`  --${PREFIX}-text-scale: ${tokens.textScales.default};`]),
    ...Object.entries(tokens.textScales)
      .filter(([name]) => name !== "default")
      .flatMap(([name, scale]) =>
        block(`[data-text-size="${name}"]`, [`  --${PREFIX}-text-scale: ${scale};`]),
      ),
  ];
}

/**
 * `card-edge`: a card's hairline where the wide overlay lays the floor in the card colour. Drawn on
 * `::after` inside the border box, so it never changes a card's size; `card-edge-open-t`/`-b` drop
 * the top or bottom line of a slice that continues into the next row.
 */
function cardEdgeUtilities(wideQuery: string): string[] {
  return [
    "@utility card-edge {",
    `  @media ${wideQuery} {`,
    "    position: relative;",
    "    &::after {",
    '      content: "";',
    "      position: absolute;",
    "      inset: 0;",
    "      pointer-events: none;",
    "      border: 1px solid var(--color-line);",
    "      border-radius: inherit;",
    "      corner-shape: inherit;",
    "    }",
    "  }",
    "}",
    "@utility card-edge-open-t {",
    "  &::after {",
    "    border-top-width: 0;",
    "  }",
    "}",
    "@utility card-edge-open-b {",
    "  &::after {",
    "    border-bottom-width: 0;",
    "  }",
    "}",
  ];
}

function fontFallbackFaces(tokens: Tokens, scope: Scope): string[] {
  const faces = new Map<string, FontFallback>();
  for (const brand of scales(tokens, scope).brands) {
    if (!brand.full) {
      continue;
    }
    for (const fallback of Object.values(brand.fontFallback ?? {})) {
      faces.set(fallback.family, fallback);
    }
  }
  return [...faces.values()].flatMap((fallback) => [
    "@font-face {",
    `  font-family: "${fallback.family}";`,
    "  font-style: normal;",
    "  font-weight: 100 900;",
    `  src: ${fallback.local.map((name) => `local("${name}")`).join(", ")};`,
    `  size-adjust: ${fallback.sizeAdjust};`,
    `  ascent-override: ${fallback.ascentOverride};`,
    `  descent-override: ${fallback.descentOverride};`,
    `  line-gap-override: ${fallback.lineGapOverride};`,
    "}",
    "",
  ]);
}

/**
 * The Tailwind v4 stylesheet: `--qntx-*` custom properties per theme, `@theme` tokens, the `@theme
 * inline` colour indirection and the generated utilities. The consumer imports `tailwindcss`
 * itself, before this stylesheet.
 */
export function emitTailwindCss(tokens: Tokens, scope: Scope = "all"): string {
  validate(tokens);
  const t = scales(tokens, scope);
  const all = scope === "all";
  const wideQuery = `(min-width: ${px(tokens.breakpoints.sm)})`;
  const colorKeys = Object.keys(t.colors);
  const themeVars = all
    ? [
        ...THEME_RESETS,
        "",
        `--font-sans: ${tokens.brands.meowl.fontFamily.sans};`,
        `--font-mono: ${tokens.brands.meowl.fontFamily.mono};`,
        ...baseThemeVars(tokens, "web"),
        `--default-transition-duration: ${tokens.motion.duration.fast}ms;`,
        `--default-transition-timing-function: ${tokens.motion.easing.inOut};`,
        ...Object.entries(tokens.motion.animate).map(([name, v]) => `--animate-${name}: ${v};`),
        ...textSizeVars(t.typography, scaledRem),
        ...breakpointVars(tokens),
        ...motionVars(tokens),
        ...spacingVars(t.sizes, "web"),
      ]
    : [...textSizeVars(t.typography, scaledRem), ...spacingVars(t.sizes, "web")];
  const inline = [
    ...colorKeys.map((key) => `--color-${colorStem(key)}: var(--${PREFIX}-${colorStem(key)});`),
    ...Object.keys(t.shadows).map((name) => `--shadow-${name}: var(--${PREFIX}-shadow-${name});`),
    ...(all ? [`--color-white: ${white};`, `--color-black: ${black};`] : []),
  ];
  // Brand palettes inherit independently of the theme. Rebind on either boundary so a
  // nested light/dark subtree retains the closest brand, including in the wide layout.
  const themeBlocks: string[] = [];
  const wide: string[] = [];
  for (const brand of t.brands) {
    const selector = `[data-brand="${brand.name}"]`;
    const root = brand.name === "meowl" ? `:root:not([data-brand]), ${selector}` : selector;
    const lines = brand.full
      ? [
          `--font-sans: ${brand.fontFamily.sans};`,
          `--font-mono: ${brand.fontFamily.mono};`,
          ...radiusVars(tokens, brand.radii, "web"),
        ]
      : [];
    for (const theme of THEMES) {
      for (const [key, value] of Object.entries(resolveTable(brand.colors, theme, "web"))) {
        const color =
          key === "accent.solid" && brand.name === "meowl"
            ? `var(--qntx-choice-${theme}, ${value})`
            : value;
        lines.push(`--qntx-${theme}-${colorStem(key)}: ${color};`);
      }
      for (const [key, values] of Object.entries(brand.shadows)) {
        lines.push(`--qntx-${theme}-shadow-${key}: ${values[theme]};`);
      }
      wide.push(
        ...block(
          root,
          indent(
            Object.entries(brand.wide[theme]).map(
              ([key, value]) => `--qntx-${theme}-${colorStem(key)}: ${value};`,
            ),
            "    ",
          ),
          "  ",
        ),
      );
    }
    themeBlocks.push(...block(root, indent(lines)));
  }
  const bindings = THEMES.flatMap((theme) => {
    const keys = [...colorKeys.map(colorStem), ...Object.keys(t.shadows).map((k) => `shadow-${k}`)];
    if (keys.length === 0) {
      return [];
    }
    const roots =
      theme === "light" ? ':root:not([data-theme]), [data-theme="light"]' : '[data-theme="dark"]';
    return block(
      `@scope (${roots}) to ([data-theme])`,
      block(
        ":scope, [data-brand]",
        [
          ...(all ? [`    color-scheme: ${theme};`] : []),
          ...keys.map((key) => `    --qntx-${key}: var(--qntx-${theme}-${key});`),
        ],
        "  ",
      ),
    );
  });
  // `font-family` inherits as a computed value: without reapplying it where `--font-sans`
  // changes, a subtree keeps the root face even when its brand boundary swaps the variable.
  const fontBoundaries = block(":root:not([data-brand]), [data-brand]", [
    "  font-family: var(--font-sans);",
  ]);
  const accents = all
    ? Object.entries(tokens.brands.meowl.accents).flatMap(([name, choice]) =>
        block(
          `[data-accent="${name}"]`,
          THEMES.map((theme) => `  --qntx-choice-${theme}: ${choice[theme]};`),
        ),
      )
    : [];
  const zs = zUtilities(t.zIndex);
  const radii = radiusUtilities(tokens, t.radii, "web");
  return [
    `/* ${HEADER} */`,
    ...fontFallbackFaces(tokens, scope),
    ...block("@theme", indent(themeVars)),
    ...block("@theme inline", indent(inline)),
    ...(zs.length > 0 ? [...zs, ""] : []),
    ...(radii.length > 0 ? [...radii, ""] : []),
    ...(all ? [...cardEdgeUtilities(wideQuery), ""] : []),
    ...themeBlocks,
    ...(all ? fontBoundaries : []),
    ...(wide.length > 0 ? [`@media ${wideQuery} {`, ...wide.filter((l) => l !== ""), "}", ""] : []),
    ...accents,
    ...bindings,
    ...(all ? textScaleBlocks(tokens) : []),
    ...(all ? ["@custom-variant web (&);", ""] : []),
  ].join("\n");
}
