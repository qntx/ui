import {
  useMode as registerMode,
  clampChroma,
  converter,
  formatHex,
  modeLrgb,
  modeOklab,
  modeOklch,
  modeRgb,
  wcagContrast,
  blend,
  parse,
} from "culori/fn";

import type {
  ColorValue,
  Platform,
  ResolvedAccent,
  ThemeColor,
  ThemeName,
  ThemeTokens,
} from "./schema";

// The tree-shakable culori build registers only the colour spaces the derivation walks through.
registerMode(modeRgb);
registerMode(modeLrgb);
registerMode(modeOklab);
registerMode(modeOklch);

const toOklch = converter("oklch");

const NEUTRAL_INK: Readonly<Record<ThemeName, string>> = {
  light: "#171717",
  dark: "#F5F5F5",
};
const NEUTRAL_ON_PRIMARY: Readonly<Record<ThemeName, string>> = {
  light: "#FFFFFF",
  dark: "#111111",
};

export function srgbHex(l: number, c: number, h: number): string {
  return formatHex(clampChroma({ mode: "oklch", l, c, h }, "oklch")).toUpperCase();
}

/**
 * The WCAG 2.2 contrast ratio of two CSS colours. A transparent foreground is first composited over
 * the background; a transparent background has no single measurable colour and is NaN.
 */
export function contrastRatio(foreground: string, background: string): number {
  const backdrop = parse(background);
  const source = parse(foreground);
  if (backdrop === undefined || source === undefined || (backdrop.alpha ?? 1) < 1) {
    return Number.NaN;
  }
  return wcagContrast(blend([backdrop, source], "normal", "rgb"), backdrop);
}

/**
 * Derives an accent foreground colour meeting `minContrast` against every supplied surface while
 * keeping the solid colour's OKLCH hue and chroma:
 *
 * 1. If any surface contrast is unmeasurable (NaN), return `solid` so validation reports it.
 * 2. If `solid` already meets `minContrast` against every surface, return `solid` unchanged.
 * 3. Choose the higher-contrast pole (`#FFFFFF` or `#000000`) against the first surface (flipping to
 *    the opposite pole if the first pole cannot satisfy every surface; returning `solid` unchanged
 *    if neither pole can satisfy contradictory surfaces).
 * 4. Starting from `solid`'s lightness (clamped to the first surface's lightness if on the opposite
 *    side), run 24 steps of binary search toward the chosen pole in OKLCH space, clamping chroma
 *    into sRGB at each step, and return the closest uppercase `#RRGGBB` value meeting
 *    `minContrast`.
 */
