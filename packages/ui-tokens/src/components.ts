import { unit } from "./primitives";

export const controls = {
  sm: { height: 8 * unit, padding: 3 * unit },
  md: { height: 9 * unit, padding: 4 * unit },
  lg: { height: 11 * unit, padding: 5 * unit },
} as const;

/** Compact desktop controls; phone web and native keep `controls`. */
export const wideControls = {
  sm: { height: 7 * unit, padding: 2 * unit },
  md: { height: 8 * unit, padding: 3 * unit },
  lg: { height: 10 * unit, padding: 4 * unit },
} as const;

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
