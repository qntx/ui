import { iconButton } from "./components";
import { unit } from "./primitives";
import type { CoreTokens } from "./schema";
import { neutralTheme } from "./theme";

const body = {
  size: 16,
  lineHeight: 24,
  weight: 400,
  tracking: 0,
  ios: { size: 17, lineHeight: 22 },
  android: { size: 16, lineHeight: 24 },
} as const;
const bodySmall = {
  size: 14,
  lineHeight: 20,
  weight: 400,
  tracking: 0,
  ios: { size: 15, lineHeight: 20 },
  android: { size: 14, lineHeight: 20 },
} as const;
const label = {
  size: 15,
  lineHeight: 20,
  weight: 500,
  tracking: 0,
  ios: { size: 16, lineHeight: 21 },
  android: { size: 14, lineHeight: 20 },
} as const;
const titleOne = {
  size: 26,
  lineHeight: 32,
  weight: 600,
  tracking: -0.015,
  ios: { size: 28, lineHeight: 34 },
  android: { size: 28, lineHeight: 36 },
} as const;

export const core = {
  theme: neutralTheme,
  iconButton,
  typography: {
    "2xs": { size: 11, lineHeight: 13 },
    xs: { size: 13, lineHeight: 16 },
    display: {
      size: 32,
      lineHeight: 40,
      weight: 600,
      tracking: -0.02,
      ios: { size: 34, lineHeight: 41 },
      android: { size: 36, lineHeight: 44 },
    },
    "title-1": titleOne,
    "title-2": {
      size: 22,
      lineHeight: 28,
      weight: 600,
      tracking: -0.01,
      ios: { size: 22, lineHeight: 28 },
      android: { size: 24, lineHeight: 32 },
    },
    "title-3": {
      size: 20,
      lineHeight: 24,
      weight: 600,
      tracking: 0,
      ios: { size: 20, lineHeight: 25 },
      android: { size: 22, lineHeight: 28 },
    },
    headline: {
      size: 17,
      lineHeight: 24,
      weight: 600,
      tracking: 0,
      ios: { size: 17, lineHeight: 22 },
      android: { size: 16, lineHeight: 24 },
    },
    reading: body,
    body,
    label,
    "body-sm": bodySmall,
    "label-sm": label,
    code: bodySmall,
    footnote: {
      size: 13,
      lineHeight: 16,
      weight: 400,
      tracking: 0,
      ios: { size: 13, lineHeight: 18 },
      android: { size: 12, lineHeight: 16 },
    },
    caption: {
      size: 12,
      lineHeight: 16,
      weight: 500,
      tracking: 0,
      ios: { size: 12, lineHeight: 16 },
      android: { size: 11, lineHeight: 16 },
    },
    "amount-hero": {
      size: 48,
      lineHeight: 56,
      weight: 700,
      tracking: -0.02,
      ios: { size: 44, lineHeight: 52 },
      android: { size: 48, lineHeight: 56 },
    },
    "amount-lg": titleOne,
    amount: { ...body, weight: 500 },
    md: { size: 16, lineHeight: 20 },
    lg: { size: 17, lineHeight: 24 },
    xl: { size: 20, lineHeight: 24 },
    "2xl": { size: 23, lineHeight: 28 },
    "3xl": { size: 31, lineHeight: 36 },
    "4xl": { size: 32, lineHeight: 38 },
    /** Display-scale numerals. */
    hero: { size: 56, lineHeight: 64 },
    /** The largest type: scene titles. */
    giant: { size: 72, lineHeight: 76 },
  },
  nativeTypography: {},
  wideTypography: {
    display: { size: 40, lineHeight: 48, weight: 600, tracking: 0 },
    "title-1": { size: 28, lineHeight: 36, weight: 600, tracking: 0 },
    "title-2": { size: 22, lineHeight: 28, weight: 600, tracking: 0 },
    "title-3": { size: 16, lineHeight: 24, weight: 600, tracking: 0 },
    headline: { size: 16, lineHeight: 24, weight: 600, tracking: 0 },
    reading: { size: 15, lineHeight: 24, weight: 400, tracking: 0 },
    body: { size: 14, lineHeight: 20, weight: 400, tracking: 0 },
    label: { size: 14, lineHeight: 20, weight: 500, tracking: 0 },
    "body-sm": { size: 13, lineHeight: 18, weight: 400, tracking: 0 },
    "label-sm": { size: 13, lineHeight: 18, weight: 500, tracking: 0 },
    code: { size: 13, lineHeight: 20, weight: 400, tracking: 0 },
    footnote: { size: 12, lineHeight: 16, weight: 500, tracking: 0 },
    caption: { size: 12, lineHeight: 16, weight: 500, tracking: 0 },
    "amount-hero": { size: 48, lineHeight: 56, weight: 700, tracking: 0 },
    "amount-lg": { size: 28, lineHeight: 36, weight: 600, tracking: 0 },
    amount: { size: 14, lineHeight: 20, weight: 500, tracking: 0 },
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
  /** Text pairs that must reach 4.5:1 (WCAG 2.2 AA) in both themes. */
  contrast: [
    ["fg.default", "bg.surface", 4.5],
    ["fg.default", "bg.canvas", 4.5],
    ["fg.default", "bg.subtle", 4.5],
    ["fg.secondary", "bg.surface", 4.5],
    ["fg.secondary", "bg.canvas", 4.5],
    ["fg.secondary", "bg.subtle", 4.5],
    ["fg.muted", "panel", 4.5],
    ["fg.muted", "bg.surface", 4.5],
    ["fg.muted", "bg.canvas", 4.5],
    ["fg.muted", "bg.subtle", 4.5],
    ["gain", "bg.surface", 4.5],
    ["gain", "bg.canvas", 4.5],
    ["gain", "bg.subtle", 4.5],
    ["loss", "bg.surface", 4.5],
    ["loss", "bg.canvas", 4.5],
    ["loss", "bg.subtle", 4.5],
    ["fg.iconMuted", "bg.surface", 4.5],
    ["fg.iconMuted", "bg.canvas", 4.5],
    ["fg.iconMuted", "bg.subtle", 4.5],
    ["danger", "bg.surface", 4.5],
    ["danger", "bg.canvas", 4.5],
    ["danger", "bg.subtle", 4.5],
    ["warning", "bg.surface", 4.5],
    ["warning", "bg.canvas", 4.5],
    ["warning", "bg.subtle", 4.5],
    ["onPrimary", "primary", 4.5],
    ["onToast", "toast", 4.5],
    ["danger.contrast", "danger.solid", 4.5],
  ],
  fontWeights: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
  },
  /** Tailwind's default spacing base (0.25rem/4px) pinned as an explicit token. */
  spacingUnit: unit,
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
