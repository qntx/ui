import { controls } from "../components";
import { resolveTable } from "../derive";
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
    radii: Object.keys(t.radii),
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
    shadows: Object.keys(t.shadows),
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
  const colors = Object.fromEntries(
    t.brands.map((brand) => [
      brand.name,
      Object.fromEntries(THEMES.map((theme) => [theme, resolveTable(brand.colors, theme, "web")])),
    ]),
  );
  const radii = Object.fromEntries(t.brands.map((brand) => [brand.name, brand.radii]));
  const entries: Array<[string, unknown]> = [
    ["colors", colors],
    ["radii", radii],
    ["sizes", t.sizes],
    ["typography", t.typography],
  ];
  if (scope === "all") {
    entries.push(
      ["themeNames", THEMES],
      ["brandNames", Object.keys(tokens.brands)],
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
  const brand = tokens.brands.meowl;
  const colorRoles = Object.fromEntries(
    Object.keys(brand.colors).map((key) => [colorStem(key), key]),
  );
  return `${moduleSource([
    ["classes", classRegistry(tokens)],
    ["breakpoints", tokens.breakpoints],
    ["iconButton", tokens.iconButton],
    ["accents", brand.accents],
    ["colorRoles", colorRoles],
  ])}\nexport type ColorClass = \`\${"bg" | "text" | "border"}-\${keyof typeof colorRoles}\`;\n`;
}