export function deriveAccentFg(
  solid: string,
  surface: string | ReadonlyArray<string>,
  minContrast = 4.5,
): string {
  const surfaces: ReadonlyArray<string> = typeof surface === "string" ? [surface] : surface;
  const [firstSurface] = surfaces;
  if (firstSurface === undefined) {
    return solid;
  }
  const ratios = surfaces.map((s) => contrastRatio(solid, s));
  if (ratios.some((r) => !Number.isFinite(r)) || ratios.every((r) => r >= minContrast)) {
    return solid;
  }
  const parsed = toOklch(solid);
  if (parsed === undefined) {
    return solid;
  }
  const c = parsed.c ?? 0;
  const h = parsed.h ?? 0;
  let lighten = contrastRatio("#FFFFFF", firstSurface) >= contrastRatio("#000000", firstSurface);
  const primaryPole = lighten ? "#FFFFFF" : "#000000";
  if (!surfaces.every((s) => contrastRatio(primaryPole, s) >= minContrast)) {
    const alternatePole = lighten ? "#000000" : "#FFFFFF";
    if (!surfaces.every((s) => contrastRatio(alternatePole, s) >= minContrast)) {
      return solid;
    }
    lighten = !lighten;
  }
  const pole = lighten ? "#FFFFFF" : "#000000";
  const surfaceOklch = toOklch(firstSurface);
  let lo = parsed.l;
  if (
    surfaceOklch !== undefined &&
    ((lighten && lo < surfaceOklch.l) || (!lighten && lo > surfaceOklch.l))
  ) {
    lo = surfaceOklch.l;
  }
  let hi = lighten ? 1 : 0;
  let best = pole;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const candidate = srgbHex(mid, c, h);
    if (surfaces.every((s) => contrastRatio(candidate, s) >= minContrast)) {
      best = candidate;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

function pick(value: ColorValue, platform: Platform): string {
  return typeof value === "string" ? value : value[platform];
}

/** True when `accent.solid` tracks `primary` (omitted, equal, or untouched neutral default). */
export function accentFollowsPrimary(
  table: Readonly<Record<string, ThemeColor>>,
  theme: ThemeName,
  platform: Platform,
): boolean {
  const primaryEntry = table["primary"];
  if (primaryEntry === undefined) {
    return false;
  }
  const rawPrimary = pick(primaryEntry[theme], platform);
  const solidEntry = table["accent.solid"];
  const rawSolid = solidEntry === undefined ? undefined : pick(solidEntry[theme], platform);
  return (
    rawSolid === undefined ||
    rawSolid === rawPrimary ||
    (rawSolid === NEUTRAL_INK[theme] && rawPrimary !== NEUTRAL_INK[theme])
  );
}

/** `table`'s roles resolved for one theme and platform, deriving omitted `accent.fg`. */
export function resolveTable(
  table: Readonly<Record<string, ThemeColor>>,
  theme: ThemeName,
  platform: Platform,
): Record<string, string> {
  const raw = Object.fromEntries(
    Object.entries(table).map(([key, value]) => [key, pick(value[theme], platform)]),
  );
  if (raw["primary"] !== undefined || raw["accent.solid"] !== undefined) {
    const rawPrimary = raw["primary"];
    const rawSolid = raw["accent.solid"];
    const solid =
      rawSolid !== undefined &&
      (rawPrimary === undefined ||
        rawSolid !== NEUTRAL_INK[theme] ||
        rawPrimary === NEUTRAL_INK[theme])
        ? rawSolid
        : (rawPrimary ?? rawSolid);
    const rawOnPrimary = raw["onPrimary"];
    const rawContrast = raw["accent.contrast"];
    const contrast =
      rawContrast !== undefined &&
      (rawOnPrimary === undefined ||
        rawContrast !== NEUTRAL_ON_PRIMARY[theme] ||
        rawOnPrimary === NEUTRAL_ON_PRIMARY[theme])
        ? rawContrast
        : (rawOnPrimary ?? rawContrast);
    const rawFg = raw["accent.fg"];
    const surface = raw["bg.surface"];
    const fg =
      solid !== undefined &&
      surface !== undefined &&
      (rawFg === undefined || (rawFg === NEUTRAL_INK[theme] && solid !== NEUTRAL_INK[theme]))
        ? deriveAccentFg(solid, surface)
        : (rawFg ?? solid);
    if (solid !== undefined) {
      raw["accent.solid"] = solid;
    }
    if (fg !== undefined) {
      raw["accent.fg"] = fg;
    }
    if (contrast !== undefined) {
      raw["accent.contrast"] = contrast;
    }
  }
  return raw;
}

/** Wide overlay for one appearance with `accent.*` mirrored and `accent.fg` re-derived when needed. */
export function resolveWideOverlay(
  theme: ThemeTokens,
  themeName: ThemeName,
): Readonly<Record<string, string>> {
  const wide = theme.wide[themeName];
  const followsPrimary = accentFollowsPrimary(theme.colors, themeName, "web");
  const mirrorPrimary = followsPrimary && wide["primary"] !== undefined;
  if (!mirrorPrimary && wide["bg.surface"] === undefined) {
    return wide;
  }
  const webBase = resolveTable(theme.colors, themeName, "web");
  const activeSolid = mirrorPrimary ? wide["primary"] : webBase["accent.solid"];
  const rawPrimary =
    theme.colors["primary"] === undefined
      ? undefined
      : pick(theme.colors["primary"][themeName], "web");
  const rawFg =
    theme.colors["accent.fg"] === undefined
      ? undefined
      : pick(theme.colors["accent.fg"][themeName], "web");
  const baseFgWasPinned =
    rawFg !== undefined &&
    !(rawFg === NEUTRAL_INK[themeName] && activeSolid !== NEUTRAL_INK[themeName]) &&
    !(mirrorPrimary && rawFg === rawPrimary);
  const next: Record<string, string> = { ...wide };
  if (mirrorPrimary && wide["primary"] !== undefined) {
    next["accent.solid"] = wide["primary"];
    if (wide["accent.contrast"] === undefined && wide["onPrimary"] !== undefined) {
      next["accent.contrast"] = wide["onPrimary"];
    }
  }
  if (wide["accent.fg"] === undefined && !baseFgWasPinned && activeSolid !== undefined) {
    const surface = wide["bg.surface"] ?? webBase["bg.surface"];
    const derivedFg = surface === undefined ? activeSolid : deriveAccentFg(activeSolid, surface);
    if (mirrorPrimary || derivedFg !== webBase["accent.fg"]) {
      next["accent.fg"] = derivedFg;
    }
  }
  return next;
}

/** Every accent choice resolved to concrete `{ solid, fg, contrast }` values per appearance. */
export function resolveThemeAccents(
  theme: ThemeTokens,
): Record<string, Record<ThemeName, ResolvedAccent>> {
  const resolved: Record<string, Record<ThemeName, ResolvedAccent>> = {};
  for (const [name, definition] of Object.entries(theme.accents)) {
    const resolveFor = (themeName: ThemeName): ResolvedAccent => {
      const webBase = resolveTable(theme.colors, themeName, "web");
      const nativeBase = resolveTable(theme.colors, themeName, "native");
      const wideSurface = theme.wide[themeName]["bg.surface"];
      const surfaces = [
        ...new Set(
          [webBase["bg.surface"], wideSurface, nativeBase["bg.surface"]].filter(
            (surface): surface is string => surface !== undefined,
          ),
        ),
      ];
      const baseContrast =
        webBase["accent.contrast"] ?? webBase["onPrimary"] ?? NEUTRAL_ON_PRIMARY[themeName];
      const entry = definition[themeName];
      return typeof entry === "string"
        ? {
            solid: entry,
            fg: deriveAccentFg(entry, surfaces),
            contrast: baseContrast,
          }
        : {
            solid: entry.solid,
            fg: entry.fg ?? deriveAccentFg(entry.solid, surfaces),
            contrast: entry.contrast ?? baseContrast,
          };
    };
    resolved[name] = { light: resolveFor("light"), dark: resolveFor("dark") };
  }
  return resolved;
}
