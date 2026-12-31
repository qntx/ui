import { contrastRatio, resolveTable, resolveThemeAccents, resolveWideOverlay } from "./derive";
import type { Tokens } from "./schema";

const ACCENT_KEYS = new Set(["accent.solid", "accent.fg", "accent.contrast"]);

/** All WCAG failures for the selected theme, including product pairs and each accent choice. */
export function contrastViolations(tokens: Tokens): string[] {
  const failures: string[] = [];
  const resolvedAccents = resolveThemeAccents(tokens.theme);
  for (const theme of ["light", "dark"] as const) {
    const web = resolveTable(tokens.theme.colors, theme, "web");
    const native = resolveTable(tokens.theme.colors, theme, "native");
    const wide = resolveWideOverlay(tokens.theme, theme);
    for (const [platform, colors] of [
      ["web", web],
      ["native", native],
      ["wide", { ...web, ...wide }],
    ] as const) {
      const check = (
        label: string,
        fg: string | undefined,
        bg: string | undefined,
        min: number,
      ): void => {
        const pair = `${theme} ${platform} ${label}`;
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
      const baseSolid = colors["accent.solid"];
      if (baseSolid === undefined) {
        failures.push(`${theme} ${platform} accent.solid: unknown colour`);
        continue;
      }
      const baseFg = colors["accent.fg"];
      const baseContrast = colors["accent.contrast"];
      for (const choice of [undefined, ...Object.keys(tokens.theme.accents)]) {
        const chosen = choice === undefined ? undefined : resolvedAccents[choice]?.[theme];
        const solid = chosen === undefined ? baseSolid : chosen.solid;
        const fg = chosen === undefined ? baseFg : chosen.fg;
        const contrast = chosen === undefined ? baseContrast : chosen.contrast;
        const value = (key: string): string | undefined => {
          if (key === "accent.solid") {
            return solid;
          }
          if (key === "accent.fg") {
            return fg;
          }
          if (key === "accent.contrast") {
            return contrast;
          }
          return colors[key];
        };
        const changed = (key: string): boolean =>
          Object.hasOwn(wide, key) && (!ACCENT_KEYS.has(key) || choice === undefined);
        for (const [fgKey, bgKey, min] of tokens.contrast) {
          if (choice !== undefined && !ACCENT_KEYS.has(fgKey) && !ACCENT_KEYS.has(bgKey)) {
            continue;
          }
          if (platform === "wide" && !changed(fgKey) && !changed(bgKey)) {
            continue;
          }
          const prefix = choice === undefined ? "" : `accent ${choice} `;
          check(`${prefix}${fgKey}/${bgKey}`, value(fgKey), value(bgKey), min);
        }
        if (platform !== "wide" || changed("accent.solid") || changed("accent.contrast")) {
          check(
            `accent ${choice ?? "fallback"} accent.contrast/accent.solid`,
            contrast,
            solid,
            4.5,
          );
        }
        for (const [bg, min] of [
          ["bg.surface", 4.5],
          ["bg.canvas", 3],
          ["bg.subtle", 3],
        ] as const) {
          if (platform === "wide" && !changed("accent.fg") && !changed(bg)) {
            continue;
          }
          check(`accent ${choice ?? "fallback"}/${bg}`, fg, colors[bg], min);
        }
      }
    }
  }
  return failures;
}
