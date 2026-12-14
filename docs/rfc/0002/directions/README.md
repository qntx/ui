# Visual directions for qntx/ui version 2

Three directions, each rendered from **one** component set and **one** pair of composed screens. A direction is token data only (a brand configuration of the D1 generator: scales, accent mapping, radius roles, shadows, surface separation, materials and pattern tokens); recipes and screen markup never branch on it. The components follow the D3 pattern on Base UI 1.9.0 (`DataTable` on `@tanstack/react-table` 9.3.1), fonts Inter Variable and Geist Mono Variable 5.3.1 (OFL-1.1). Values are in [appendix C §C.15](../design-language.md#c15-directions).

- **A quiet precision**: ink accent, hairlines, 6/8/12 radii, no surface shadow, compact data views.
- **B soft depth**: ink accent, gray canvas with floating white cards, pill controls, 12 px fields, 20/28 surfaces, two-layer soft shadows, glass on overlays and on the mobile tab bar.
- **C Meowl baseline**: today's Meowl look (green accent, pills, large radii) expressed in the new tokens.

A and B start from the QNTX identity read in qntx/qntx.org (§C.0): monochrome, ink `#171717` as the only action colour, no accent hue. Neither direction adds a brand colour; hue appears only for status.

## Decision

The coordinator chose on 2026-12-14: **QNTX is direction B**, with compact density in data views and A's inset hairline separators in grouped lists; **Meowl is direction C**; QNTX gets no hue accent. In QNTX `tone="accent"` and `tone="neutral"` resolve to the same ink; both stay in the API for hue brands and the docs say they are identical in QNTX. Conditions met before B became final (round 4): 3:1 for every state-identifying non-text pair (switch and segmented thumbs, control and invalid borders), a gate that checks them, and one list rule on web and iOS. RFC §5 D7 records the decision.

## Files

| Path                                 | Content                                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `<a\|b\|c>/<page>-<light\|dark>.png` | 13 component pages and 2 screens per direction, light and dark, 2x                                         |
| `<a\|b\|c>/contact-sheet.png`        | every page of the direction, light and dark side by side                                                   |
| `screens-side-by-side.png`           | wallet (375) and dashboard (1280), light and dark, A, B and C in columns                                   |
| `ios/b-wallet-<light\|dark>.png`     | the B wallet on the iOS 27.2 simulator, platform glass tab bar (`expo-glass-effect`), own SegmentedControl |
| `web-vs-ios-wallet.png`              | web and iOS wallet side by side, light and dark                                                            |
| `rounds/`                            | the screen sheets of rounds 1 and 2 and the contact sheets of A and B from rounds 1 and 2                  |

Pages: `buttons`, `text-field`, `select`, `combobox`, `selection` (checkbox, radio group, switch), `segmented-tabs`, `card`, `dialog`, `menu` (with submenu), `feedback` (toasts, badges, tooltip), `data-table` (sorting, selection), `empty-state`, `form`, `wallet`, `dashboard`. Overlays are open and render over content so shadows, scrims and glass are visible.

## Gates (final round, round 5)

- Contrast: 285 of 285 checks pass in every direction × theme: the text and focus pairs of §C.8 (WCAG 2.2 and APCA), including the unselected segmented label on its track (added in round 5), the 66 state-identifying non-text pairs (WCAG 1.4.11, 3:1; APCA recorded without a minimum, since APCA defines no non-text threshold): switch thumb against track on and off, segmented thumb against track, control borders at rest, hover and invalid against surface and canvas, checked fill, focus ring, slider and progress fill against track, and one separator pair per direction (a design rule, not WCAG: dark separator against dark surface at least the light ratio). Disabled states are exempt and listed as such.
- Computed roles (round 5): `border.control` mono 8 (`#808080`) in light, mono 9 or 10 in dark; invalid borders `danger.solid` everywhere (`#c50516` light, `#db2c2b` dark after the red dark solid moved from lightness 0.50 to 0.58); `danger.borderStrong` deleted (its only users were the three invalid recipes); separators `border.subtle` mono 6, except B dark at step 7 (`#4f4f4f`), the only theme that failed the separator rule; `switch.thumb.on` = `accent.contrast`.
- axe (`@axe-core/playwright` 4.14.1) on 90 page renders: 0 serious or critical. Remaining: `region` (Base UI portals outside the `main` landmark in a specimen page), `page-has-heading-one` (app screens), and `empty-table-header` on the selection column, which is ours: the selection header gets a visually hidden "Select rows" label in the real component. Base UI's focus guards (`data-base-ui-focus-guard`, `aria-hidden` with `tabIndex=0` by design) are excluded by selector.

## Quality loop

| Round | What was wrong                                                                                                                                                                                                                                                                                                                                                                | What changed                                                                                                                                                                                                                                                                                              |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | The three directions read as one design with different card radii; text one size too large (table cells 14/20, button labels 400); Geist Mono never loaded; overlays on a blank page hid shadows and glass; glass on the dialog body; invalid border too faint (step 7); loading looked disabled; C dark hover failed WCAG (4.27); content defects                            | Pattern tokens (shell, stat group, detail frame, segmented thumb, tab bar) carry each direction's structure; type roles enforced; fonts asserted before capture; `bg.modal` opaque; invalid border `danger.solid`; hover-toward-contrast rule                                                             |
| 2     | A's main column had no gutter; B's blocks off one grid by 4–9 px; timestamps in mono; nav selection and breadcrumb did not match the page; B's glass tab bar overlapped the home indicator and showed no blur                                                                                                                                                                 | `shell.inset` 24 (A, C) / 12 (B); one left and right edge per column; dates in tabular sans; tab bar 64 high, inset 16, 25 above the bottom, a row visibly blurred behind it                                                                                                                              |
| 3     | The coordinator found 1.4.11 failures the gate did not check: dark switch thumb on its track about 1.1:1, the white segmented thumb on its track, dark invalid borders below 3:1; the iOS wallet had no separators and 68 pt rows                                                                                                                                             | Generator-computed `border.control` and `danger.borderStrong`, ink switch thumb and segmented thumb, 66 non-text pairs added to the gate; one list rule (inset hairlines, 52 rows) on web and iOS, type by the platform ramp                                                                              |
| 4     | The coordinator's rulings: invalid borders are `danger.solid` in every theme, not a muted computed step (light was `#bb635a`); dark separators must be as visible as light ones (B dark `#404040` on `#151515` on iOS, 1.76:1); the iOS dark unselected segmented label rendered near-black on its track (1.2:1, a `color: undefined` style key overriding the Uniwind class) | `danger.solid` on every invalid recipe, dark red solid lightness 0.58, `danger.borderStrong` removed; separator rule with a computed dark step; unselected segmented label in the gate; iOS label fixed and the `dirb-*` themes regenerated from the web tokens (iOS dark label 9.12:1, separator 1.90:1) |
| 5     | Final; differences against the references below are recorded, not fixed                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                                                                                                                                           |

Against the reference systems (own screenshots of the public documentation of shadcn/ui and HeroUI v3, same components, open overlays, same scale; kept outside the repository):

- **A vs shadcn/ui.** Same family: hairlines, near-black primary, neutral greys. A is denser (table cells 12 px horizontal padding and a header fill against shadcn's 16 px and no fill) and its focus ring (2 px with offset) is clearer than shadcn's translucent 3 px ring. Weaker: hierarchy comes from weight alone, so dashboards look correct but flat — the "plain" the owner names; KPI figures and the detail amount are the only emphasis.
- **B vs HeroUI v3.** Same depth model: no borders, layered soft shadows, pill controls, generous radii. B adds glass on transient overlays and the mobile bar and stays monochrome where HeroUI leads with blue. Weaker: B's light shadows are subtle on a 0.965 canvas at 1x; HeroUI's menu items and table header are more generous (HeroUI insets a rounded header row inside the card where B's header fill is full-bleed); both are recipe-level details for tier 1–3, not token changes.
- **C** is the baseline and keeps Meowl's identity; it is not a candidate for QNTX.

## Critique

**A quiet precision.** Strongest on dense desktop data: 32 px rows, hairline KPI group with dividers, everything aligned to one grid; it is the closest to qntx.org's "single, quiet page". Weak on mobile: square 8 px action tiles and a flat list read as utilitarian, and the ink accent plus hairlines leave little to look at; with the ink accent, selection rests on a grey fill and a check. It answers "not maintainable" but not "plain".

**B soft depth.** Reads as a current product on both form factors: floating cards on a grey canvas, pill actions that repeat the site's only button shape, an iOS-style raised segmented thumb, glass where Apple and the design language allow it (overlays, the floating tab bar), and real depth in dark through lighter layers, top highlights and hairline edges. The iOS render with the platform glass bar matches the web render closely, so one look holds across platforms. Costs: more tokens (shadows, edges, pattern tokens), `backdrop-filter` on overlays (opaque fallback with Reduce Transparency and on Android), 40 px default rows (compact density is available per view and should be used for data views).

**C Meowl baseline.** Proves that the token model reproduces an existing brand (green accent, pills, 24/36 radii) without component changes; it is the brand Meowl keeps.

## Recommendation

**B for the QNTX brand**, with compact density in data views and A's hairline separators inside cards (both already token choices, no new direction). C stays the Meowl brand.

Reasons:

1. It answers the owner's complaint with shape, depth and material rather than with a colour the brand does not have; the identity stays monochrome as qntx.org is.
2. Its pill action is the site's own button; its glass and concentric radii follow Apple's rules for iOS 26, where the wallet runs; the web and iOS renders agree.
3. It passes the same gates as A (contrast 210/210, axe 0 serious) and needs no recipe branch; its extra cost is token data.
4. A remains available as a density and separation setting of B for consoles and tables, so the dense desktop case does not need its own direction.

Open for the decision: whether QNTX should ever gain a hue accent. The recommendation is no: status hues already carry meaning, and an accent would compete with them.
