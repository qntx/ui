import { wideControls } from "../components";
import { resolveTable } from "../derive";
import { white, black } from "../primitives";
import type { FontFallback, ThemeTokens, Tokens } from "../schema";
import {
  validate,
  choiceStem,
  themedStem,
  textScaleStem,
  shadowStem,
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
  scales,
  radiusVars,
  spacingVars,
  textSizeVars,
  THEME_RESETS,
  THEMES,
  zUtilities,
} from "./shared";
import type { Scope } from "./shared";

function textScaleBlocks(tokens: Tokens): string[] {
  return [
    ...block(":root", [`  --${PREFIX}-${textScaleStem}: ${tokens.textScales.default};`]),
    ...Object.entries(tokens.textScales)
      .filter(([name]) => name !== "default")
      .flatMap(([name, scale]) =>
        block(`[data-text-size="${name}"]`, [`  --${PREFIX}-${textScaleStem}: ${scale};`]),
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

function fontFallbackFaces(fontFamily: ThemeTokens["fontFamily"] | undefined): string[] {
  const faces = new Map<string, FontFallback>();
  for (const family of Object.values(fontFamily ?? {})) {
    if (family.fallback !== null) {
      faces.set(family.fallback.family, family.fallback);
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
        `--font-sans: ${tokens.theme.fontFamily.sans.stack};`,
        `--font-mono: ${tokens.theme.fontFamily.mono.stack};`,
        ...baseThemeVars(tokens, "web"),
        `--default-transition-duration: ${tokens.motion.duration.fast}ms;`,
        `--default-transition-timing-function: ${tokens.motion.easing.inOut};`,
        ...Object.entries(tokens.motion.animate).map(([name, v]) => `--animate-${name}: ${v};`),
        ...textSizeVars(t.typography, "web"),
        ...breakpointVars(tokens),
        ...motionVars(tokens),
        ...spacingVars(t.sizes, "web"),
      ]
    : [
        ...(t.fontFamily === undefined
          ? []
          : [
              `--font-sans: ${t.fontFamily.sans.stack};`,
              `--font-mono: ${t.fontFamily.mono.stack};`,
            ]),
        ...textSizeVars(t.typography, "web"),
        ...spacingVars(t.sizes, "web"),
      ];
  const inline = [
    ...colorKeys.map((key) => `--color-${colorStem(key)}: var(--${PREFIX}-${colorStem(key)});`),
    ...Object.keys(t.shadows)
      .map(shadowStem)
      .map((key) => `--${key}: var(--${PREFIX}-${key});`),
    ...(all ? [`--color-white: ${white};`, `--color-black: ${black};`] : []),
  ];
  const rootLines = [
    ...(t.fontFamily === undefined
      ? []
      : [`--font-sans: ${t.fontFamily.sans.stack};`, `--font-mono: ${t.fontFamily.mono.stack};`]),
    ...radiusVars(tokens, t.radii, "web"),
  ];
  const wide: string[] = [];
  if (all) {
    wide.push(
      ...block(
        ":root",
        indent(
          [
            ...textSizeVars(tokens.wideTypography, "web"),
            ...Object.entries(wideControls).flatMap(([name, { height, padding }]) => [
              `--min-height-control-${name}: ${px(height)};`,
              `--spacing-control-${name}: ${px(padding)};`,
            ]),
          ],
          "    ",
        ),
        "  ",
      ),
    );
  }
  const wideColors: string[] = [];
  for (const theme of THEMES) {
    for (const [key, value] of Object.entries(resolveTable(t.colors, theme, "web"))) {
      const color =
        key === "accent.solid"
          ? `var(--qntx-${choiceStem(theme)}, var(--qntx-${themedStem(theme, "primary")}))`
          : value;
      rootLines.push(`--qntx-${themedStem(theme, colorStem(key))}: ${color};`);
    }
    for (const [key, values] of Object.entries(t.shadows)) {
      rootLines.push(`--qntx-${themedStem(theme, shadowStem(key))}: ${values[theme]};`);
    }
    wideColors.push(
      ...block(
        ":root",
        indent(
          Object.entries(t.wide[theme]).map(
            ([key, value]) => `--qntx-${themedStem(theme, colorStem(key))}: ${value};`,
          ),
          "    ",
        ),
        "  ",
      ),
    );
  }
  const bindings = THEMES.flatMap((theme) => {
    const keys = [...colorKeys.map(colorStem), ...Object.keys(t.shadows).map(shadowStem)];
    if (keys.length === 0) {
      return [];
    }
    const selector =
      theme === "light" ? ':root:not([data-theme]), [data-theme="light"]' : '[data-theme="dark"]';
    return block(selector, [
      ...(all ? [`  color-scheme: ${theme};`] : []),
      ...keys.map((key) => `  --qntx-${key}: var(--qntx-${themedStem(theme, key)});`),
    ]);
  });
  // `font-family` inherits as a computed value: reapply it where the theme stylesheet swaps the
  // variable so every descendant uses the selected stack.
  const fontBoundary =
    t.fontFamily === undefined ? [] : block(":root", ["  font-family: var(--font-sans);"]);
  const accents = Object.entries(t.accents).flatMap(([name, choice]) =>
    block(
      `[data-accent="${name}"]`,
      THEMES.map((theme) => `  --qntx-${choiceStem(theme)}: ${choice[theme]};`),
    ),
  );
  const zs = zUtilities(t.zIndex);
  const radii = radiusUtilities(tokens, t.radii, "web");
  return [
    `/* ${HEADER} */`,
    ...fontFallbackFaces(t.fontFamily),
    ...block("@theme", indent(themeVars)),
    ...block("@theme inline", indent(inline)),
    ...(zs.length > 0 ? [...zs, ""] : []),
    ...(radii.length > 0 ? [...radii, ""] : []),
    ...(all
      ? [
          "@utility text-code { font-family: var(--font-mono); }",
          ...cardEdgeUtilities(wideQuery),
          "",
        ]
      : []),
    ...block(":root", indent(rootLines)),
    ...fontBoundary,
    ...(wide.length > 0
      ? [`@media (min-width: 640px) {`, ...wide.filter((l) => l !== ""), "}", ""]
      : []),
    ...(wideColors.length > 0
      ? [`@media ${wideQuery} {`, ...wideColors.filter((l) => l !== ""), "}", ""]
      : []),
    ...accents,
    ...bindings,
    ...(all ? textScaleBlocks(tokens) : []),
    ...(all ? ["@custom-variant web (&);", ""] : []),
  ].join("\n");
}
