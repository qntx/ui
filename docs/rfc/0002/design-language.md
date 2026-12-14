# RFC 0002 appendix C: the qntx design language

Rules, each checkable in review, a recipe or a test. Values marked **(dir)** differ between the three visual directions (§C.14); every other rule holds for all of them. Token names follow D1: primitive scales `gray`, `mono`, `blue`, `green`, `red`, `amber`, `grass`, `sky` (steps 1–12), semantic roles (`bg.*`, `fg.*`, `border.*`, `accent.*`, `danger.*` …), component tokens (`button.height.md` …).

## C.1 Principles

1. **Content leads, chrome recedes.** Chrome (bars, borders, inactive controls) uses neutral steps only. The accent marks the one primary action of a region, the current selection, focus and links; a region holds at most one solid accent control.
2. **One state model.** Every interactive part shows the same seven states in the same way (§C.10) and exposes them as the same `data-*` attributes on web and native.
3. **Native where native is expected.** A control is the platform's own when users expect the platform's control and it can carry the brand and the shared API; otherwise it is ours (rule in RFC §5 D2).
4. **Numbers are content.** Money, balances, quantities and times use tabular figures and fixed alignment (§C.3).
5. **Every value is a token with one role.** No raw colour, size, radius, shadow or duration in a recipe; the class check fails on any.
6. **Accessible by construction.** Contrast is a test (WCAG 2.2 and APCA), targets are at least 44 pt on touch, motion respects Reduce Motion, text follows Dynamic Type and the browser's text size, layouts mirror in right-to-left.

## C.2 Typography

Families:

| Platform         | Sans                                            | Mono                                            |
| ---------------- | ----------------------------------------------- | ----------------------------------------------- |
| Web, QNTX brand  | Inter Variable (OFL-1.1), then the system stack | `ui-monospace` stack (SF Mono, Menlo, Consolas) |
| Web, Meowl brand | system stack (as Phase A)                       | same                                            |
| iOS              | SF Pro via `System` (optical sizes automatic)   | SF Mono via `Menlo` fallback                    |
| Android          | Roboto via `sans-serif`                         | `monospace`                                     |

Native never ships a custom text face: Dynamic Type, optical sizing and the platform's CJK fallbacks come with the system font. The web adds one variable font for QNTX because the system stack renders four different families across macOS, Windows, Android and Linux, and the brand needs one metric set for dense tables.

Roles are shared across platforms; sizes are per platform (size/line height, px on web, pt on iOS, sp on Android):

| Role       | Web ≥ 640 px | Web < 640 px | iOS (text style at Large) | Android (M3 style)   | Weight |
| ---------- | ------------ | ------------ | ------------------------- | -------------------- | ------ |
| `display`  | 40/48        | 32/40        | Large Title 34/41         | displaySmall 36/44   | 600    |
| `title-1`  | 28/36        | 26/32        | Title 1 28/34             | headlineMedium 28/36 | 600    |
| `title-2`  | 22/28        | 22/28        | Title 2 22/28             | headlineSmall 24/32  | 600    |
| `title-3`  | 18/24        | 20/24        | Title 3 20/25             | titleLarge 22/28     | 600    |
| `headline` | 15/20        | 17/24        | Headline 17/22            | titleMedium 16/24    | 600    |
| `body`     | 14/20        | 16/24        | Body 17/22                | bodyLarge 16/24      | 400    |
| `body-sm`  | 13/18        | 14/20        | Subheadline 15/20         | bodyMedium 14/20     | 400    |
| `label`    | 13/16        | 15/20        | Callout 16/21             | labelLarge 14/20     | 500    |
| `footnote` | 12/16        | 13/16        | Footnote 13/18            | bodySmall 12/16      | 400    |
| `caption`  | 11/16        | 12/16        | Caption 1 12/16           | labelSmall 11/16     | 500    |

- Line heights sit on the 4 px grid on web; native uses the platform's leading.
- iOS sizes scale with Dynamic Type up to AX5; caps per role (`body` 2.0, chrome roles 1.35, `display` 1.2) replace Phase A's single cap. Android follows the system font scale with the same caps. Web scales every role by the browser text size and by `data-text-size` (Phase A's four steps).
- Weights: 400, 500 (labels), 600 (titles, buttons). 700 only for `amount-hero`. No light weights.
- Tracking: 0 except `display` and `title-1` (−0.01 em) and uppercase `caption` (+0.04 em).

