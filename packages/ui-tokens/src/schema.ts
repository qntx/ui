export type ThemeName = "light" | "dark";

export type Platform = "web" | "native";

/** A colour value; a few tokens split per platform (`line`). */
export type ColorValue = string | Readonly<Record<Platform, string>>;

/** One semantic colour role: a value per theme. */
export type ThemeColor = Readonly<Record<ThemeName, ColorValue>>;

export type ThemedString = Readonly<Record<ThemeName, string>>;

export type TextStep = { readonly size: number; readonly lineHeight: number };

/** A size in points; a few split per platform (`gutter`). */
export type SizeValue = number | Readonly<Record<Platform, number>>;

/** A foreground/background pair that must reach `min`:1 (WCAG 2.2) in both themes. */
export type ContrastPair = readonly [foreground: string, background: string, min: number];

/** The token tables a product extension may add to. */
export type TokenScales = {
  readonly colors: Readonly<Record<string, ThemeColor>>;
  /**
   * The wide overlay: from `breakpoints.sm` on the web the floor takes the card colour, so web and
   * desktop are one surface; only the colours listed here change with it.
   */
  readonly wide: Readonly<Record<ThemeName, Readonly<Record<string, string>>>>;
  /** SET-ACCENT: the selectable values of the `accent` role. */
  readonly accents: Readonly<Record<string, ThemedString>>;
  readonly typography: Readonly<Record<string, TextStep>>;
  /** Native-only text sizes. */
  readonly nativeTypography: Readonly<Record<string, TextStep>>;
  readonly radii: Readonly<Record<string, number>>;
  readonly sizes: Readonly<Record<string, SizeValue>>;
  readonly zIndex: Readonly<Record<string, number>>;
  readonly shadows: Readonly<Record<string, ThemedString>>;
  readonly contrast: ReadonlyArray<ContrastPair>;
};

export type IconButtonSize = {
  readonly diameter: number;
  readonly glyph: number;
  readonly stroke: number;
};

/** The tokens only the org core defines. */
export type Foundation = {
  readonly palette: { readonly red: string; readonly white: string; readonly black: string };
  readonly fontWeights: Readonly<Record<string, number>>;
  readonly fontFamily: { readonly sans: string; readonly mono: string };
  readonly nativeFontFamily: {
    readonly sans: { readonly ios: string; readonly android: string };
    readonly mono: { readonly ios: string; readonly android: string };
  };
  readonly spacingUnit: number;
  readonly tracking: Readonly<Record<string, string>>;
  readonly aspect: Readonly<Record<string, string>>;
  readonly cornerRadiusFactor: number;
  readonly cornerShapeK: number;
  readonly breakpoints: Readonly<Record<"sm" | "md" | "lg" | "xl", number>>;
  readonly iconButton: {
    readonly hitArea: number;
    readonly sizes: Readonly<Record<string, IconButtonSize>>;
  };
  readonly fontScale: {
    readonly content: number;
    readonly chrome: number;
    readonly display: number;
  };
  readonly textScales: Readonly<Record<string, number>> & { readonly default: number };
  readonly motion: {
    readonly duration: Readonly<Record<"hover" | "fast" | "base" | "slow", number>>;
    readonly easing: Readonly<Record<"standard" | "inOut", string>>;
    readonly animate: Readonly<Record<string, string>>;
    readonly spring: Readonly<Record<string, Readonly<Record<string, number>>>>;
    readonly press: {
      readonly scale: Readonly<Record<string, number>>;
      readonly reducedMotionOpacity: number;
      readonly retention: number;
    };
  };
};

export type CoreTokens = Foundation & TokenScales;

/** What a product adds: new keys only, never a core key. */
export type TokenExtension = { readonly [K in keyof TokenScales]?: TokenScales[K] };

/** Core tokens merged with a product extension, which emitters can emit on its own. */
export type Tokens = CoreTokens & { readonly extension?: TokenExtension };

/** Kebab-case class-name stems per token group: what `cn` must know to merge classes. */
export type ClassRegistry = {
  readonly typography: ReadonlyArray<string>;
  readonly radii: ReadonlyArray<string>;
  readonly sizes: ReadonlyArray<string>;
  readonly zIndex: ReadonlyArray<string>;
  readonly shadows: ReadonlyArray<string>;
};
