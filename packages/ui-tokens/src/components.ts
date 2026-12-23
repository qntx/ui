import { unit } from "./primitives";
import type { Brand } from "./schema";

export const controls = {
  sm: { height: 8 * unit, padding: 3 * unit },
  md: { height: 9 * unit, padding: 4 * unit },
  lg: { height: 11 * unit, padding: 5 * unit },
} as const;

export function components(brand: Brand): {
  radii: Brand["radii"] &
    Record<"sm" | "md" | "lg" | "xl" | "sheet" | "full" | "control" | "field", number>;
  shadows: Brand["materials"]["shadows"];
} {
  return {
    radii: {
      sm: unit,
      md: 2 * unit,
      lg: 3 * unit,
      xl: 4 * unit,
      ...brand.radii,
      sheet: 44,
      full: 9999,
      control: 9999,
      field: 3 * unit,
    },
    shadows: brand.materials.shadows,
  };
}

export const iconButton = {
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
} as const;
