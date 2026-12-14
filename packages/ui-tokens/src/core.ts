import type { CoreTokens } from "./schema";

const colors = {
  surface: { light: "#F5F5F5", dark: "#1A1A1A" },
  surfaceRaised: { light: "#FFFFFF", dark: "#1E1E1E" },
  hover: { light: "rgba(0,0,0,0.04)", dark: "rgba(255,255,255,0.05)" },
  pressed: { light: "rgba(0,0,0,0.08)", dark: "rgba(255,255,255,0.10)" },
  /** The hover dim laid over avatars and media — 10% ink in either theme. */
  shade: { light: "rgba(0,0,0,0.10)", dark: "rgba(255,255,255,0.10)" },
  line: {
    light: { web: "#EBEBEB", native: "#D9D9D9" },
    dark: { web: "#2A2A2A", native: "#323233" },
  },
  lineStrong: { light: "#D4D4D4", dark: "#3A3A3A" },
  ink: { light: "#0A0A0A", dark: "#F3F5F7" },
  inkSecondary: { light: "#424242", dark: "#CCCCCC" },
  // Light: deriveContrast("#737373", surface, 4.5). Dark: deriveContrast("#7D7D7D", "#262626", 4.5).
  muted: { light: "#707070", dark: "#8C8C8C" },
  /** Icon-only secondary color — heavier than `muted` so stroked glyphs keep presence. */
  iconMuted: { light: "#5F6368", dark: "#8E9399" },
  primary: { light: "#0A0A0A", dark: "#F3F5F7" },
  primaryHover: { light: "#272727", dark: "#D4D6D7" },
  onPrimary: { light: "#FFFFFF", dark: "#101010" },
  danger: { light: "#E12E2A", dark: "#FF453A" },
  /**
   * Money received, price up and success states. Light: deriveContrast("#008932", surface, 4.5);
   * dark: the iOS system green, which already reaches 4.5:1 against surface.
   */
  gain: { light: "#00822F", dark: "#30D158" },
  /**
   * Price down only — failure and danger stay `danger`. Light: deriveContrast("#E12E2A", surface,
   * 4.5).
   */
  loss: { light: "#DA2423", dark: "#FF453A" },
  /** Warning text and marks — distinct from destructive danger. */
  warning: { light: "#905400", dark: "#FFB020" },
  /** Content drawn on `danger-fill` — fixed white in both themes. */
  onDanger: { light: "#FFFFFF", dark: "#FFFFFF" },
  toast: { light: "#0A0A0A", dark: "#F3F5F7" },
  onToast: { light: "#FFFFFF", dark: "#101010" },
  /** Full-bleed media surfaces — fixed black in both themes. */
  scrim: { light: "#000000", dark: "#000000" },
  /** Content drawn over a dark media scrim — fixed white in both themes. */
  onScrim: { light: "#FFFFFF", dark: "#FFFFFF" },
  /** Translucent control pills over the media scrim — 15% white in both themes. */
  scrimPill: { light: "rgba(255,255,255,0.15)", dark: "rgba(255,255,255,0.15)" },
  /** Opaque-enough badge chip over bright media — 60% black in both themes. */
  scrimBadge: { light: "rgba(0,0,0,0.6)", dark: "rgba(0,0,0,0.6)" },
  /** The dimming veil over withheld sensitive media — 35% black in both themes. */
  scrimVeil: { light: "rgba(0,0,0,0.35)", dark: "rgba(0,0,0,0.35)" },
  focus: { light: "rgba(10,10,10,0.4)", dark: "rgba(243,245,247,0.5)" },
  glass: { light: "rgba(255,255,255,0.85)", dark: "rgba(16,16,16,0.75)" },
  /** The bright edge a glass surface draws on its top side. */
  glassHighlight: { light: "rgba(0,0,0,0.06)", dark: "rgba(255,255,255,0.15)" },
  overlay: { light: "rgba(0,0,0,0.4)", dark: "rgba(0,0,0,0.5)" },
  /**
   * Accent for switches, checkmarks, selections and status text: the default (`green`) of
   * `accents`.
   */
  accent: { light: "#008932", dark: "#30D158" },
  /** The base layer: every page and card-stack background (#E7E7E7 light, black dark). */
  base: { light: "#E7E7E7", dark: "#000000" },
  /** Drawers: the card colour, so a drawer reads as one card beside the page. */
  panel: { light: "#FFFFFF", dark: "#161616" },
  /** Every card on the base layer (white light, #161616 dark). */
  card: { light: "#FFFFFF", dark: "#161616" },
} as const;

