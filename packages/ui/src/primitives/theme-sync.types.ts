import type { AccentChoices, Breakpoints, PlatformColors, WideColors } from "@qntx/ui-tokens";

import type { ThemePreference } from "../theme";

/** The generated runtime values of the one built theme. */
export type ThemeSyncTokens = {
  readonly colors: PlatformColors;
  readonly wide: WideColors;
  readonly breakpoints: Breakpoints;
  readonly accents: AccentChoices;
};

/** SET-FONT-SIZE values — the keys of the `textScales` token table (web only). */
export type TextSize = "small" | "default" | "large" | "larger";

export type ThemeSyncProps = {
  theme: ThemePreference;
  /** The saved accent choice. A missing or unknown choice uses the theme's primary. */
  accent?: string | undefined;
  /** The generated values of the one built theme; omitted uses the neutral default. */
  tokens?: ThemeSyncTokens | undefined;
  /** Applied on web only; native text follows the system font size. */
  textSize: TextSize;
  /** Runs once the theme has applied and the re-render it caused has committed. */
  onApplied?: (() => void) | undefined;
};
