import { classRegistry } from "./emit/module";
import {
  assertNoTextColorCollisions,
  colorStem,
  kebab,
  reservedColorStems,
  validateTheme,
} from "./emit/shared";
import type {
  CoreTokens,
  ThemeName,
  ThemeTokens,
  TokenExtension,
  TokenScales,
  Tokens,
} from "./schema";

type RecordTable = Exclude<keyof TokenExtension, "wide" | "contrast" | "theme">;

type SelectedTheme<B extends CoreTokens, E extends TokenExtension> = E extends {
  readonly theme: infer T extends ThemeTokens;
}
  ? T
  : B["theme"];

type WideTable<E extends TokenExtension, T extends ThemeName> = NonNullable<
  NonNullable<E["wide"]>[T]
>;

/** Rejects collisions the exact key type can prove; a broad record type leaves the runtime check. */
type RejectKnownCollisions<Table, Keys> = string extends Keys
  ? Table
  : {
      readonly [N in keyof Table]: N extends Keys ? never : Table[N];
    };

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

/** An extension whose record tables reuse no key of the selected theme or core scale. */
export type NewKeysOnly<B extends CoreTokens, E extends TokenExtension> = {
  readonly [K in keyof E]: K extends "colors" | "radii"
    ? RejectKnownCollisions<E[K], keyof SelectedTheme<B, E>[K]>
    : K extends "typography" | "nativeTypography" | "sizes" | "zIndex"
      ? RejectKnownCollisions<E[K], keyof B[K]>
      : K extends keyof TokenExtension
        ? E[K]
        : never;
};

type ColorKey<B extends CoreTokens, E extends TokenExtension> =
  | keyof SelectedTheme<B, E>["colors"]
  | keyof NonNullable<E["colors"]>;

type Added<B, E> = { readonly [K in keyof B]: B[K] & (K extends keyof E ? E[K] : unknown) };
export type Extended<B extends CoreTokens, E extends TokenExtension> = Added<
  Pick<B, Exclude<keyof TokenScales, "contrast">>,
  E
> &
  Tokens & {
    readonly theme: Added<SelectedTheme<B, E>, E>;
    readonly extension: E;
  };

const RECORD_TABLES: ReadonlyArray<RecordTable> = [
  "colors",
  "typography",
  "nativeTypography",
  "radii",
  "sizes",
  "zIndex",
];

/**
 * `base` plus a product's theme and additive keys. A supplied theme replaces the complete theme;
 * extension tables only add keys and never override the selected theme or a core scale.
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
  const supported: ReadonlySet<string> = new Set([...RECORD_TABLES, "wide", "contrast", "theme"]);
  for (const name of Object.keys(extension)) {
    if (!supported.has(name)) {
      throw new Error(`unknown extension key ${name}`);
    }
  }
  if (extension.theme !== undefined) {
    validateTheme(extension.theme);
  }
  const selected = extension.theme ?? base.theme;
  const registry = classRegistry(base);
  const text = new Set(registry.typography.map(kebab));
  for (const table of RECORD_TABLES) {
    const stem = table === "colors" ? colorStem : kebab;
    const used =
      table === "typography" || table === "nativeTypography"
        ? text
        : new Set(
            table === "colors" || table === "radii"
              ? Object.keys(selected[table]).map(stem)
              : registry[table].map(stem),
          );
    const reserved = table === "colors" ? reservedColorStems(selected) : undefined;
    for (const key of Object.keys(extension[table] ?? {})) {
      if (!/^[a-zA-Z0-9]+(?:[.-][a-zA-Z0-9]+)*$/.test(key)) {
        throw new Error(`invalid token name ${key}`);
      }
      if (reserved?.has(stem(key)) === true) {
        throw new Error(`reserved colour utility ${key}`);
      }
      if (used.has(stem(key))) {
        const owner = table === "colors" || table === "radii" ? "theme" : "core";
        throw new Error(`extension redefines ${owner} ${table}.${key}`);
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

  const theme = {
    ...selected,
    colors: { ...selected.colors, ...extension.colors },
    radii: { ...selected.radii, ...extension.radii },
    wide: {
      light: { ...selected.wide.light, ...extension.wide?.light },
      dark: { ...selected.wide.dark, ...extension.wide?.dark },
    },
  };
  const merged = {
    ...base,
    theme,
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
