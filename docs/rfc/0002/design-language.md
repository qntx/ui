# RFC 0002 appendix C: the qntx design language

Rules, each checkable in review, by a recipe or by a test. Values marked **(dir)** differ between the visual directions (§C.15, decided in RFC §5 D7); every other rule holds for all of them. Token names follow D1: primitive scales (`mono`, `gray`, `blue`, `green`, `red`, `amber`, `grass`, `sky`, steps 1–12, plus `whiteA`/`blackA`), semantic roles (`bg.*`, `fg.*`, `border.*`, `accent.*`, `danger.*` …), component tokens (`button.height.md`, `field.radius` …) and pattern tokens (`shell.inset`, `stat.gap` …).

## C.0 Brand facts

The QNTX brand starts from the organisation's existing identity, read from `qntx/qntx.org` on 2026-12-14 (Astro 7.3.8, Tailwind CSS 4.3.3):

| Element   | What exists                                                                                                                                                                                                                                                                                        | Source in qntx/qntx.org                                                           |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Logo      | One geometric mark: a rounded square with a concave notch at the lower right corner and a square counter, one even-odd path in `currentColor`; no logotype beside it in the header; the wordmark exists only in the raster `og.png`                                                                | `src/components/Logo.astro`, `public/favicon.svg`, `public/og.png`                |
| Colour    | Strictly monochrome: white canvas, ink `#171717` (oklch 0.205 0 0) for headings and the only call to action (hover: black), secondary text `#737373`, separators `#e5e5e5`, code background `#fafafa`, header hairline `black/12 %`. No accent hue anywhere. Light only (the favicon alone adapts) | `src/styles/global.css` (Tailwind defaults, no `@theme` override), page templates |
| Typefaces | None: the system stack (SF Pro, Segoe UI, Roboto) and `ui-monospace`; nothing to licence                                                                                                                                                                                                           | no `@font-face`, no font files                                                    |
| Shape     | The CTA is the only pill (`rounded-full`); everything else is rectangular or `rounded-lg`                                                                                                                                                                                                          | `src/pages/index.astro`                                                           |
| Tone      | Terse, declarative, sentence case, no exclamation marks, no marketing adjectives: "QuantX builds the economic layer for autonomous AI agents." "Agents earn. Agents pay. Agents scale." "This site is deliberately small."                                                                         | `src/pages/index.astro`, `src/content/blog/a-new-home-for-quantx.md`              |

Consequences: the QNTX brand has an **ink accent** (the accent roles map onto the neutral scale, §C.8), an achromatic neutral, hue only for status and data, and the voice rules of §C.16. Inter and Geist Mono are added on the web (§C.2) because the brand has no face and the product needs one metric set for numbers and addresses; they are close to SF Pro and SF Mono, which the site already shows on Apple devices.

## C.1 Principles

Each principle names what it forbids.

1. **Content leads, chrome recedes.** Bars, borders, inactive controls and icons use neutral steps only. Forbids: accent or hue on chrome; more than one solid accent control per region; gradients, illustrations and decorative imagery inside components.
2. **Hue means status.** In the QNTX brand, colour other than ink marks status (danger, success, warning, info) and data series only. Forbids: decorative hue; colour as the only carrier of meaning (a status always has a label, icon or sign as well).
3. **One state model.** Every interactive part shows the states of §C.11 the same way and exposes them as the same `data-*` attributes on web and native. Forbids: component-specific state visuals and state that is visible but not exposed.
4. **Native where native is expected.** The rule of RFC §5 D2 decides per component. Forbids: drawing an imitation of a platform control the rule selects, and forcing a platform control where the rule selects our view.
5. **Numbers are content.** Forbids: proportional digits in columns, a hyphen as minus, truncated amounts, colour-only gain or loss.
6. **Every value is a token with one role.** Forbids: raw colours, sizes, radii, shadows and durations in recipes; arbitrary-value utilities (`h-(--x)`, `bg-[#…]`); using a role for another purpose (`border.subtle` as text).
7. **Depth means layer.** A shadow or material says "this is above". Forbids: shadows on in-flow content in directions without surface shadows **(dir)**; two elevations in one layer; glass on content.
8. **Accessible by construction.** Forbids: a colour pair that fails the gate, hover-only affordances, motion without a Reduce Motion path, touch targets under §C.10.

