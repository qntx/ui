import { assertNoTextColorCollisions } from "./emit/shared";
import type { CoreTokens, TokenExtension, TokenScales, Tokens, ThemeName } from "./schema";

type RecordTable = Exclude<keyof TokenScales, "wide" | "contrast">;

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
    ? { readonly [N in keyof E[K]]: N extends keyof B[K] ? never : E[K][N] }
    : E[K];
};

/** `B` with `E`'s entries added to each record table, so both keep their exact keys. */
export type Extended<B extends CoreTokens, E extends TokenExtension> = Tokens & {
  readonly [K in RecordTable]: B[K] & (K extends keyof E ? E[K] : unknown);
} & { readonly extension: E };

const RECORD_TABLES: ReadonlyArray<RecordTable> = [
  "colors",
  "accents",
  "typography",
  "nativeTypography",
  "radii",
  "sizes",
  "zIndex",
  "shadows",
];

/**
 * `base` plus a product's roles. An extension adds keys and never overrides a core key; its wide
 * overlay may only name its own colours and its contrast pairs only known colours.
 */
export function extendTokens<const B extends CoreTokens, const E extends TokenExtension>(
  base: B,
  extension: E & NewKeysOnly<B, E> & WideColorsOnly<E>,
): Extended<B, E>;
export function extendTokens(
  base: CoreTokens,
  extension: TokenExtension,
): Tokens & { readonly extension: TokenExtension } {
  for (const table of RECORD_TABLES) {
    for (const key of Object.keys(extension[table] ?? {})) {
      if (key in base[table]) {
        throw new Error(`extension redefines core ${table}.${key}`);
      }
    }
  }
  const colors = { ...base.colors, ...extension.colors };
  for (const theme of ["light", "dark"] as const) {
    for (const key of Object.keys(extension.wide?.[theme] ?? {})) {
      if (!(key in (extension.colors ?? {}))) {
        throw new Error(`extension wide.${theme}.${key} is not an extension colour`);
      }
    }
  }
  const merged = {
    ...base,
    colors,
    wide: {
      light: { ...base.wide.light, ...extension.wide?.light },
      dark: { ...base.wide.dark, ...extension.wide?.dark },
    },
    accents: { ...base.accents, ...extension.accents },
    typography: { ...base.typography, ...extension.typography },
    nativeTypography: { ...base.nativeTypography, ...extension.nativeTypography },
    radii: { ...base.radii, ...extension.radii },
    sizes: { ...base.sizes, ...extension.sizes },
    zIndex: { ...base.zIndex, ...extension.zIndex },
    shadows: { ...base.shadows, ...extension.shadows },
    contrast: [...base.contrast, ...(extension.contrast ?? [])],
    extension,
  };
  assertNoTextColorCollisions(merged);
  return merged;
}