/**
 * The org core tokens. A token is core when a `@qntx/ui` module uses it or it belongs to a generic
 * scale; product roles are added with `extendTokens`.
 */
export const core = {
  palette: {
    red: "#F4212E",
    white: "#FFFFFF",
    black: "#0A0A0A",
  },
  colors,
  /**
   * From `breakpoints.sm` the web floor takes the card colour and `line` its native value (the
   * lighter web value fades out once hairlines are all that separate card from floor).
   */
  wide: {
    light: { base: colors.card.light, line: colors.line.light.native },
    dark: { base: colors.card.dark, line: colors.line.dark.native },
  },
  /**
   * SET-ACCENT. `green` is the default. `graphite` is a neutral grey, not the near-black/near-white
   * `primary`, so the switch thumb stays visible on its track in dark mode. Light green and blue
   * derive from the iOS system colours `#34C759` and `#007AFF` through `deriveContrast(source,
   * card, 4.5)` because accent also renders status text; the dark values already pass unchanged.
   */
  accents: {
    green: { light: "#008932", dark: "#30D158" },
    blue: { light: "#0072EE", dark: "#0A84FF" },
    graphite: { light: "#6E6E73", dark: "#98989D" },
  },
  typography: {
    "2xs": { size: 11, lineHeight: 13 },
    xs: { size: 13, lineHeight: 16 },
    body: { size: 15, lineHeight: 20 },
    md: { size: 16, lineHeight: 20 },
    lg: { size: 17, lineHeight: 24 },
    xl: { size: 20, lineHeight: 24 },
    "2xl": { size: 23, lineHeight: 28 },
    "3xl": { size: 31, lineHeight: 36 },
    "4xl": { size: 32, lineHeight: 38 },
    /** Display-scale numerals. */
    hero: { size: 56, lineHeight: 64 },
    /** Card titles large enough to wrap to two lines inside a card. */
    display: { size: 44, lineHeight: 46 },
    /** The largest type: scene titles. */
    giant: { size: 72, lineHeight: 76 },
  },
  nativeTypography: {},
  radii: {
    sm: 4,
    md: 8,
    lg: 12,
    xl: 16,
    /** A block directly inside a card: the card's radius less the 12pt inset. */
    block: 24,
    /** A block inside a block, and deeper: one more 12pt inset in. */
    nested: 12,
    /**
     * A card: its 12pt padding plus the 24pt radius of a 48pt avatar in its top-left corner, so the
     * corner is concentric with the avatar.
     */
    card: 36,
    /** Floating panels and sheets: 22pt padding around a 44pt round button (22 + 22). */
    sheet: 44,
    full: 9999,
  },
  sizes: {
    /** The app shell's central content column. */
    main: 600,
    rail: 350,
    header: 53,
    tab: 53,
    nativeHeader: 44,
    fab: 56,
    modal: 600,
    hoverCard: 300,
    navLogo: 50,
    /** Content edge inset: 16px on web, 12px on native. */
    gutter: { web: 16, native: 12 },
  },
  zIndex: {
    content: 0,
    header: 10,
    tabbar: 20,
    fab: 30,
    popover: 40,
    modal: 50,
    toast: 60,
  },
  shadows: {
    float: {
      light: "rgba(0,0,0,0.08) 0 2px 12px",
      dark: "transparent 0 0 0",
    },
    popover: {
      light: "rgba(101,119,134,0.2) 0 0 15px, rgba(101,119,134,0.15) 0 0 3px 1px",
      dark: "rgba(255,255,255,0.2) 0 0 15px, rgba(255,255,255,0.15) 0 0 3px 1px",
    },
  },
  /**
   * Text pairs that must reach 4.5:1 (WCAG 2.2 AA) in both themes. `danger` holds AA where it is
   * listed here but not on the lighter `base`/`surface` fills — retuning it is a visual-language
   * decision, not a mechanical remap.
   */
  contrast: [
    ["ink", "card", 4.5],
    ["ink", "base", 4.5],
    ["ink", "surface", 4.5],
    ["inkSecondary", "card", 4.5],
    ["inkSecondary", "base", 4.5],
    ["inkSecondary", "surface", 4.5],
    ["muted", "panel", 4.5],
    ["muted", "card", 4.5],
    ["muted", "surface", 4.5],
    ["gain", "card", 4.5],
    ["gain", "surface", 4.5],
    ["loss", "card", 4.5],
    ["loss", "surface", 4.5],
    ["iconMuted", "card", 4.5],
    ["iconMuted", "base", 4.5],
    ["iconMuted", "surface", 4.5],
    ["danger", "card", 4.5],
    ["warning", "card", 4.5],
    ["warning", "base", 4.5],
    ["warning", "surface", 4.5],
    ["onPrimary", "primary", 4.5],
    ["onToast", "toast", 4.5],
    ["onDanger", "dangerFill", 4.5],
  ],
  fontWeights: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
  },
  fontFamily: {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
    mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
  },
  /**
   * RN resolves `fontFamily` as a single name — a CSS fallback stack hits no family and silently
   * renders the proportional system font. The Uniwind stylesheet emits these as platform-scoped
   * vars: `ios` is also the `@theme` default so an unmatched platform still gets a real family.
   */
  nativeFontFamily: {
    sans: { ios: "System", android: "sans-serif" },
    mono: { ios: "Menlo", android: "monospace" },
  },
  /** Tailwind's default spacing base (0.25rem/4px) pinned as an explicit token. */
  spacingUnit: 4,
  tracking: {
    tight: "-0.025em",
    wide: "0.025em",
    wider: "0.05em",
    /** The fixed-width bullet mask at display and hero amount sizes. */
    mask: "0.12em",
    /** Resets a tight-tracked parent — the unit after a hero or display amount. */
    normal: "0em",
  },
  aspect: {
    video: "16 / 9",
  },
  // CSS `superellipse(K)` (exponent 2^K) fitted by least squares to Apple's continuous corner
  // (PaintCode's iOS 7+ path): border-radius 1.274·r and K = 1.43 give 0.11pt RMS / 1pt max error
  // at r = 32; browsers without superellipse corners keep the plain arc at r.
  cornerRadiusFactor: 1.274,
  cornerShapeK: 1.43,
  breakpoints: {
    sm: 500,
    md: 1005,
    lg: 1095,
    xl: 1282,
  },
  /**
   * Icon-button scale: each size is one circle diameter, one glyph box and one stroke; every size
   * keeps a 44pt hit area.
   */
  iconButton: {
    hitArea: 44,
    sizes: {
      xl: { diameter: 52, glyph: 24, stroke: 2 },
      lg: { diameter: 44, glyph: 22, stroke: 2 },
      chat: { diameter: 40, glyph: 20, stroke: 1.8 },
      send: { diameter: 34, glyph: 17, stroke: 1.8 },
      md: { diameter: 36, glyph: 18, stroke: 1.8 },
      sm: { diameter: 28, glyph: 14, stroke: 1.6 },
      xs: { diameter: 20, glyph: 10, stroke: 1.5 },
    },
  },
  /**
   * Dynamic Type caps: `content` for body text; `chrome` caps top-bar titles, matching the iOS
   * navigation bar title, which grows ≈1.2× at accessibility sizes while bars keep their height;
   * `display` is display type sized to its layout, which keeps its designed size.
   */
  fontScale: { content: 1.35, chrome: 1.2, display: 1 },
  /**
   * SET-FONT-SIZE (web only): the text-size setting's multiplier applied to every `--text-*` size
   * and line height. Native text follows the system's Dynamic Type / font scale instead.
   */
  textScales: { small: 0.9375, default: 1, large: 1.125, larger: 1.25 },
  motion: {
    // `hover` is the quick 120ms fill fade on rows, avatar shades and nav pills.
    duration: { hover: 120, fast: 150, base: 200, slow: 300 },
    easing: {
      standard: "cubic-bezier(0.2, 0, 0, 1)",
      /** Tailwind's default transition curve, pinned so `transition-*` resolves to our token. */
      inOut: "cubic-bezier(0.4, 0, 0.2, 1)",
    },
    /** Tailwind's `animate-pulse`, pinned so the skeleton resolves to our token. */
    animate: { pulse: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite" },
    spring: {
      // Buttons and toggles.
      snappy: { damping: 50, stiffness: 400 },
      // Card lifts and drawers.
      soft: { dampingRatio: 1, duration: 350 },
    },
    /** Press feedback per control class. */
    press: {
      /** Scale held while pressed: independent controls and feed cards. Rows do not scale. */
      scale: { control: 0.96, card: 0.99 },
      /** Opacity a control dims to instead of scaling when Reduce Motion is on. */
      reducedMotionOpacity: 0.7,
      /**
       * Pt beyond the bounds a held finger may drift and keep the press (RN pressRetentionOffset,
       * all sides).
       */
      retention: 24,
    },
  },
} as const satisfies CoreTokens;

export type Core = typeof core;
