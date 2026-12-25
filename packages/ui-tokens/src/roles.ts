import { deriveContrast } from "./derive";
import { alpha, blue, grass, red, scale, white } from "./primitives";
import type { Brand, ThemeColor, ThemedString } from "./schema";

export const stems = {
  "bg.canvas": "base",
  "bg.surface": "card",
  "bg.subtle": "surface",
  "bg.raised": "surfaceRaised",
  "bg.hover": "hover",
  "bg.active": "pressed",
  "border.subtle": "line",
  "border.strong": "lineStrong",
  "fg.default": "ink",
  "fg.secondary": "inkSecondary",
  "fg.muted": "muted",
  "fg.iconMuted": "iconMuted",
  "accent.solid": "accent",
  "danger.solid": "dangerFill",
  "danger.soft": "dangerTint",
  "danger.contrast": "onDanger",
  "focus.ring": "focus",
  "overlay.scrim": "overlay",
  "bg.muted": undefined,
  shade: undefined,
  "border.default": undefined,
  primary: undefined,
  primaryHover: undefined,
  onPrimary: undefined,
  danger: undefined,
  "danger.border": undefined,
  gain: undefined,
  gainTint: undefined,
  loss: undefined,
  warning: undefined,
  warningTint: undefined,
  "info.soft": undefined,
  "success.soft": undefined,
  toast: undefined,
  onToast: undefined,
  scrim: undefined,
  onScrim: undefined,
  scrimPill: undefined,
  scrimBadge: undefined,
  scrimVeil: undefined,
  glass: undefined,
  glassHighlight: undefined,
  "accent.fg": undefined,
  "accent.soft": undefined,
  "accent.softHover": undefined,
  "accent.active": undefined,
  "accent.border": undefined,
  "accent.contrast": undefined,
  "accent.solidHover": undefined,
  panel: undefined,
} as const;

export type RoleColors = Readonly<Record<keyof typeof stems, ThemeColor>>;

type Palette = Readonly<
  Record<"canvas" | "surface" | "subtle" | "ink" | "danger" | "gain" | "warning", ThemedString> &
    Record<
      | "line"
      | "strong"
      | "raised"
      | "secondary"
      | "muted"
      | "iconMuted"
      | "primaryHover"
      | "onPrimary"
      | "focus"
      | "accent",
      ThemeColor
    > & { red: string }
>;

const both = (color: string) => ({ light: color, dark: color });
const tint = (color: ThemedString) => ({ light: `${color.light}1A`, dark: `${color.dark}1A` });

export function roles(brand: Brand, p: Palette): RoleColors {
  const neutral = scale(brand.neutralHue, true);
  const accent = brand.accentHue === "ink" ? neutral : scale(brand.accentHue);
  const text = (source: ThemedString) => ({
    light: deriveContrast(source.light, p.canvas.light, 4.5),
    dark: deriveContrast(source.dark, p.subtle.dark, 4.5),
  });
  const gain = text(p.gain);
  return {
    "bg.canvas": p.canvas,
    "bg.surface": p.surface,
    "bg.subtle": p.subtle,
    "bg.raised": p.raised,
    "bg.muted": neutral(3),
    "bg.hover": { light: alpha("black", "0.04"), dark: alpha("white", "0.05") },
    "bg.active": { light: alpha("black", "0.08"), dark: alpha("white", "0.10") },
    shade: { light: alpha("black", "0.10"), dark: alpha("white", "0.10") },
    "border.subtle": p.line,
    "border.default": neutral(7),
    "border.strong": p.strong,
    "fg.default": p.ink,
    "fg.secondary": p.secondary,
    "fg.muted": p.muted,
    "fg.iconMuted": p.iconMuted,
    primary: p.ink,
    primaryHover: p.primaryHover,
    onPrimary: p.onPrimary,
    danger: text(p.danger),
    "danger.solid": both(deriveContrast(p.red, white, 4.5)),
    "danger.soft": tint(p.danger),
    "danger.contrast": both(white),
    "danger.border": red(8),
    gain,
    gainTint: tint(gain),
    loss: text(p.danger),
    warning: p.warning,
    warningTint: tint(p.warning),
    "info.soft": blue(3),
    "success.soft": grass(3),
    toast: p.ink,
    onToast: p.onPrimary,
    scrim: both("#000000"),
    onScrim: both(white),
    scrimPill: both(alpha("white", "0.15")),
    scrimBadge: both(alpha("black", "0.6")),
    scrimVeil: both(alpha("black", "0.35")),
    "focus.ring": p.focus,
    glass: brand.materials.glass,
    glassHighlight: brand.materials.glassHighlight,
    "overlay.scrim": { light: alpha("black", "0.4"), dark: alpha("black", "0.5") },
    "accent.solid": p.accent,
    "accent.fg": brand.accentHue === "ink" ? p.ink : accent(11),
    "accent.soft": accent(3),
    "accent.softHover": accent(4),
    "accent.active": accent(5),
    "accent.border": accent(8),
    "accent.contrast": brand.accentHue === "ink" ? neutral(1) : { light: white, dark: "#171717" },
    "accent.solidHover": brand.accentHue === "ink" ? p.primaryHover : accent(10),
    panel: p.surface,
  } as const;
}
