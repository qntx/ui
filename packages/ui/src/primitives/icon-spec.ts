import { ICON_DATA } from "../generated/icons.gen";
import type { IconNode } from "../generated/icons.gen";
import type { IconName, IconSize } from "./icon-names";
import type { IconSource } from "./icon.types";

export { iconNames } from "./icon-names";

export const ICON_CONTEXTS: Record<
  IconSize,
  { px: number; stroke: number; className?: string; activeClassName?: string }
> = {
  // Action rows, reaction chips, comment actions, activity rows.
  action: { px: 20, stroke: 1.6, className: "text-icon-muted" },
  // Tab bars, nav rails and the drawer's navigation rows: inactive glyphs mute, the active one
  // inks (and fills when the icon has a fill variant). Sized to Threads' tab bar, measured on a
  // 3x frame: its glyphs average a 22.3pt ink box with 2.46pt strokes, which 26pt boxes with 2.5pt
  // strokes reproduce.
  nav: { px: 26, stroke: 2.5, className: "text-icon-muted", activeClassName: "text-ink" },
  // Inline chrome glyphs that are not buttons — nav rows, drawer carets, menu back, stats.
  header: { px: 24, stroke: 2, className: "text-ink" },
  // Menu rows, settings rows, drawer rows, share-sheet actions.
  row: { px: 22, stroke: 1.6, className: "text-ink" },
  // The card menu's full-screen rows — the leading glyph of the display-size bold label.
  display: { px: 24, stroke: 2, className: "text-ink" },
  // Video controls and overlays — always on media, so fixed on-scrim white.
  video: { px: 24, stroke: 2, className: "text-on-scrim" },
  // Glyphs inside text lines (verified, lock, carets, repost-by) — inherits the text color.
  inline: { px: 16, stroke: 1.6 },
  // The leading glyph of the tall (2xl) buttons — the stroke matches the 20pt medium label's
  // stem (≈2.3pt, 7px measured at 3x).
  glyph: { px: 28, stroke: 2.3, className: "text-ink" },
  hero: { px: 40, stroke: 2, className: "text-muted" },
  // The glyph inside a 16pt corner badge on a 40pt avatar (activity direction) — inherits color.
  badge: { px: 10, stroke: 2.2 },
};

/**
 * Centered optical scale per icon, baked into the generated glyph data by `tools/gen-icons.ts`.
 * Only icons used in `action`/`nav`/`header`/`row` get a factor: each is the icon's ink-box area
 * ratio to its context's median (sqrt), clamped to [0.92, 1.12] and rounded to 0.02 — computed in
 * `.cache/r4/r4-2/optical.md`. Inherently small glyphs (menu, more, drawer, carets, check, back,
 * close, plus, arrow-up) and deliberately narrow ones (`bookmarks` — a slim ribbon matching X's
 * bookmark ink box, not the action-row median) are intentionally unscaled.
 */
export const ICON_OPTICAL_SCALE: Partial<Record<IconName, number>> = {
  home: 0.94,
  profile: 1.06,
  reply: 0.94,
  share: 1.12,
  compose: 0.94,
  media: 0.92,
  qr: 0.94,
  lock: 0.92,
  display: 0.94,
};

/**
 * How an activated icon departs from its inactive `line` rendering in the selected state: `fill`
 * switches to the solid glyph and `same` keeps the line glyph (for icons whose selected state has
 * no filled variant, like repost or the brand mark). Icons with a real selected state carry a fill
 * glyph; `play`/`pause` carry one because the video chrome's glyph is always filled. Every fill
 * glyph pairs a filled interior with the line glyph's own outer contour as a stroke node, so the
 * active silhouette always matches the inactive one — the ink-box test in tools enforces it.
 */
export const ICON_ACTIVE: Record<IconName, "fill" | "same"> = {
  home: "fill",
  explore: "fill",
  notifications: "fill",
  chat: "fill",
  bookmarks: "fill",
  articles: "fill",
  wallet: "same",
  profile: "fill",
  more: "same",
  menu: "same",
  drawer: "same",
  reply: "same",
  repost: "same",
  like: "fill",
  share: "same",
  back: "same",
  backspace: "same",
  close: "same",
  compose: "same",
  note: "same",
  quote: "same",
  plus: "same",
  media: "same",
  poll: "same",
  emoji: "same",
  keyboard: "same",
  settings: "same",
  verified: "same",
  link: "same",
  copy: "same",
  clipboard: "same",
  qr: "same",
  lock: "same",
  mute: "same",
  report: "same",
  delete: "same",
  pin: "same",
  check: "same",
  clock: "same",
  display: "same",
  language: "same",
  globe: "same",
  info: "same",
  "caret-down": "same",
  "caret-right": "same",
  "arrow-up": "same",
  "arrow-down": "same",
  play: "fill",
  pause: "fill",
  "speaker-high": "same",
  fullscreen: "same",
  offline: "same",
  "eye-slash": "same",
  key: "same",
  eye: "same",
  send: "same",
  swap: "same",
  scan: "same",
  theme: "same",
  mention: "same",
  highlight: "same",
  warning: "same",
  options: "same",
  camera: "same",
  grip: "same",
  retry: "same",
  "skip-previous": "fill",
  "skip-next": "fill",
  music: "same",
  queue: "same",
  download: "same",
};

/**
 * Line glyphs that legitimately mix in fill-only nodes — every other line glyph is stroke-only, and
 * the registry test fails if a new glyph joins this set without a reason.
 */
export const SOLID_LINE_GLYPHS = {
  // Three solid dots, not strokes.
  more: "dot row",
  menu: "dot row",
  // Six solid dots in two columns.
  grip: "dot columns",
  // The dark half of the disc is filled against the stroked outline.
  theme: "half-filled disc",
} as const satisfies Partial<Record<IconName, string>>;

export type ResolvedIcon = {
  nodes: ReadonlyArray<IconNode>;
  viewBox: string;
  px: number;
  strokeWidth: number;
};

/**
 * Everything an icon renderer needs: the active-aware node set, the generator-baked grid, the pixel
 * box and the physical stroke width. Callers render the resolved shape; they never re-derive it.
 * Color is the caller's — contexts map to classes through `iconColorClass`.
 */
export function resolveIcon(
  source: IconSource,
  geometry: { px: number; stroke: number },
  active?: boolean,
): ResolvedIcon {
  const entry = typeof source === "string" ? ICON_DATA[source] : source;
  // A core icon activates per its registry entry; a product glyph fills when it carries a fill set.
  const fills = typeof source === "string" ? ICON_ACTIVE[source] === "fill" : true;
  const nodes = active === true && fills ? (entry.fill ?? entry.line) : entry.line;
  return {
    nodes,
    viewBox: entry.viewBox,
    px: geometry.px,
    strokeWidth: (geometry.stroke * entry.grid) / geometry.px,
  };
}

/** The text-color class an `Icon` context paints its glyph with (active overrides). */
export function iconColorClass(size: IconSize, active?: boolean): string | undefined {
  return active === true && ICON_CONTEXTS[size].activeClassName !== undefined
    ? ICON_CONTEXTS[size].activeClassName
    : ICON_CONTEXTS[size].className;
}
