import type { ClassRegistry, Tokens } from "../schema";
import { HEADER, kebab, scales, scopedColors, THEMES } from "./shared";
import type { Scope } from "./shared";

function tsValue(value: unknown, indent: string): string {
  const inner = `${indent}  `;
  if (typeof value === "string" || typeof value === "number") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v: unknown) => tsValue(v, indent)).join(", ")}]`;
  }
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value).map(
      ([k, v]) => `${inner}${JSON.stringify(k)}: ${tsValue(v, inner)},`,
    );
    return entries.length === 0 ? "{}" : `{\n${entries.join("\n")}\n${indent}}`;
  }
  throw new Error(`unsupported token value: ${String(value)}`);
}

/** The class-name stems `cn` must know so it merges token classes by their real group. */
export function classRegistry(tokens: Tokens, scope: Scope = "all"): ClassRegistry {
  const t = scales(tokens, scope);
  return {
    typography: [...Object.keys(t.typography), ...Object.keys(t.nativeTypography)],
    radii: Object.keys(t.radii),
    sizes: Object.keys(t.sizes).map(kebab),
    zIndex: Object.keys(t.zIndex).map(kebab),
    shadows: Object.keys(t.shadows),
  };
}

/**
 * The TypeScript module of token values. JS consumers read colours on the web (theme-color meta) or
 * through classes on native, so platform-split colours resolve to their web value.
 */
export function emitModule(tokens: Tokens, scope: Scope = "all"): string {
  const t = scales(tokens, scope);
  const colors = Object.fromEntries(
    THEMES.map((theme) => [theme, scopedColors(tokens, scope, theme, "web")]),
  );
  const shared: Array<[string, unknown]> = [
    ["colors", colors],
    ["typography", t.typography],
    ["nativeTypography", t.nativeTypography],
    ["radii", t.radii],
    ["shadows", t.shadows],
    ["zIndex", t.zIndex],
    ["sizes", t.sizes],
    ["accents", t.accents],
    ["classes", classRegistry(tokens, scope)],
  ];
  const consts: Array<[string, unknown]> =
    scope === "all"
      ? [
          ["themeNames", THEMES],
          ...shared,
          ["fontWeights", tokens.fontWeights],
          ["cornerRadiusFactor", tokens.cornerRadiusFactor],
          ["cornerShapeK", tokens.cornerShapeK],
          ["breakpoints", tokens.breakpoints],
          ["iconButton", tokens.iconButton],
          ["fontScale", tokens.fontScale],
          ["motion", tokens.motion],
          ["textScales", tokens.textScales],
        ]
      : shared;
  const body = consts
    .map(([name, value]) => `export const ${name} = ${tsValue(value, "")} as const;`)
    .join("\n\n");
  return `// ${HEADER}\n\n${body}\n`;
}
