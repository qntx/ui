import { contrastRatio, resolveThemeColors } from "./derive";
import type { ThemeName, Tokens } from "./schema";

const THEMES: ReadonlyArray<ThemeName> = ["light", "dark"];

/**
 * Every broken contrast guarantee of `tokens`, as readable lines: each `contrast` pair in both
 * themes (web values), and each accent as text on `card` (4.5:1) and as a mark on `base` and
 * `surface` (3:1). Empty when the tokens keep every guarantee.
 */
export function contrastViolations(tokens: Tokens): string[] {
  const failures: string[] = [];
  for (const theme of THEMES) {
    const colors = resolveThemeColors(tokens, theme, "web");
    const check = (label: string, foreground: string, background: string, min: number): void => {
      const ratio = contrastRatio(foreground, background);
      if (ratio < min) {
        failures.push(`${theme} ${label} ${ratio.toFixed(2)} < ${min}`);
      }
    };
    for (const [fg, bg, min] of tokens.contrast) {
      const foreground = colors[fg];
      const background = colors[bg];
      if (foreground === undefined || background === undefined) {
        failures.push(`${theme} ${fg}/${bg}: unknown colour`);
        continue;
      }
      check(`${fg}/${bg}`, foreground, background, min);
    }
    for (const [name, values] of Object.entries(tokens.accents)) {
      for (const [bg, min] of [
        ["card", 4.5],
        ["base", 3],
        ["surface", 3],
      ] as const) {
        check(`accent ${name}/${bg}`, values[theme], colors[bg] ?? "", min);
      }
    }
  }
  return failures;
}
