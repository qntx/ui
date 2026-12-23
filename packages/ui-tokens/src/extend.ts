import { resolveBrand } from "./brands/qntx";
import { classRegistry } from "./emit/module";
import { assertNoTextColorCollisions, colorStem, kebab } from "./emit/shared";
import type {
  Brand,
  BrandTokens,
  CoreTokens,
  TokenExtension,
  TokenScales,
  Tokens,
  ThemeName,
} from "./schema";

type RecordTable = Exclude<keyof TokenExtension, "wide" | "contrast" | "brand">;
type BaseTables<B extends CoreTokens> = B & B["brands"]["meowl"];

type WideTable<E extends TokenExtension, T extends ThemeName> = NonNullable<
  NonNullable<E["wide"]>[T]
>;

/** An extension wide overlay whose keys are the extension's own colour keys. */
export type WideColorsOnly<E extends TokenExtension> = {
  readonly wide?: {
    readonly [T in ThemeName]?: {
      readonly [K in keyof WideTable<E, T>]: K extends keyof NonNullable<E["colors"]>
        ? WideTable<E, T>[K]
        : never;
    };
  };
};

/** An extension whose record tables reuse no key of `B`: a reused key turns into `never`. */
export type NewKeysOnly<B extends CoreTokens, E extends TokenExtension> = {
  readonly [K in keyof E]: K extends RecordTable
    ? { readonly [N in keyof E[K]]: N extends keyof BaseTables<B>[K] ? never : E[K][N] }
    : K extends keyof TokenExtension
      ? E[K]
      : never;
};

type ColorKey<B extends CoreTokens, E extends TokenExtension> =
  | keyof B["brands"]["meowl"]["colors"]
  | keyof NonNullable<E["colors"]>;

type Added<B, E> = { readonly [K in keyof B]: B[K] & (K extends keyof E ? E[K] : unknown) };
export type Extended<B extends CoreTokens, E extends TokenExtension> = Added<
  Pick<B, Exclude<keyof TokenScales, "contrast">>,
  E
> &
  Tokens & {
    readonly brands: { readonly [K in keyof B["brands"]]: Added<B["brands"][K], E> };
    readonly extension: E;
  };

const RECORD_TABLES = [
  "colors",
  "typography",
  "nativeTypography",
  "radii",
  "sizes",
  "zIndex",
] as const;

function checkBrand(brand: Brand, base: CoreTokens): void {
  if (!/^[a-z][a-z0-9-]*$/.test(brand.name) || brand.name in base.brands) {
    throw new Error(`invalid or duplicate brand ${brand.name}`);
  }
  if (
    (brand.neutralHue !== "mono" && !Number.isFinite(brand.neutralHue)) ||
    (brand.accentHue !== "ink" && !Number.isFinite(brand.accentHue))
  ) {
    throw new Error("invalid brand hue");
  }
  for (const key of ["card", "block", "nested"] as const) {
    const radius = brand.radii[key];
    if (!Number.isFinite(radius) || radius < 0) {
      throw new Error(`invalid brand radius ${key}`);
    }
  }
  const { glass, glassHighlight, shadows } = brand.materials;
  for (const value of [glass, glassHighlight, shadows.float, shadows.popover]) {
    if (!value.light || !value.dark) {
      throw new Error("missing brand material");
    }
  }
}

/**
 * `base` plus a product's roles. An extension adds keys and never overrides a core key; its wide
 * overlay may only name its own colours and its contrast pairs only known colours.
 */
export function extendTokens<const B extends CoreTokens, const E extends TokenExtension>(
  base: B,
  extension: E &
    NewKeysOnly<B, E> &
    WideColorsOnly<E> & {
      readonly contrast?: ReadonlyArray<readonly [ColorKey<B, E>, ColorKey<B, E>, number]>;
    },
): Extended<B, E>;
export function extendTokens(
  base: CoreTokens,
  extension: TokenExtension,
): Tokens & { readonly extension: TokenExtension } {
  const supported: ReadonlySet<string> = new Set([...RECORD_TABLES, "wide", "contrast", "brand"]);
  for (const name of Object.keys(extension)) {
    if (!supported.has(name)) {
      throw new Error(`unknown extension key ${name}`);
    }
  }
  const registry = classRegistry(base);
  const text = new Set(registry.typography.map(kebab));
  for (const table of RECORD_TABLES) {
    const stem = table === "colors" ? colorStem : kebab;
    const used =
      table === "typography" || table === "nativeTypography"
        ? text
        : new Set(
            table === "colors"
              ? Object.keys(base.brands.meowl.colors).map(stem)
              : registry[table].map(stem),
          );
    for (const key of Object.keys(extension[table] ?? {})) {
      if (!/^[a-zA-Z0-9]+(?:[.-][a-zA-Z0-9]+)*$/.test(key)) {
        throw new Error(`invalid token name ${key}`);
      }
      if (used.has(stem(key))) {
        throw new Error(`extension redefines core ${table}.${key}`);
      }
      used.add(stem(key));
    }
  }
  for (const theme of ["light", "dark"] as const) {
    for (const key of Object.keys(extension.wide?.[theme] ?? {})) {
      if (!Object.hasOwn(extension.colors ?? {}, key)) {
        throw new Error(`extension wide.${theme}.${key} is not an extension colour`);
      }
    }
  }

  function extend(brand: BrandTokens): BrandTokens {
    return {
      ...brand,
      colors: { ...brand.colors, ...extension.colors },
      radii: { ...brand.radii, ...extension.radii },
      wide: {
        light: { ...brand.wide.light, ...extension.wide?.light },
        dark: { ...brand.wide.dark, ...extension.wide?.dark },
      },
    };
  }
  const brands: Record<string, BrandTokens> & { meowl: BrandTokens } = {
    meowl: extend(base.brands.meowl),
  };
  for (const [name, brand] of Object.entries(base.brands)) {
    if (name !== "meowl") {
      brands[name] = extend(brand);
    }
  }
  if (extension.brand) {
    checkBrand(extension.brand, base);
    brands[extension.brand.name] = extend(resolveBrand(extension.brand));
  }
  const merged = {
    ...base,
    brands,
    typography: { ...base.typography, ...extension.typography },
    nativeTypography: { ...base.nativeTypography, ...extension.nativeTypography },
    sizes: { ...base.sizes, ...extension.sizes },
    zIndex: { ...base.zIndex, ...extension.zIndex },
    contrast: [...base.contrast, ...(extension.contrast ?? [])],
    extension,
  };
  assertNoTextColorCollisions(merged);
  return merged;
}
