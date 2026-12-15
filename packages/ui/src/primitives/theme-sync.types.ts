import type { ThemePreference } from "../theme";

/** SET-ACCENT values — the keys of the `accents` token table. */
export type AccentName = "green" | "blue" | "graphite";

/** SET-FONT-SIZE values — the keys of the `textScales` token table (web only). */
export type TextSize = "small" | "default" | "large" | "larger";

export type ThemeSyncProps = {
  theme: ThemePreference;
  accent: AccentName;
  /** Applied on web only; native text follows the system font size. */
  textSize: TextSize;
  /** Runs once the theme has applied and the re-render it caused has committed. */
  onApplied?: (() => void) | undefined;
};
