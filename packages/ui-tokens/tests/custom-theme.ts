import { core } from "../src/core";
import type { ThemeTokens } from "../src/schema";

/** The fictional consumer theme shared by the strict emitter tests. */
export const customTheme = {
  ...core.theme,
  colors: {
    ...core.theme.colors,
    "bg.canvas": {
      light: { web: "#F7F4EE", native: "#F5F1EA" },
      dark: { web: "#101614", native: "#0D120F" },
    },
  },
  wide: {
    light: { "bg.canvas": "#FFFFFF" },
    dark: { "bg.canvas": "#171717" },
  },
  accents: {
    copper: { light: "#8A4B16", dark: "#F2A35E" },
  },
  radii: { ...core.theme.radii, card: 18 },
  fontFamily: {
    sans: { stack: "system-ui, sans-serif", fallback: null },
    mono: { stack: "ui-monospace, monospace", fallback: null },
  },
  nativeFontFamily: {
    sans: { ios: "Helvetica Neue", android: "sans-serif-medium" },
    mono: { ios: "Courier", android: "monospace" },
  },
} as const satisfies ThemeTokens;
