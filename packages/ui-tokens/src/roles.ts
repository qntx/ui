import type { AccentChoices, ResolvedAccent, ThemeName } from "./schema";

/** Resolve a saved choice's solid colour against the primary for the current appearance. */
export function resolveAccent(
  choices: AccentChoices,
  choice: string | undefined,
  theme: ThemeName,
  primary: string,
): string {
  const selected =
    choice !== undefined && Object.hasOwn(choices, choice) ? choices[choice]?.[theme] : undefined;
  if (selected === undefined) {
    return primary;
  }
  return typeof selected === "string" ? selected : selected.solid;
}

/** Resolve a saved choice's `solid`, `fg` and `contrast` colours against the fallback accent. */
export function resolveAccentTokens(
  choices: AccentChoices,
  choice: string | undefined,
  theme: ThemeName,
  fallback: ResolvedAccent,
): ResolvedAccent {
  const selected =
    choice !== undefined && Object.hasOwn(choices, choice) ? choices[choice]?.[theme] : undefined;
  if (selected === undefined) {
    return fallback;
  }
  if (typeof selected === "string") {
    return { solid: selected, fg: selected, contrast: fallback.contrast };
  }
  return {
    solid: selected.solid,
    fg: selected.fg ?? selected.solid,
    contrast: selected.contrast ?? fallback.contrast,
  };
}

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
