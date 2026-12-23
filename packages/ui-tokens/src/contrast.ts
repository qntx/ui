import { contrastRatio, resolveTable } from "./derive";
import type { Tokens } from "./schema";

/** All WCAG failures for the supplied brands, including product pairs and each accent choice. */
export function contrastViolations(tokens: Tokens): string[] {
  const failures: string[] = [];
  for (const [name, brand] of Object.entries(tokens.brands)) {
    for (const theme of ["light", "dark"] as const) {
      const colors = resolveTable(brand.colors, theme, "web");
      const check = (
        label: string,
        fg: string | undefined,
        bg: string | undefined,
        min: number,
      ): void => {
        const pair = `${name} ${theme} ${label}`;
        if (fg === undefined || bg === undefined) {
          failures.push(`${pair}: unknown colour`);
          return;
        }
        const ratio = contrastRatio(fg, bg);
        if (!Number.isFinite(ratio) || ratio < min) {
          failures.push(`${pair} ${ratio.toFixed(2)} < ${min}`);
        }
      };
      for (const [fg, bg, min] of tokens.contrast) {
        check(`${fg}/${bg}`, colors[fg], colors[bg], min);
        const wide = brand.wide[theme];
        if (fg in wide || bg in wide) {
          check(`wide ${fg}/${bg}`, wide[fg] ?? colors[fg], wide[bg] ?? colors[bg], min);
        }
      }
      const accents: Record<string, string | undefined> = { default: colors["accent.solid"] };
      for (const [key, value] of Object.entries(brand.accents)) {
        accents[key] = value[theme];
      }
      for (const [key, value] of Object.entries(accents)) {
        for (const [bg, min] of [
          ["bg.surface", 4.5],
          ["bg.canvas", 3],
          ["bg.subtle", 3],
        ] as const) {
          check(`accent ${key}/${bg}`, value, colors[bg], min);
        }
      }
    }
  }
  return failures;
}
