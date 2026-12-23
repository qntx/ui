import { components } from "../components";
import { deriveContrast } from "../derive";
import { black, white } from "../primitives";
import { roles } from "../roles";
import type { Brand, BrandTokens } from "../schema";

const brand = {
  name: "meowl",
  neutralHue: "mono",
  accentHue: 145,
  radii: { card: 36, block: 24, nested: 12 },
  materials: {
    glass: { light: "rgba(255,255,255,0.85)", dark: "rgba(16,16,16,0.75)" },
    /** The bright edge a glass surface draws on its top side. */
    glassHighlight: { light: "rgba(0,0,0,0.06)", dark: "rgba(255,255,255,0.15)" },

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
  },
} as const satisfies Brand;

const accents = {
  green: { light: deriveContrast("#34C759", white, 4.5), dark: "#30D158" },
  blue: { light: deriveContrast("#007AFF", white, 4.5), dark: "#0A84FF" },
  graphite: { light: "#6E6E73", dark: "#98989D" },
};

const surface = { light: white, dark: "#161616" };
const line = {
  light: { web: "#EBEBEB", native: "#D9D9D9" },
  dark: { web: "#2A2A2A", native: "#323233" },
};

export const meowl = {
  ...components(brand),
  accents,
  fontFamily: {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
    mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
  },

  colors: roles(brand, {
    canvas: { light: "#E7E7E7", dark: "#000000" },
    surface,
    line,
    subtle: { light: "#F5F5F5", dark: "#1A1A1A" },
    raised: { light: white, dark: "#1E1E1E" },
    strong: { light: "#D4D4D4", dark: "#3A3A3A" },
    ink: { light: black, dark: "#F3F5F7" },
    secondary: { light: "#424242", dark: "#CCCCCC" },
    muted: { light: "#707070", dark: "#8C8C8C" },
    iconMuted: { light: "#5F6368", dark: "#8E9399" },
    primaryHover: { light: "#272727", dark: "#D4D6D7" },
    onPrimary: { light: white, dark: "#101010" },
    danger: { light: "#E12E2A", dark: "#FF453A" },
    red: "#F4212E",
    gain: accents.green,
    warning: { light: "#905400", dark: "#FFB020" },
    focus: { light: "rgba(10,10,10,0.4)", dark: "rgba(243,245,247,0.5)" },
    accent: accents.green,
  }),
  wide: {
    light: { "bg.canvas": surface.light, "border.subtle": line.light.native },
    dark: { "bg.canvas": surface.dark, "border.subtle": line.dark.native },
  },
} as const satisfies BrandTokens;