## C.2 Typography

Families:

| Platform         | Sans                                                         | Mono                                                                   |
| ---------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Web, QNTX brand  | Inter Variable, `@fontsource-variable/inter` 5.3.1 (OFL-1.1) | Geist Mono Variable, `@fontsource-variable/geist-mono` 5.3.1 (OFL-1.1) |
| Web, Meowl brand | system stack (Phase A)                                       | `ui-monospace` stack                                                   |
| iOS              | SF Pro through the system font (optical sizes automatic)     | the system monospaced font (SF Mono)                                   |
| Android          | Roboto through `sans-serif`                                  | `monospace`                                                            |

- Native never ships a text face: Dynamic Type, optical sizing and the platform's CJK and Arabic fallbacks come with the system font.
- Web font conditions (accepted by the coordinator with D7): self-hosted from the npm package, never a CDN; variable woff2 only; the Latin subset, which holds the digits, currency signs, arrows (U+2191, U+2193) and minus (U+2212) the product uses; other scripts fall back to the system stack; `font-display: swap`; a metric-matched fallback face (`local()` system font with `size-adjust`, `ascent-override`, `descent-override`, `line-gap-override`) so the swap causes no layout shift, its values kept in the token source and verified by a test that compares rendered text widths; tabular numerals on amounts (below).
- OFL-1.1 permits embedding and redistribution with the software; the OFL-1.1 notices of Inter and Geist Mono are reproduced in the package's notice file. No proprietary font file enters the repository.

Roles are shared across platforms; sizes are per platform (size/line height; px on web, pt on iOS, sp on Android):

| Role       | Web ≥ 640 px | Web < 640 px | iOS (text style at Large) | Android (M3 style)   | Weight | Tracking                |
| ---------- | ------------ | ------------ | ------------------------- | -------------------- | ------ | ----------------------- |
| `display`  | 40/48        | 32/40        | Large Title 34/41         | displaySmall 36/44   | 600    | −0.02 em                |
| `title-1`  | 28/36        | 26/32        | Title 1 28/34             | headlineMedium 28/36 | 600    | −0.015 em               |
| `title-2`  | 22/28        | 22/28        | Title 2 22/28             | headlineSmall 24/32  | 600    | −0.01 em                |
| `title-3`  | 18/24        | 20/24        | Title 3 20/25             | titleLarge 22/28     | 600    | 0                       |
| `headline` | 15/20        | 17/24        | Headline 17/22            | titleMedium 16/24    | 600    | 0                       |
| `body`     | 14/20        | 16/24        | Body 17/22                | bodyLarge 16/24      | 400    | 0                       |
| `body-sm`  | 13/18        | 14/20        | Subheadline 15/20         | bodyMedium 14/20     | 400    | 0                       |
| `label`    | 13/16        | 15/20        | Callout 16/21             | labelLarge 14/20     | 500    | 0                       |
| `footnote` | 12/16        | 13/16        | Footnote 13/18            | bodySmall 12/16      | 400    | 0                       |
| `caption`  | 11/16        | 12/16        | Caption 1 12/16           | labelSmall 11/16     | 500    | +0.04 em uppercase only |

[RFC 0006](../0006-design-direction.md) §3 replaces the Web ≥ 640 px column of this table for desktop, including tracking. The Web < 640 px, iOS and Android columns still apply.

The only permitted difference between the web render and the native render of the same screen is this type ramp: web below 640 px maps to the iOS text style and the Android style in the same row (for example `body` 16/24 on the web is Body 17/22 on iOS and bodyLarge 16/24 on Android). Layout, spacing, row heights, separators and colours are the same tokens on every platform.

Where roles are used: page titles `title-2`; card and dialog titles `headline`; body copy, field values, menu items `body`; table cells and descriptions `body-sm`; button labels, field labels, tabs `label` (button `lg` uses `body` size at 500); table headers and help text `footnote` (headers 500, `fg.muted`); badges `caption` without uppercase.

