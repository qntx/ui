import { contrastRatio, resolveTable } from "./derive";
import type { Platform, Tokens } from "./schema";

const PLATFORMS: ReadonlyArray<Platform> = ["web", "native"];

/** All WCAG failures for the selected theme, including product pairs and each accent choice. */
export function contrastViolations(tokens: Tokens): string[] {
  const failures: string[] = [];
  for (const theme of ["light", "dark"] as const) {
    const check = (
      prefix: string,
      label: string,
      fg: string | undefined,
      bg: string | undefined,
      min: number,
    ): void => {
      const pair = `${theme} ${prefix}${label}`;
      if (fg === undefined || bg === undefined) {
        failures.push(`${pair}: unknown colour`);
        return;
      }
      const ratio = contrastRatio(fg, bg);
      if (!Number.isFinite(ratio)) {
        failures.push(`${pair}: unmeasurable contrast`);
      } else if (ratio < min) {
        failures.push(`${pair} ${ratio.toFixed(2)} < ${min}`);
      }
    };
    const checkPairs = (prefix: string, colors: Record<string, string>): void => {
      for (const [fg, bg, min] of tokens.contrast) {
        check(prefix, `${fg}/${bg}`, colors[fg], colors[bg], min);
      }
    };
    const accentValues = (colors: Record<string, string>): Record<string, string | undefined> => {
      const accents: Record<string, string | undefined> = { default: colors["primary"] };
      for (const [key, value] of Object.entries(tokens.theme.accents)) {
        accents[key] = value[theme];
      }
      return accents;
    };
    const checkAccents = (prefix: string, colors: Record<string, string>): void => {
      for (const [key, value] of Object.entries(accentValues(colors))) {
        for (const [bg, min] of [
          ["bg.surface", 4.5],
          ["bg.canvas", 3],
          ["bg.subtle", 3],
        ] as const) {
          check(prefix, `accent ${key}/${bg}`, value, colors[bg], min);
        }
      }
    };

    const byPlatform: Record<Platform, Record<string, string>> = {
      web: resolveTable(tokens.theme.colors, theme, "web"),
      native: resolveTable(tokens.theme.colors, theme, "native"),
    };
    for (const platform of PLATFORMS) {
      const prefix = `${platform} `;
      checkPairs(prefix, byPlatform[platform]);
      checkAccents(prefix, byPlatform[platform]);
    }

    const wide = tokens.theme.wide[theme];
    const wideColors = { ...byPlatform.web, ...wide };
    for (const [fg, bg, min] of tokens.contrast) {
      if (fg in wide || bg in wide) {
        check("wide ", `${fg}/${bg}`, wideColors[fg], wideColors[bg], min);
      }
    }
    for (const [key, value] of Object.entries(accentValues(wideColors))) {
      for (const [bg, min] of [
        ["bg.surface", 4.5],
        ["bg.canvas", 3],
        ["bg.subtle", 3],
      ] as const) {
        if (bg in wide || (key === "default" && "primary" in wide)) {
          check("wide ", `accent ${key}/${bg}`, value, wideColors[bg], min);
        }
      }
    }
  }
  return failures;
}