Numeric rules:

- Amounts, prices, balances, table numbers, timers and counters set `font-variant-numeric: tabular-nums lining-nums` (`fontVariant: ['tabular-nums']` on native).
- Numbers right-align in tables and lists; the decimal separator aligns by fixing the fraction digits per column.
- Addresses, hashes and keys use mono with `slashed-zero`, grouped in fours with a thin space, truncated in the middle (`0x1a2b…9f0e`), and copyable as a whole.
- Negative values use the minus sign U+2212. Gain and loss always carry a sign and an arrow or label as well as `grass`/`red`; colour never carries meaning alone.
- Amount roles: `amount-hero` (web 48/56, iOS 44/52, 700), `amount-lg` (`title-1` metrics), `amount` (`body` metrics, 500); the currency symbol or ticker is set at 0.6 of the figure size in `fg.muted`.

## C.3 Spacing grid

- Base unit 4 px (pt, dp). Scale: `0` 0, `0.5` 2, `1` 4, `1.5` 6, `2` 8, `3` 12, `4` 16, `5` 20, `6` 24, `8` 32, `10` 40, `12` 48, `16` 64, `20` 80.
- Inside a component, spacing comes from component tokens, which density changes (§C.13). Between components, layout uses the scale directly; density does not change layout spacing.
- Page gutters: web 16 (< 640), 24 (640–1279), 32 (≥ 1280); native 16 (Phase A's `gutter` 12 becomes 16 to match iOS readable margins).
- Rhythm: related items 8, groups 16–24, sections 32–48.

## C.4 Radius and the concentric rule

Scale: `none` 0, `xs` 2, `sm` 4, `md` 6, `lg` 8, `xl` 12, `2xl` 16, `3xl` 24, `4xl` 32, `full`.

Roles **(dir)**: `radius.control` (buttons, fields, chips), `radius.surface` (cards, popovers, menus), `radius.modal` (dialogs, sheets), `radius.pill` (`full`).

Concentric rule: a shape nested inside another with inset `p` has radius `max(outer − p, radius.xs)`; when `outer − p < radius.xs`, use `radius.xs`. Recipes compute nested radii with `concentric(outer, inset)` from the tokens package instead of choosing a token; a lint rule rejects a literal radius on a part declared as nested. Continuous corners (superellipse) render on iOS through `SquircleView`/SwiftUI and on web through `corner-shape: superellipse()` where supported (Phase A's fitted factor stays).

## C.5 Elevation and surfaces

Surface ladder (role → step):

| Level                                    | Role         | Light     | Dark      | Separation                                                  |
| ---------------------------------------- | ------------ | --------- | --------- | ----------------------------------------------------------- |
| 0 canvas                                 | `bg.canvas`  | neutral 1 | neutral 1 | none                                                        |
| 1 subtle                                 | `bg.subtle`  | neutral 2 | neutral 2 | none                                                        |
| 2 surface (cards, inputs)                | `bg.surface` | white     | neutral 2 | hairline `border.subtle` **(dir)** or shadow `sm` **(dir)** |
| 3 overlay (popover, menu, select, toast) | `bg.overlay` | white     | neutral 3 | shadow `md` + hairline                                      |
| 4 modal (dialog, sheet)                  | `bg.overlay` | white     | neutral 3 | shadow `lg`, scrim `overlay.scrim`                          |

- Light themes separate by shadow, dark themes by lightness: each level up is one neutral step lighter, and shadows in dark only darken the area around the surface. Dark overlay and modal surfaces carry a 1 px top inner highlight (`whiteA` 3).
- Shadows are two layers (ambient + key), tokens `shadow.sm|md|lg` **(dir)**; never coloured; never on text.
- One elevation per layer: a card inside a dialog has no shadow.
- Hairlines: 1 px on web; `hairlineWidth` on native.

## C.6 Materials

- Liquid Glass (iOS 26 and later) only on the functional layer: tab bars, toolbars, floating action buttons, navigation bars, and transient controls while active. Never on content (cards, list rows, dialogs' bodies). Implementation: `expo-glass-effect` `GlassView`, `regular` variant; `clear` only over media, with a `blackA` dimming layer at 35 % when the media is bright.
- Fallbacks in order: iOS 15–25 → `expo-blur` system material (`systemChromeMaterial`); Android → opaque `bg.overlay` at 100 % (no blur: cost and inconsistency across devices); web → `backdrop-filter: blur(20px) saturate(1.6)` over `bg.overlay` at 72 % alpha **(dir)**; any platform with Reduce Transparency → opaque `bg.overlay`.
- Glass never holds body text below `body` size; labels on glass use `fg.default` with weight 500 or more.

## C.7 Colour

Scales: one neutral (QNTX `gray`, cool and nearly achromatic; Meowl `mono`, achromatic), one accent per brand (QNTX `blue`; Meowl `green`, with `blue` and `mono` as the user-selected alternatives Phase A calls accents), status scales `red` (danger), `grass` (success), `amber` (warning), `sky` (info). All are generated in OKLCH (D1); values outside sRGB are emitted as `oklch()` for P3 displays and gamut-mapped to sRGB on native.

Step roles (same for every scale):

| Step | Role                                     | Used by                                           |
| ---- | ---------------------------------------- | ------------------------------------------------- |
| 1    | app background                           | `bg.canvas`                                       |
| 2    | subtle background                        | `bg.subtle`, striped rows, dark `bg.surface`      |
| 3    | component background                     | `bg.muted`, `*.soft`                              |
| 4    | hovered component background             | `bg.hover`, `*.softHover`                         |
| 5    | pressed or selected component background | `bg.active`                                       |
| 6    | subtle border, separators                | `border.subtle`                                   |
| 7    | component border                         | `border.default`, field borders                   |
| 8    | strong border, focus ring                | `border.strong`, `focus.ring` (accent 8)          |
| 9    | solid fill                               | `*.solid` (primary button, checked switch, badge) |
| 10   | hovered solid                            | `*.solidHover`                                    |
| 11   | low-contrast text                        | `fg.muted`, `*.fg` (links, status text)           |
| 12   | high-contrast text                       | `fg.default`                                      |

Rules:

- Text on `*.solid` uses `*.contrast`: white for solids at lightness ≤ 0.53, near-black (`neutral 12` of the light theme) for bright solids (amber, and any brand hue whose solid must stay light). This is the APCA constraint found in S1.
- Required pairs (test, every brand × theme): `fg.default` on every `bg.*` (WCAG 4.5, APCA 75); `fg.muted` and `*.fg` on `bg.canvas`/`bg.surface` and on `*.soft` (4.5, 60); `*.contrast` on `*.solid` (4.5, 75); `focus.ring` and `border.strong` on `bg.canvas`/`bg.surface` (3, 30).
- Status colours appear only for status. Danger is a `tone`, not a variant (`<Button tone="danger">`).
- A brand is data: a neutral scale, an accent scale, a radius set, a font and a shadow set. Adding a brand changes no component.

## C.8 Focus

- Web: `:focus-visible` shows a 2 px ring in `focus.ring` with a 2 px offset in the colour of the surface the control sits on (`--ring-offset` set by each surface, not a fixed `card`); fields show the ring as well as their border change.
- Native: platform focus for hardware keyboards (iPad, Android); VoiceOver and TalkBack draw their own focus.

## C.9 Interaction targets

- Touch: 44 × 44 pt minimum hit area on iOS, 48 × 48 dp on Android, expanded with hit slop when the visual size is smaller (compact density, icon buttons).
- Pointer (web): 24 × 24 px minimum (WCAG 2.2 target size), visual size from density.

## C.10 State model

Every interactive part has these states, with these attributes and visuals:

| State                | Attribute (web and native)       | Visual rule                                                                                                                                                           |
| -------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| rest                 | none                             | variant's rest colours                                                                                                                                                |
| hover (pointer only) | `data-hovered`                   | soft/ghost: background one step up (3 → 4); solid: `*.solidHover`; outline: `bg.hover`. Never on touch                                                                |
| pressed              | `data-pressed`                   | background two steps up (3 → 5) or `*.solidHover`; native pressables also scale to 0.97 with spring `press` (Reduce Motion: opacity 0.7 instead)                      |
| focus-visible        | `data-focus-visible`             | §C.8 ring                                                                                                                                                             |
| selected / checked   | `data-selected` / `data-checked` | `accent.soft` background with `accent.fg` content, or `accent.solid` for binary controls (switch, checkbox, radio)                                                    |
| disabled             | `data-disabled`                  | content `fg.muted` at 0.5 opacity of the whole part, no hover or press, cursor `not-allowed`, still focusable when it explains itself (`aria-disabled` with a reason) |
| loading              | `data-loading`                   | spinner replaces the leading icon (or the label, keeping its width); the part is inert and `aria-busy`                                                                |
| invalid              | `data-invalid`                   | `danger.border` border, `danger.fg` message below the control via `Field.Error`                                                                                       |
| open                 | `data-open`                      | trigger shows `bg.active`; chevrons rotate 180°                                                                                                                       |

Priority when states combine: disabled > loading > pressed > hover; focus-visible and invalid combine with all.

## C.11 Motion

- Durations: `instant` 0, `fast` 120 ms (hover, colour), `base` 200 ms (small movement, fades), `slow` 300 ms (overlays in), `deliberate` 450 ms (sheets, page transitions). Exits take 0.75 of the entrance.
- Easings: `standard` cubic-bezier(0.2, 0, 0, 1); `enter` cubic-bezier(0, 0, 0, 1); `exit` cubic-bezier(0.3, 0, 1, 1).
- Springs (Reanimated on native; on web a CSS `linear()` easing sampled from the same spring by the token generator, as Phase A's `spring-motion.ts` does by hand): `press` (ζ 0.9, k 1400), `spatial` (ζ 0.9, k 700), `spatial-slow` (ζ 0.9, k 300), `effects` (ζ 1, k 1600) from Material 3's standard scheme. Spatial springs move position, size and shape; effects springs animate opacity and colour and never overshoot. Meowl may use M3's expressive spatial springs (ζ 0.8) for celebratory moments only.
- What moves: overlays scale from 0.96 and fade from their anchor; sheets slide with `spatial`; content never animates on scroll.
- Reduce Motion: spatial animation becomes a cross-fade of `fast`; no scale, no parallax, no spring overshoot; spinners keep turning (they convey state).

## C.12 Iconography

- One line set on a 24 grid with 1.5 stroke (Solar-derived, Phase A), a filled twin for selected states (tab bar, toggles).
- Sizes: 16 with `footnote`/`caption`, 20 with `body`/`label`, 24 in bars and icon buttons; icons align to the text's cap height.
- Colour inherits the text colour of the part; never a status colour unless the part has that tone.
- Directional icons (arrows, chevrons, back) mirror in right-to-left; clocks, media controls and logos do not.
- Native menus use SF Symbols (iOS) and Material Symbols (Android) mapped from the glyph name in `@qntx/ui-icons`.

## C.13 Density

Three densities change component tokens (heights, paddings, gaps), never type size or layout spacing:

| Token                       | compact      | default      | comfortable  |
| --------------------------- | ------------ | ------------ | ------------ |
| control height sm / md / lg | 24 / 28 / 36 | 28 / 32 / 40 | 36 / 44 / 52 |
| control padding-x md        | 10           | 12           | 16           |
| row height (lists, tables)  | 32           | 40           | 52           |
| field height                | 28           | 32           | 44           |
| dialog padding              | 16           | 20           | 24           |

Defaults: web desktop `default`, data-heavy views (tables, consoles) `compact`, touch platforms and web below 640 px `comfortable`. Density is set by `data-density` on any element (web) and by the scoped theme on native (D2).

## C.14 The three directions

Each direction is one brand configuration of the same components; nothing else differs.

| Parameter                              | A quiet precision                              | B soft depth                                                            | C Meowl (baseline)                 |
| -------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------- |
| Neutral                                | `gray` (cool)                                  | `gray` (cool)                                                           | `mono`                             |
| Accent                                 | `blue`                                         | `blue`                                                                  | `green`                            |
| `radius.control` / `surface` / `modal` | 6 / 8 / 12                                     | 12 / 20 / 28                                                            | full / 36 / 44                     |
| Surface separation                     | hairline `border.subtle`, no shadow at level 2 | no hairline, `shadow.sm`, layered translucent overlays                  | `bg.surface` contrast, no hairline |
| Shadows                                | `md` 0 4 12 / 6 %, `lg` 0 12 32 / 10 %         | `sm` 0 1 2 / 4 % + 0 2 8 / 4 %, `md` 0 8 24 / 10 %, `lg` 0 24 48 / 16 % | Phase A `float`, `popover`         |
| Overlay material                       | opaque                                         | glass on mobile bars and overlays (72 % + blur)                         | glass on bars (Phase A)            |
| Default density (desktop)              | compact                                        | default                                                                 | default                            |
| Web font                               | Inter                                          | Inter                                                                   | system                             |
