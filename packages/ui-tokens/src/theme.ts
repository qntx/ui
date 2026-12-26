import { alpha, blue, grass, scale } from "./primitives";
import type { FontFallback, ThemeColor, ThemedString, ThemeTokens } from "./schema";

const both = (color: string): ThemeColor => ({ light: color, dark: color });

/** An eight-percent tint of a six-digit hex colour, as the diff line backing of RFC 0006. */
const tint = (color: ThemedString): ThemeColor => ({
  light: `${color.light}14`,
  dark: `${color.dark}14`,
});

const interFallback = {
  family: "Inter Fallback",
  local: ["Arial", "Liberation Sans"],
  sizeAdjust: "107.119387%",
  ascentOverride: "90.436478%",
  descentOverride: "22.517954%",
  lineGapOverride: "0%",
} as const satisfies FontFallback;

const monoFallback = {
  family: "Geist Mono Fallback",
  local: ["Courier New", "Liberation Mono"],
  sizeAdjust: "99.983727%",
  ascentOverride: "100.516357%",
  descentOverride: "29.504801%",
  lineGapOverride: "0%",
} as const satisfies FontFallback;

const neutral = scale("mono", true);
const ink = { light: "#171717", dark: "#F5F5F5" } as const;
const surface = { light: "#FFFFFF", dark: "#171717" } as const;
const onPrimary = { light: "#FFFFFF", dark: "#111111" } as const;
const danger = { light: "#931C24", dark: "#FFBABC" } as const;
const success = { light: "#125729", dark: "#9EE6AE" } as const;
const warning = { light: "#684200", dark: "#FFDA91" } as const;

/** The one product-free default: the neutral table of RFC 0006 §3. */
export const neutralTheme = {
  colors: {
    "bg.canvas": { light: "#F7F7F7", dark: "#111111" },
    "bg.surface": surface,
    "bg.subtle": { light: "#F2F2F2", dark: "#262626" },
    "bg.raised": { light: "#FFFFFF", dark: "#222222" },
    "bg.muted": { light: "#EDEDED", dark: "#2C2C2C" },
    "bg.hover": { light: alpha("black", "0.04"), dark: alpha("white", "0.06") },
    "bg.active": { light: alpha("black", "0.08"), dark: alpha("white", "0.10") },
    shade: { light: alpha("black", "0.10"), dark: alpha("white", "0.10") },
    "border.subtle": { light: alpha("black", "0.06"), dark: alpha("white", "0.08") },
    "border.default": { light: "#737373", dark: "#999999" },
    "border.strong": { light: alpha("black", "0.10"), dark: alpha("white", "0.12") },
    "fg.default": ink,
    "fg.secondary": { light: "#404040", dark: "#D6D6D6" },
    "fg.muted": { light: "#555555", dark: "#BDBDBD" },
    "fg.iconMuted": { light: "#555555", dark: "#BDBDBD" },
    primary: ink,
    primaryHover: { light: "#303030", dark: "#DEDEDE" },
    onPrimary,
    danger,
    "danger.solid": { light: "#B4232B", dark: "#DE2F39" },
    "danger.soft": tint(danger),
    "danger.contrast": both("#FFFFFF"),
    "danger.border": { light: "#B4232B", dark: "#EC5D5E" },
    gain: success,
    gainTint: tint(success),
    loss: danger,
    warning,
    warningTint: tint(warning),
    "info.soft": blue(3),
    "success.soft": grass(3),
    toast: ink,
    onToast: onPrimary,
    scrim: both("#000000"),
    onScrim: both("#FFFFFF"),
    scrimPill: both(alpha("white", "0.15")),
    scrimBadge: both(alpha("black", "0.6")),
    scrimVeil: both(alpha("black", "0.35")),
    "focus.ring": { light: "#404040", dark: "#D6D6D6" },
    glass: surface,
    glassHighlight: { light: alpha("black", "0.06"), dark: alpha("white", "0.08") },
    "overlay.scrim": { light: alpha("black", "0.32"), dark: alpha("black", "0.56") },
    "accent.solid": ink,
    "accent.fg": ink,
    "accent.soft": neutral(3),
    "accent.softHover": neutral(4),
    "accent.active": neutral(5),
    "accent.border": { light: "#737373", dark: "#999999" },
    "accent.contrast": onPrimary,
    "accent.solidHover": { light: "#303030", dark: "#DEDEDE" },
    panel: surface,
  },
  wide: { light: {}, dark: {} },
  accents: {},
  radii: {
    sm: 4,
    md: 6,
    lg: 8,
    xl: 16,
    card: 12,
    block: 12,
    nested: 6,
    sheet: 16,
    full: 9999,
    control: 8,
    field: 8,
  },
  shadows: {
    float: {
      light: "rgba(0,0,0,0) 0 0 0",
      dark: "rgba(0,0,0,0) 0 0 0",
    },
    popover: {
      light: "rgba(0,0,0,0.06) 0 2px 4px, rgba(0,0,0,0.10) 0 8px 24px",
      dark: "rgba(0,0,0,0.24) 0 2px 4px, rgba(0,0,0,0.32) 0 8px 24px",
    },
  },
  fontFamily: {
    sans: {
      stack: 'Inter, "Inter Fallback", sans-serif',
      fallback: interFallback,
    },
    mono: {
      stack: '"Geist Mono", "Geist Mono Fallback", monospace',
      fallback: monoFallback,
    },
  },
  /**
   * RN resolves `fontFamily` as a single name — a CSS fallback stack hits no family and silently
   * renders the proportional system font. `ios` is also the `@theme` default so an unmatched
   * platform still gets a real family.
   */
  nativeFontFamily: {
    sans: { ios: "System", android: "sans-serif" },
    mono: { ios: "Menlo", android: "monospace" },
  },
} as const satisfies ThemeTokens;