- Weights: 400, 500, 600. 700 only for `amount-hero`. No light weights; no italics in components.
- Web line heights sit on the 4 px grid; native uses the platform leading of the text style.
- Text size: iOS scales with Dynamic Type up to AX5 with caps per role (`body` 2.0, chrome roles 1.35, `display` and amounts 1.2); Android follows the system font scale with the same caps; the web scales every role by the browser text size and by `data-text-size` (Phase A's four steps).
- Line length: running text 45–72 characters (`max-w-prose` = 65ch); descriptions in forms and dialogs ≤ 60ch; table cells never wrap except a declared wrapping column.

Numerals and identifiers:

- Amounts, prices, balances, table numbers, timers and counters: `font-variant-numeric: tabular-nums lining-nums` (`fontVariant: ['tabular-nums']` on native). Numbers right-align in tables and lists; fraction digits are fixed per column so decimal separators align.
- Addresses, hashes, keys and transaction ids: mono with `slashed-zero`, truncated in the middle (`0x1a2b…9f0e`, 6 + 4 characters), full value available by copy and on hover (web) or long press (native). Names (agents, wallets, people) are never mono.
- Negative values use U+2212. Gain and loss carry a sign and an arrow as well as `success.fg`/`danger.fg`.
- Amount roles: `amount-hero` (web 48/56, iOS 44/52, 700, −0.02 em) with the fraction and the currency or ticker at 0.6 of the figure size in `fg.muted`; `amount-lg` (`title-1` metrics, 600); `amount` (`body` metrics, 500). [RFC 0006](../0006-design-direction.md) §3 keeps these sizes and weights and sets desktop tracking to 0.

## C.3 Spacing grid

- Base unit 4 (px, pt, dp). Scale: `0` 0, `0.5` 2, `1` 4, `1.5` 6, `2` 8, `3` 12, `4` 16, `5` 20, `6` 24, `8` 32, `10` 40, `12` 48, `16` 64, `20` 80.
- Inside a component, spacing comes from component tokens, which density changes (§C.14). Between components, layouts use the scale; density does not change layout spacing.
- Page gutters: web 16 (< 640), 24 (640–1279), 32 (≥ 1280); native 16.
- Rhythm: related items 8, groups 16–24, sections 32–48. Icon to label gap 6 (`sm`) or 8 (`md`, `lg`).

## C.4 Radius and the concentric rule

Scale: `none` 0, `xs` 2, `sm` 4, `md` 6, `lg` 8, `xl` 12, `2xl` 16, `3xl` 20, `4xl` 28, `5xl` 36, `full`.

Roles **(dir)**: `radius.control` (buttons, chips, badges, segmented controls, tabs), `field.radius` (text fields, select and combobox triggers, date triggers), `radius.surface` (cards, popovers, menus, toasts), `radius.modal` (dialogs, sheets), `radius.pill` (`full`, for avatars, switches, progress tracks and asset marks in every direction).

- Concentric rule: a shape nested inside another with inset `p` has radius `max(outer − p, radius.xs)`. Recipes compute nested radii with `concentric(outer, inset)` from the tokens package (menu items in a menu, a segmented thumb in its track, a selected row inside a card, an image inside a card); the class check rejects a literal radius on a part declared as nested.
- Continuous corners (superellipse) on iOS through `SquircleView`/SwiftUI, on the web through `corner-shape: superellipse()` where supported (Phase A's fitted factor stays as the fallback).

## C.5 Elevation and surfaces

| Level     | Role         | Light                     | Dark                                       | Separation                                                        |
| --------- | ------------ | ------------------------- | ------------------------------------------ | ----------------------------------------------------------------- |
| 0 canvas  | `bg.canvas`  | mono 1 **(dir)**          | mono 1 **(dir)**                           | none                                                              |
| 1 subtle  | `bg.subtle`  | mono 2                    | mono 2                                     | none (sidebars, table headers, code)                              |
| 2 surface | `bg.surface` | white                     | one step above canvas **(dir)**            | `card.border` hairline or `shadow.sm` **(dir)**                   |
| 3 overlay | `bg.overlay` | white, or glass **(dir)** | one step above surface, or glass **(dir)** | `shadow.md` + overlay edge                                        |
| 4 modal   | `bg.modal`   | white                     | mono 3                                     | `shadow.lg`, scrim `overlay.scrim` (blackA 40 % light, 60 % dark) |

- Light themes separate layers by shadow or hairline; dark themes by lightness: each level up is lighter, shadows only darken around the surface (alpha × 3 of the light value, capped at 0.5), and raised surfaces carry a top inner highlight (`inset 0 1px 0` whiteA 3–5 **(dir)**) and, where the direction has no hairline, a 1 px whiteA 6 edge.
- Shadows are two layers (ambient + key), never coloured, never on text or icons.
- One elevation per layer: a card inside a dialog has no shadow; a popover inside a sheet uses `shadow.md` relative to the sheet.
- Hairlines: 1 px on web, `StyleSheet.hairlineWidth` on native.
- Lists: rows in a grouped list (a list inside a card or an inset group) are separated by hairlines in `border.subtle` inset to the start of the row's text; the row height is the density's row token (comfortable 52, default 40, compact 32) as a minimum that grows with the text size. The same rule holds on web, iOS and Android.

## C.6 Materials

- Liquid Glass (iOS 26 and later) only on the functional layer: tab bars, toolbars, navigation bars, floating action buttons, and transient controls while active. Never on content (cards, list rows, dialog and sheet bodies). Implementation: `expo-glass-effect` `GlassView`, `regular` variant; `clear` only over media, with a `blackA` dimming layer at 35 % when the media is bright.
- Web glass **(dir)**: `bg.overlay` at 78 % alpha with `backdrop-filter: blur(24px) saturate(1.8)` and the overlay edge, on popovers, menus, select and combobox popups, tooltips, toasts and floating bars. Dialogs and sheets stay opaque.
- Fallbacks in order: iOS 15–25 → `expo-blur` system material (`systemChromeMaterial`); Android → opaque `bg.overlay` (no blur: cost and inconsistency across devices); browsers without `backdrop-filter` → opaque; any platform with Reduce Transparency → opaque `bg.overlay`.
- Glass never holds text below `body` size, except tab bar labels (`caption`, weight 500 or more in `fg.default`).

## C.7 Colour scales

- One neutral per brand (QNTX `mono`, achromatic as qntx.org; Meowl `mono`), one accent per brand (QNTX ink, §C.8; Meowl `green`, with `blue` and `mono` as user-selected alternatives), status scales `red` (danger), `grass` (success), `amber` (warning), `blue` or `sky` (info).
- All scales are generated in OKLCH (D1). `mono` light runs from oklch(0.995 0 0) at step 1 to oklch(0.205 0 0) at step 12 (qntx.org's ink); dark from oklch(0.155 0 0) to oklch(0.94 0 0). Values outside sRGB are emitted as `oklch()` for P3 displays and gamut-mapped to sRGB on native.

Step roles (same for every scale):

| Step | Role                                     | Used by                                            |
| ---- | ---------------------------------------- | -------------------------------------------------- |
| 1    | app background                           | `bg.canvas`                                        |
| 2    | subtle background                        | `bg.subtle`, striped rows                          |
| 3    | component background                     | `bg.muted`, `*.soft`                               |
| 4    | hovered component background             | `bg.hover`, `*.softHover`                          |
| 5    | pressed or selected component background | `bg.active`                                        |
| 6    | subtle border, separators                | `border.subtle` (dark may move outward, §C.8)      |
| 7    | component border                         | `border.default`, field borders                    |
| 8    | strong border                            | `border.strong`, hue focus rings                   |
| 9    | solid fill                               | `*.solid` (primary button, checked control, badge) |
| 10   | hovered solid                            | `*.solidHover`                                     |
| 11   | low-contrast text                        | `fg.muted`, `*.fg` (status text, hue links)        |
| 12   | high-contrast text                       | `fg.default`                                       |

## C.8 Colour roles and contrast

Accent mapping. A hue accent uses the step roles above. An ink accent (QNTX) maps onto the neutral:

| Role                                   | Ink accent, light and dark                                         |
| -------------------------------------- | ------------------------------------------------------------------ |
| `accent.solid` / `accent.fg`           | mono 12                                                            |
| `accent.solidHover`                    | toward more contrast: oklch(0.10 0 0) light, oklch(0.995 0 0) dark |
| `accent.contrast`                      | mono 1                                                             |
| `accent.soft` / `softHover` / `active` | mono 3 / 4 / 5                                                     |
| `accent.border`                        | mono 8                                                             |
| `focus.ring`                           | mono 11                                                            |

- In an ink brand `tone="accent"` and `tone="neutral"` resolve to the same ink. Both stay in the API because hue brands (Meowl) need them; the docs page of every component with a `tone` says that they are identical in QNTX. Selection that would rely on `accent.soft` alone (equal to `bg.muted`) also shows an indicator: a raised thumb, a check, an underline or a weight change.
- Links in an ink brand are always underlined (1 px, offset 3 px); in hue brands they use `accent.fg` and underline on hover and focus.
- `*.contrast` is white when the solid's lightness is ≤ 0.53, otherwise near-black (light-theme mono 12): APCA makes white text fail above that lightness and dark text fail on mid-lightness solids (S1). Bright hues (amber) take dark text.
- `*.solidHover` moves toward more contrast with `*.contrast`: darker when the contrast text is white, lighter when it is near-black, in both themes (round 1 of the directions found white on a lighter dark-theme hover at WCAG 4.27).
- Non-text roles computed by the generator: `border.control` is the neutral step closest to the surface that reaches 3:1 against `bg.surface` and `bg.canvas` (rest borders of fields, checkboxes, radios, select triggers, the switch's off track; hover takes one step further). The build fails when no step qualifies.
- Invalid borders and the invalid icon use `danger.solid` in every theme and brand, the same red as a danger button. The generator places the danger scale's solid step so that it reaches 3:1 against `bg.surface` and `bg.canvas` while white text on it keeps 4.5:1 and Lc 75 (QNTX dark: red step 9 at lightness 0.58, `#db2c2b`); the build fails when no lightness satisfies both. The `Field.Error` message stays `danger.fg`, because in dark no single red does both jobs: white text at 4.5:1 needs a relative luminance of at most 0.183, text at 4.5:1 on the `#151515` surface needs at least 0.209. [RFC 0006](../0006-design-direction.md) §3 replaces this row for the neutral default at every width with `danger.edge`; `danger.solid` stays fill-only.
- Separators (`border.subtle`: grouped-list insets, table rows, menu separators, shell hairlines) are decorative, so WCAG 1.4.11 does not apply. A design rule keeps them visible in both themes and below the controls in rank, checked by the gate in every brand × theme × direction: (1) the dark separator's WCAG ratio against the dark `bg.surface` is at least the light separator's against the light `bg.surface`; (2) its APCA |Lc| is at least that of qntx.org's own separator (`#e5e5e5` on white, Lc 15.6 with the gate's APCA implementation); (3) it is weaker than `border.control` in the same theme on both measures. Light uses step 6; the generator takes the dark separator as the first neutral step outward from the surface that satisfies all three, and the build fails if light step 6 or every dark step violates them. QNTX: light `#c5c5c5` on white (1.73:1, Lc 34.2); dark `#4f4f4f` on `#151515` (2.24:1, Lc 15.8), below `border.control` `#636363` (3.05:1, Lc 23.7). Ratio parity alone passed `#404040` (1.76:1), which is invisible at hairline width; full APCA parity with the light pair gave `#808080` (4.6:1), stronger than the control borders. [RFC 0006](../0006-design-direction.md) §3 replaces the decorative separator floor and parity rule of this row.
- Required pairs, tested for every brand × theme (WCAG 2.2 ratio, APCA Lc): `fg.default` on every `bg.*` (4.5, 75); `fg.muted` and `*.fg` on `bg.canvas`, `bg.surface`, `bg.subtle` and `*.soft` (4.5, 60); `*.contrast` on `*.solid` and `*.solidHover` (4.5, 75); `fg.muted` as the unselected segmented and tab label on its track (4.5, 60); `focus.ring`, `border.strong` and `danger.solid` as the invalid border on `bg.canvas` and `bg.surface` (3, 30). [RFC 0006](../0006-design-direction.md) §3 substitutes `danger.edge` for the neutral default at every width and tests canvas, surface, raised, subtle and muted under hover and selected fills.
- State-identifying non-text pairs (WCAG 1.4.11, 3:1), tested for every brand × theme × direction: switch thumb against track, on and off; segmented and pill-tab thumb against track; checkbox and radio border against surface and canvas at rest, hover and invalid; checked fill against surface; field border against surface at rest, hover and invalid; focus ring against surface and canvas; slider and progress fill against track. Disabled states are exempt (WCAG 1.4.11 exempts inactive components) and listed as exempt in the gate report.
- The gate measures the `oklch()` values the browser renders.
- Status colours appear only for status. Danger is a `tone`, not a variant (`<Button tone="danger">`). Data series use a fixed order of status-free hues defined with the chart component (tier 3).
- A brand is data: a neutral scale, an accent (hue scale or ink), radius roles, fonts, a shadow set, surface separation and pattern tokens. Adding a brand changes no component.

## C.9 Focus

- Web: `:focus-visible` shows a 2 px ring in `focus.ring` with a 2 px offset in the colour of the surface the control sits on (`--ring-offset` set by each surface); fields show the ring and `border.strong`.
- Native: platform focus for hardware keyboards (iPad, Android); VoiceOver and TalkBack draw their own focus.

## C.10 Interaction targets

- Touch: 44 × 44 pt minimum on iOS, 48 × 48 dp on Android, extended with hit slop when the visual size is smaller (compact density, icon buttons).
- Pointer (web): 24 × 24 px minimum (WCAG 2.2 target size); visual size from density.

## C.11 State model

Every interactive part has these states, attributes and token changes:

| State                | Attribute (web and native)       | What changes                                                                                                                                                                                                                                                                                                                            |
| -------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| rest                 | none                             | the variant's rest tokens                                                                                                                                                                                                                                                                                                               |
| hover (pointer only) | `data-hovered`                   | background: soft and ghost `*.soft` → `*.softHover` (ghost from transparent), solid `*.solid` → `*.solidHover`, outline transparent → `bg.hover`; never on touch                                                                                                                                                                        |
| pressed              | `data-pressed`                   | background one step beyond hover (`bg.active` or `*.solidHover`); native pressables scale to 0.97 with spring `press` (Reduce Motion: opacity 0.7)                                                                                                                                                                                      |
| focus-visible        | `data-focus-visible`             | `focus.ring` ring (§C.9); fields also `border.strong`                                                                                                                                                                                                                                                                                   |
| selected / checked   | `data-selected` / `data-checked` | binary controls (checkbox, radio): fill `accent.solid`, mark `accent.contrast`; switch: track `accent.solid`, thumb `accent.contrast` (off: track `border.control`, thumb `bg.surface`); segmented control and pill tabs: thumb `accent.solid`, label `accent.contrast`; toggles and list items: `accent.soft` with an indicator (§C.8) |
| disabled             | `data-disabled`                  | whole part at opacity 0.5, no hover or press, `cursor: not-allowed`; stays focusable when it explains itself (`aria-disabled` with a reason)                                                                                                                                                                                            |
| loading              | `data-loading`                   | spinner replaces the leading icon (or the label, keeping the width); colours unchanged; the part is inert and `aria-busy`                                                                                                                                                                                                               |
| invalid              | `data-invalid`                   | border and icon `danger.solid`; `Field.Error` message in `danger.fg` below the control; never colour alone (message always present)                                                                                                                                                                                                     |
| open                 | `data-open`                      | button-like triggers `bg.active`; field-like triggers `border.strong`; chevrons rotate 180°                                                                                                                                                                                                                                             |

[RFC 0006](../0006-design-direction.md) §3 replaces the list-item indicator in the selected row and the invalid border role for the neutral default at every width: navigation rows use the selected fill with a weight change, value-choosing rows add a trailing check, unread uses a dot, and invalid controls use `danger.edge`.

Priority when states combine: disabled > loading > pressed > hover; focus-visible and invalid combine with all.

## C.12 Motion

- Durations: `instant` 0, `fast` 120 ms (hover, colour), `base` 200 ms (small movement, fades), `slow` 300 ms (overlays in), `deliberate` 450 ms (sheets, page transitions). Exits take 0.75 of the entrance.
- Easings: `standard` cubic-bezier(0.2, 0, 0, 1); `enter` cubic-bezier(0, 0, 0, 1); `exit` cubic-bezier(0.3, 0, 1, 1).
- Springs (Reanimated on native; on the web a CSS `linear()` easing sampled from the same spring by the token generator): `press` (ζ 0.9, k 1400), `spatial` (ζ 0.9, k 700), `spatial-slow` (ζ 0.9, k 300), `effects` (ζ 1, k 1600), from Material 3's standard scheme. Spatial springs move position, size and shape; effects springs animate opacity and colour and never overshoot. Meowl may use M3's expressive spatial springs (ζ 0.8) for celebratory moments only.
- What animates: overlays scale from 0.96 and fade from their anchor; sheets slide with `spatial`; segmented thumbs and tab indicators slide with `spatial`; switches move their thumb with `press`; toasts enter from their edge. What never animates: layout on data change (rows do not slide in), content on scroll, numbers counting up, colour of text.
- Reduce Motion: spatial animation becomes a cross-fade of `fast`; no scale, no parallax, no overshoot; spinners keep turning (they convey state).

## C.13 Iconography

- One line set on a 24 grid with a 1.5 stroke (Solar-derived, Phase A) and a filled twin for selected states (tab bar, toggles).
- Sizes: 16 with `footnote` and `body-sm` text and in `sm` controls; 20 with `body` and `label` and in `md`/`lg` controls; 24 in bars and tab bars. The stroke does not scale: 1.5 at 20 and 24, 1.25 at 16 (`vector-effect: non-scaling-stroke` on the web, computed `strokeWidth` on native).
- Optical alignment: the icon box is centred on the text's line box; glyphs whose mass is off-centre (play, send, chevrons, arrows) carry an optical offset in their glyph data in `@qntx/ui-icons`, never in components. Icon-only buttons are square.
- Colour inherits the part's text colour; never a status colour unless the part has that tone.
- Directional icons (arrows, chevrons, back, send) mirror in right-to-left; clocks, media controls, check marks and logos do not.
- Native menus use SF Symbols (iOS) and Material Symbols (Android) mapped from the glyph name in `@qntx/ui-icons`.

## C.14 Density

Three densities change component tokens, never type size or layout spacing:

| Token                       | compact      | default      | comfortable  |
| --------------------------- | ------------ | ------------ | ------------ |
| control height sm / md / lg | 24 / 28 / 36 | 28 / 32 / 40 | 36 / 44 / 52 |
| control padding-x sm/md/lg  | 8 / 10 / 14  | 10 / 12 / 16 | 12 / 16 / 20 |
| field height                | 28           | 32           | 44           |
| row height (lists, tables)  | 32           | 40           | 52           |
| menu item height            | 28           | 32           | 44           |
| card padding                | 12           | 16           | 20           |
| dialog padding              | 16           | 20           | 24           |

Defaults: desktop web `default`, data views (tables, consoles) `compact` **(dir)**, touch platforms and web below 640 px `comfortable`. Density is set by `data-density` on any element (web) and by the scoped theme on native (D2).

## C.15 Directions

A direction is one brand configuration of the same components and patterns; recipes and screen markup never branch on it. Three were rendered (RFC §5 D7, images in [`directions/`](directions/README.md)).

Decision (coordinator, 2026-12-14): **the QNTX brand is direction B**, with compact density in data views and A's inset hairline separators in grouped lists (token settings, not a fourth direction); **the Meowl brand is direction C**; QNTX gets no hue accent. A is not adopted; its values stay below as the record of what was compared.

| Parameter                         | A quiet precision                                                                                             | B soft depth                                                                                                        | C Meowl (baseline)              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Neutral / accent                  | `mono` / ink                                                                                                  | `mono` / ink                                                                                                        | `mono` / `green`                |
| Web sans / mono                   | Inter / Geist Mono                                                                                            | Inter / Geist Mono                                                                                                  | system / `ui-monospace`         |
| `radius.control` / `field.radius` | 6 / 6                                                                                                         | full / 12                                                                                                           | full / 12                       |
| `radius.surface` / `radius.modal` | 8 / 12                                                                                                        | 20 / 28                                                                                                             | 24 / 36                         |
| `bg.canvas` light / dark          | mono 1 / mono 1                                                                                               | oklch(0.965 0 0) / oklch(0.13 0 0)                                                                                  | mono 1 / mono 1                 |
| `bg.surface` light / dark         | white / mono 2                                                                                                | white / oklch(0.195 0 0)                                                                                            | mono 2 / mono 2                 |
| Surface separation                | 1 px `border.subtle`, no shadow                                                                               | `shadow.sm`; dark: top highlight whiteA 5 + 1 px whiteA 6 edge                                                      | `bg.surface` contrast only      |
| `shadow.sm`                       | none (`shadow.xs` 0 1 2 / 4 % on outline controls)                                                            | 0 1 2 / 5 %, 0 4 12 / 5 %                                                                                           | none                            |
| `shadow.md`                       | 0 4 12 −2 / 8 % + hairline                                                                                    | 0 12 32 −8 / 16 %, 0 2 6 / 5 %                                                                                      | 0 8 24 / 12 %                   |
| `shadow.lg`                       | 0 16 40 −8 / 16 %                                                                                             | 0 32 64 −16 / 24 %                                                                                                  | 0 24 48 / 18 %                  |
| Overlays (popover, menu, toast)   | opaque white / mono 3                                                                                         | glass: `bg.overlay` 78 % + blur 24 saturate 1.8                                                                     | opaque                          |
| Selection thumb (segmented, tabs) | `accent.solid` thumb on `bg.muted`; line tabs, 2 px ink                                                       | `accent.solid` pill thumb on a `bg.muted` pill track (round 3's white thumb measured 1.1:1 and was replaced)        | `accent.solid` (green) thumb    |
| App shell (pattern tokens)        | sidebar `bg.subtle` + hairline; top bar hairline; flat detail panel; KPIs in one bordered group with dividers | sidebar and top bar on the canvas, no hairlines; KPI cards, table card and detail card float on the canvas, gaps 12 | surface sidebar, separate cards |
| Mobile tab bar                    | opaque `bg.surface` + top hairline                                                                            | floating glass pill, inset 16, 25 above the screen bottom                                                           | glass (Phase A)                 |
| Data views density                | compact                                                                                                       | default (compact allowed per view)                                                                                  | default                         |

## C.16 Content rules

- Voice (from qntx.org): terse, declarative, sentence case; no exclamation marks, no "please", no marketing adjectives.
- Labels: sentence case; actions are verbs or verb phrases naming the result ("Send", "Create agent", "Refund"), at most three words; no "OK", no "Submit", no ending punctuation. Destructive actions name the object ("Delete agent") and use `tone="danger"`.
- Field labels are nouns; help text says what is accepted ("Lowercase letters, numbers and dashes"); error messages say what is wrong and how to fix it ("Limit must be at least 1 USDC"), never "Invalid input".
- Truncation: names truncate at the end with an ellipsis; addresses and hashes in the middle (§C.2); amounts never truncate (step down one amount role, then wrap); every truncated value is available in full by hover (web), long press (native) and copy.
- Numbers: formatted with `Intl.NumberFormat` for the user's locale; fiat with 2 fraction digits; token amounts with the asset's display precision (at most 6 significant fraction digits) and the ticker after the figure; compact notation (12.4K) only in summary figures, with the full value on hover; percentages with one decimal and a sign.
- Time: relative ("3 min ago", "2 h ago") under 24 hours, then absolute (`Intl.DateTimeFormat`, "Dec 14, 09:41"); timelines and details use absolute timestamps.
- Empty states: the title says what is missing ("No payments yet"), the description how to get it in one sentence, one primary action and at most one secondary.
- Status words: Confirmed, Pending, Failed, Refunded (adjectives in sentence case, never all caps).
