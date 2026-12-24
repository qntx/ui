import { components } from "../components";
import { srgbHex } from "../derive";
import { amber, grass, red, scale, white } from "../primitives";
import type { RoleColors } from "../roles";
import { roles } from "../roles";
import type { Brand, BrandTokens, ThemeColor } from "../schema";

function srgb(value: ThemeColor) {
  return {
    light: typeof value.light === "string" ? value.light : value.light.native,
    dark: typeof value.dark === "string" ? value.dark : value.dark.native,
  };
}

export function resolveBrand(brand: Brand): BrandTokens & { colors: RoleColors } {
  const mono = scale(brand.neutralHue, true);
  const ink = srgb(mono(12));
  const accent = brand.accentHue === "ink" ? ink : scale(brand.accentHue)(9);
  const surface = { light: white, dark: srgbHex(0.195, 0, 0) };
  return {
    ...components(brand),
    fontFamily: {
      sans: 'Inter, "Inter Fallback", sans-serif',
      mono: '"Geist Mono", "Geist Mono Fallback", monospace',
    },
    fontFallback: {
      sans: {
        family: "Inter Fallback",
        local: ["Arial", "Liberation Sans"],
        sizeAdjust: "107.119387%",
        ascentOverride: "90.436478%",
        descentOverride: "22.517954%",
        lineGapOverride: "0%",
      },
      mono: {
        family: "Geist Mono Fallback",
        local: ["Courier New", "Liberation Mono"],
        sizeAdjust: "99.983727%",
        ascentOverride: "100.516357%",
        descentOverride: "29.504801%",
        lineGapOverride: "0%",
      },
    },
    wide: { light: {}, dark: {} },
    accents: {},
    colors: roles(brand, {
      surface,
      canvas: { light: srgbHex(0.965, 0, 0), dark: srgbHex(0.13, 0, 0) },
      subtle: srgb(mono(2)),
      raised: mono(3),
      line: { light: mono(6).light, dark: "#4F4F4F" },
      strong: mono(8),
      ink,
      secondary: mono(11),
      muted: mono(11),
      iconMuted: mono(11),
      primaryHover: { light: srgbHex(0.1, 0, 0), dark: srgbHex(0.995, 0, 0) },
      onPrimary: mono(1),
      danger: srgb(red(11)),
      red: srgb(red(9)).light,
      gain: srgb(grass(11)),
      warning: srgb(amber(11)),
      focus: mono(11),
      accent,
    }),
  } as const satisfies BrandTokens;
}

export const qntx = resolveBrand({
  name: "qntx",
  neutralHue: "mono",
  accentHue: "ink",
  radii: { card: 20, block: 12, nested: 8 },
  materials: {
    glass: { light: "rgba(255,255,255,0.78)", dark: "rgba(21,21,21,0.78)" },
    glassHighlight: { light: "rgba(255,255,255,0.6)", dark: "rgba(255,255,255,0.15)" },
    shadows: {
      float: {
        light: "0 1px 2px rgba(0,0,0,0.05), 0 4px 12px rgba(0,0,0,0.05)",
        dark: "inset 0 1px rgba(255,255,255,0.1), 0 0 0 1px rgba(255,255,255,0.15)",
      },
      popover: {
        light: "0 12px 32px -8px rgba(0,0,0,0.16), 0 2px 6px rgba(0,0,0,0.05)",
        dark: "0 12px 32px -8px rgba(0,0,0,0.16), 0 2px 6px rgba(0,0,0,0.05)",
      },
    },
  },
});
