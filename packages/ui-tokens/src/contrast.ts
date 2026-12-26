import { contrastRatio, resolveTable, withPrimary } from "./derive";
import { resolveAccent } from "./roles";
import type { Tokens } from "./schema";

/** All WCAG failures for the selected theme, including product pairs and each accent choice. */
export function contrastViolations(tokens: Tokens): string[] {
  const failures: string[] = [];
  for (const theme of ["light", "dark"] as const) {
    const web = resolveTable(tokens.theme.colors, theme, "web");
    const native = resolveTable(tokens.theme.colors, theme, "native");
    const wide = withPrimary(tokens.theme.wide[theme]);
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
      const primary = colors["accent.solid"];
      if (primary === undefined) {
        failures.push(`${theme} ${platform} accent.solid: unknown colour`);
        continue;
      }
      for (const choice of [undefined, ...Object.keys(tokens.theme.accents)]) {
        const accent = resolveAccent(tokens.theme.accents, choice, theme, primary);
        const value = (key: string) => (key === "accent.solid" ? accent : colors[key]);
        const changed = (key: string) =>
          Object.hasOwn(wide, key) && (key !== "accent.solid" || choice === undefined);
        for (const [fg, bg, min] of tokens.contrast) {
          if (choice !== undefined && fg !== "accent.solid" && bg !== "accent.solid") {
            continue;
          }
          if (platform === "wide" && !changed(fg) && !changed(bg)) {
            continue;
          }
          const prefix = choice === undefined ? "" : `accent ${choice} `;
          check(`${prefix}${fg}/${bg}`, value(fg), value(bg), min);
        }
        for (const [bg, min] of [
          ["bg.surface", 4.5],
          ["bg.canvas", 3],
          ["bg.subtle", 3],
        ] as const) {
          if (platform === "wide" && !changed("accent.solid") && !changed(bg)) {
            continue;
          }
          check(`accent ${choice ?? "fallback"}/${bg}`, accent, colors[bg], min);
        }
      }
    }
  }
  return failures;
}
