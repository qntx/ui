import type { ColorValue } from "../host.types";

const HEX = /^#([0-9a-f]{3,8})$/iu;
const FUNC = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/iu;

function parseRgb(color: string): [number, number, number] | undefined {
  const hex = HEX.exec(color)?.[1];
  if (hex !== undefined) {
    const full =
      hex.length <= 4
        ? hex
            .slice(0, 3)
            .split("")
            .map((char) => `${char}${char}`)
            .join("")
        : hex.slice(0, 6);
    return [
      Number.parseInt(full.slice(0, 2), 16),
      Number.parseInt(full.slice(2, 4), 16),
      Number.parseInt(full.slice(4, 6), 16),
    ];
  }
  const func = FUNC.exec(color);
  if (func !== null) {
    return [Number(func[1]), Number(func[2]), Number(func[3])];
  }
  return undefined;
}

/**
 * `rgba(r,g,b,a)` string for a resolved color — overlay tints carry their own alpha. Handles the
 * hex and `rgb()/rgba()` strings uniwind emits; anything else passes through unchanged (alpha 1).
 */
export function withAlpha(color: ColorValue | undefined, alpha: number): string {
  const rgb = typeof color === "string" ? parseRgb(color) : undefined;
  if (rgb === undefined) {
    return typeof color === "string" ? color : "transparent";
  }
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
}
