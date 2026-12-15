import type { Tokens } from "../schema";
import {
  assertNoTextColorCollisions,
  baseThemeVars,
  block,
  breakpointVars,
  HEADER,
  indent,
  kebab,
  motionVars,
  PREFIX,
  px,
  radiusUtilities,
  rem,
  scales,
  scopedColors,
  spacingVars,
  textSizeVars,
  THEME_RESETS,
  THEMES,
  themeSelector,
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
 * SET-ACCENT: `<html data-accent>` overrides the accent token for both themes. The descendant forms
 * cover nested `ScopedTheme` subtrees; every selector out-ranks or follows the theme blocks. The
 * first core accent is the default the theme blocks already carry.
 */
function accentBlocks(accents: Tokens["accents"], skipDefault: boolean): string[] {
  const lines: string[] = [];
  for (const [index, [name, values]] of Object.entries(accents).entries()) {
    if (skipDefault && index === 0) {
      continue;
    }
    lines.push(
      ...block(`[data-accent="${name}"], [data-accent="${name}"] [data-theme="light"]`, [
        `  --${PREFIX}-accent: ${values.light};`,
      ]),
      ...block(
        `[data-accent="${name}"][data-theme="dark"], [data-accent="${name}"] [data-theme="dark"]`,
        [`  --${PREFIX}-accent: ${values.dark};`],
      ),
    );
  }
  return lines;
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

/**
 * The Tailwind v4 stylesheet: `--qntx-*` custom properties per theme, `@theme` tokens, the `@theme
 * inline` colour indirection and the generated utilities. The consumer imports `tailwindcss`
 * itself, before this stylesheet.
 */
export function emitTailwindCss(tokens: Tokens, scope: Scope = "all"): string {
  assertNoTextColorCollisions(tokens);
  const t = scales(tokens, scope);
  const all = scope === "all";
  const wideQuery = `(min-width: ${px(tokens.breakpoints.sm)})`;
  const colorKeys = Object.keys(scopedColors(tokens, scope, "light", "web"));
  const themeVars = all
    ? [
        ...THEME_RESETS,
        "",
        `--font-sans: ${tokens.fontFamily.sans};`,
        `--font-mono: ${tokens.fontFamily.mono};`,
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
    ...colorKeys.map((key) => `--color-${kebab(key)}: var(--${PREFIX}-${kebab(key)});`),
    ...Object.keys(t.shadows).map((name) => `--shadow-${name}: var(--${PREFIX}-shadow-${name});`),
    ...(all
      ? [`--color-white: ${tokens.palette.white};`, `--color-black: ${tokens.palette.black};`]
      : []),
  ];
  const themeBlocks = THEMES.flatMap((theme) => {
    const colors = scopedColors(tokens, scope, theme, "web");
    return block(themeSelector(theme), [
      ...(all ? [`  color-scheme: ${theme};`] : []),
      ...Object.entries(colors).map(([key, value]) => `  --${PREFIX}-${kebab(key)}: ${value};`),
      ...Object.entries(t.shadows).map(([name, v]) => `  --${PREFIX}-shadow-${name}: ${v[theme]};`),
    ]);
  });
  const wide = THEMES.flatMap((theme) =>
    block(
      themeSelector(theme),
      Object.entries(t.wide[theme]).map(
        ([key, value]) => `    --${PREFIX}-${kebab(key)}: ${value};`,
      ),
      "  ",
    ),
  );
  const zs = zUtilities(t.zIndex);
  const radii = radiusUtilities(tokens, t.radii, "web");
  return [
    `/* ${HEADER} */`,
    ...block("@theme", indent(themeVars)),
    ...block("@theme inline", indent(inline)),
    ...(zs.length > 0 ? [...zs, ""] : []),
    ...(radii.length > 0 ? [...radii, ""] : []),
    ...(all ? [...cardEdgeUtilities(wideQuery), ""] : []),
    ...themeBlocks,
    ...(wide.length > 0 ? [`@media ${wideQuery} {`, ...wide.filter((l) => l !== ""), "}", ""] : []),
    ...accentBlocks(t.accents, all),
    ...(all ? textScaleBlocks(tokens) : []),
    ...(all ? ["@custom-variant web (&);", ""] : []),
  ].join("\n");
}
