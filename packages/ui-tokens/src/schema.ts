export type ThemeName = "light" | "dark";

export type Platform = "web" | "native";

/** A colour value; a few tokens split per platform. */
export type ColorValue = string | Readonly<Record<Platform, string>>;

/** One semantic colour role: a value per theme. */
export type ThemeColor = Readonly<Record<ThemeName, ColorValue>>;

export type ThemedString = Readonly<Record<ThemeName, string>>;

/** Wide web overrides of colour roles, per appearance. */
export type WideColors = Readonly<Record<ThemeName, Readonly<Record<string, string>>>>;

/** The responsive width steps in pixels. */
export type Breakpoints = Readonly<Record<"sm" | "md" | "lg" | "xl", number>>;

/** React Native's one installed family name per platform. */
export type NativeFontFamily = {
  readonly ios: string;
  readonly android: string;
};

/** CSS font-metric overrides of a local fallback face, as percentages. */
export type FontFallback = {
  readonly family: string;
  readonly local: ReadonlyArray<string>;
  readonly sizeAdjust: string;
  readonly ascentOverride: string;
  readonly descentOverride: string;
  readonly lineGapOverride: string;
};

/** One web font stack and its metric fallback, or `null` for system fonts only. */
export type FontFamily = {
  readonly stack: string;
  // oxlint-disable-next-line typescript/no-restricted-types -- RFC 0006 requires null for system-font stacks.
  readonly fallback: FontFallback | null;
};

/** Structured per-appearance accent values; `fg` is auto-derived when omitted. */
export type AccentSpec = {
  readonly solid: string;
  readonly fg?: string | undefined;
  readonly contrast?: string | undefined;
};

/** Either a shorthand hex/CSS colour string or a structured accent specification. */
export type AccentValue = string | AccentSpec;

/** One accent choice across light and dark appearances. */
export type AccentDefinition = Readonly<Record<ThemeName, AccentValue>>;

/** An accent choice with `solid`, `fg` and `contrast` all resolved. */
export type ResolvedAccent = {
  readonly solid: string;
  readonly fg: string;
  readonly contrast: string;
};

export type AccentChoiceValue = string | AccentSpec;

/** The complete, replaceable theme of a product. */
export type ThemeTokens = {
  readonly colors: Readonly<Record<string, ThemeColor>>;
  readonly wide: WideColors;
  readonly accents: Readonly<Record<string, AccentDefinition>>;
  readonly radii: Readonly<Record<string, number>>;
  readonly shadows: Readonly<Record<string, ThemedString>>;
  readonly fontFamily: Readonly<Record<"sans" | "mono", FontFamily>>;
  readonly nativeFontFamily: Readonly<Record<"sans" | "mono", NativeFontFamily>>;
};

/** The colour roles runtime code may rely on, resolved per platform and appearance. */
export type RuntimeColorValues = Readonly<Record<string, string>> & {
  readonly primary: string;
  readonly "bg.canvas": string;
};

export type PlatformColors = Readonly<
  Record<Platform, Readonly<Record<ThemeName, RuntimeColorValues>>>
>;

export type AccentChoices = Readonly<
  Record<string, Readonly<Record<ThemeName, AccentChoiceValue>>>
>;

type TextMetrics = { readonly size: number; readonly lineHeight: number };

export type TextStep = TextMetrics & {
  readonly weight?: number;
  readonly tracking?: number;
  readonly ios?: TextMetrics;
  readonly android?: TextMetrics;
};

/** A size in points; a few split per platform (`gutter`). */
export type SizeValue = number | Readonly<Record<Platform, number>>;

/** A foreground/background pair that must reach `min`:1 (WCAG 2.2) in both themes. */
export type ContrastPair = readonly [foreground: string, background: string, min: number];

export type TokenScales = {
  readonly typography: Readonly<Record<string, TextStep>>;
  /** Native-only text sizes. */
  readonly nativeTypography: Readonly<Record<string, TextStep>>;
  readonly sizes: Readonly<Record<string, SizeValue>>;
  readonly zIndex: Readonly<Record<string, number>>;
  readonly contrast: ReadonlyArray<ContrastPair>;
};

export type IconButtonSize = {
  readonly diameter: number;
  readonly glyph: number;
  readonly stroke: number;
};

/** The tokens only the org core defines. */
export type Foundation = {
  readonly fontWeights: Readonly<Record<string, number>>;
  /** Desktop web type at 640 CSS pixels and above. */
  readonly wideTypography: Readonly<Record<string, TextStep>>;
  readonly spacingUnit: number;
  readonly tracking: Readonly<Record<string, string>>;
  readonly aspect: Readonly<Record<string, string>>;
  readonly cornerRadiusFactor: number;
  readonly cornerShapeK: number;
  readonly breakpoints: Breakpoints;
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

export type CoreTokens = Foundation &
  TokenScales & {
    readonly theme: ThemeTokens;
  };

export type TokenExtension = Partial<
  TokenScales & Pick<ThemeTokens, "colors" | "wide" | "radii">
> & {
  readonly theme?: ThemeTokens;
};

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
