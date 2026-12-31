import { controls } from "../components";
import { resolveTable, resolveThemeAccents, resolveWideOverlay } from "../derive";
import type { ClassRegistry, Tokens } from "../schema";
import { HEADER, kebab, scales, colorStem, validate, THEMES } from "./shared";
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
    radii: Object.keys(t.radii).map(kebab),
    sizes: [
      ...Object.keys(t.sizes).map(kebab),
      ...(scope === "all"
        ? [
            ...Object.keys(controls).map((name) => `control-${name}`),
            ...Object.keys(tokens.iconButton.sizes).map((name) => `icon-button-${name}`),
          ]
        : []),
    ],
    zIndex: Object.keys(t.zIndex).map(kebab),
    shadows: Object.keys(t.shadows).map(kebab),
  };
}

function moduleSource(entries: Array<[string, unknown]>): string {
  const body = entries
    .map(([name, value]) => `export const ${name} = ${tsValue(value, "")} as const;`)
    .join("\n\n");
  return `// ${HEADER}\n\n${body}\n`;
}

export function emitModule(tokens: Tokens, scope: Scope = "all"): string {
  validate(tokens);
  const t = scales(tokens, scope);
  const colors = {
    web: Object.fromEntries(THEMES.map((theme) => [theme, resolveTable(t.colors, theme, "web")])),
    native: Object.fromEntries(
      THEMES.map((theme) => [theme, resolveTable(t.colors, theme, "native")]),
    ),
  };
  const themed = scope === "all" || tokens.extension?.theme !== undefined;
  const accents = Object.keys(t.accents).length > 0 ? resolveThemeAccents(tokens.theme) : {};
  const entries: Array<[string, unknown]> = [
    ["colors", colors],
    [
      "wide",
      Object.fromEntries(
        THEMES.map((name) => [
          name,
          themed ? resolveWideOverlay(tokens.theme, name) : t.wide[name],
        ]),
      ),
    ],
    ["breakpoints", tokens.breakpoints],
    ["radii", t.radii],
    ["sizes", t.sizes],
    ["typography", t.typography],
    ["accents", accents],
  ];
  if (scope === "all") {
    entries.push(
      ["themeNames", THEMES],
      ["fontScale", tokens.fontScale],
      ["motion", tokens.motion],
      ["cornerRadiusFactor", tokens.cornerRadiusFactor],
    );
  } else {
    entries.push(
      ["classes", classRegistry(tokens, scope)],
      ["nativeTypography", t.nativeTypography],
      ["zIndex", t.zIndex],
    );
  }
  return moduleSource(entries);
}

export function emitMetadata(tokens: Tokens): string {
  const colorRoles: Record<string, string> = Object.fromEntries(
    Object.keys(tokens.theme.colors).map((key) => [colorStem(key), key]),
  );
  if (Object.hasOwn(tokens.theme.colors, "accent.solid")) {
    colorRoles["accent-solid"] = "accent.solid";
  }
  return `${moduleSource([
    ["classes", classRegistry(tokens)],
    ["breakpoints", tokens.breakpoints],
    ["iconButton", tokens.iconButton],
    ["colorRoles", colorRoles],
  ])}\nexport type ColorClass = \`\${"bg" | "text" | "border"}-\${keyof typeof colorRoles}\`;\n`;
}
