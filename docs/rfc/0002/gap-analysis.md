# RFC 0002 appendix B: gap analysis of qntx/ui Phase A

Read on `rfc/design-system-v2` at `b962d6b` (Phase A, `feat/design-system-v1`) on 2026-12-14. Counts come from greps over `packages/ui/src` and `packages/ui-tokens/src`, excluding tests and specimens unless stated.

## B.1 Inventory: what each current module is

Classes: **F** foundation (layout, text, press, scroll, materials, motion, theme plumbing), **G** general component (belongs in any catalogue), **M** media (general, but its own group), **D** domain (crypto and wallet), **P** Meowl pattern (product composition shaped by one app). Native behaviour: **SUI** `@expo/ui` SwiftUI, **CMP** `@expo/ui` Jetpack Compose, **TS** true-sheet, **GE** expo-glass-effect, **JS** React Native views.

| Export                                                                                 | Class | Web behaviour                  | Native behaviour              | v2 placement                                                                                                              |
| -------------------------------------------------------------------------------------- | ----- | ------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| View, Text, Spacer                                                                     | F     | DOM                            | RN                            | `@qntx/ui` foundation, unchanged API, add `data-*` passthrough                                                            |
| Pressable, PressableSurface                                                            | F     | DOM + Base UI states           | JS + Reanimated               | foundation; becomes the base of every pressable part                                                                      |
| ScrollView, Sticky, List, SafeArea, KeyboardAvoid, KeyboardSticky                      | F     | DOM                            | RN, Reanimated                | foundation, unchanged                                                                                                     |
| Entrance, Reveal                                                                       | F     | CSS `linear()` springs         | Reanimated springs            | foundation; springs move to motion tokens                                                                                 |
| Icon, Svg (`Svg`, `Rect`, `Path`)                                                      | F     | SVG                            | react-native-svg              | `@qntx/ui-icons` (glyphs) + foundation `Icon`                                                                             |
| Image, InlineImage                                                                     | F     | DOM                            | expo-image                    | foundation                                                                                                                |
| Glass, GlassSurface, EdgeFade, SoftEdgeBand, ProgressiveBlur, BlurTarget, SquircleView | F     | CSS blur, masks                | expo-blur, GE, Reanimated     | foundation "materials"                                                                                                    |
| ScopedTheme, ThemeSync, UiProvider, `cn`/`useCn`                                       | F     | attributes                     | Uniwind themes                | foundation; theme, brand, density as attributes                                                                           |
| Button                                                                                 | G     | Pressable                      | JS                            | rebuild (compound, recipe)                                                                                                |
| IconButton                                                                             | G     | Pressable                      | SUI + GE                      | rebuild as `IconButton` with the same vocabulary as Button                                                                |
| Link, InlineLink                                                                       | G     | anchor                         | JS                            | keep, align props                                                                                                         |
| Card                                                                                   | G     | DOM                            | RN                            | rebuild compound (`Card.Header`, `Card.Body`, `Card.Footer`)                                                              |
| Dialog                                                                                 | G     | Base UI Dialog                 | TS (sheet)                    | rebuild compound; native centred alert uses platform alert, content dialogs use TS                                        |
| ConfirmDialog (+ slot)                                                                 | G     | Base UI Dialog                 | TS                            | becomes `AlertDialog`                                                                                                     |
| Sheet, ActionSheet (+ slot)                                                            | G     | Base UI Dialog/Drawer          | TS                            | rebuild compound `Sheet`; ActionSheet stays platform-native                                                               |
| ContextMenu, MenuButton                                                                | G     | Base UI Menu / ContextMenu     | SUI (iOS), own (Android)      | rebuild as `Menu` and `ContextMenu` compounds; native stays platform menus                                                |
| HoverCard                                                                              | G     | Base UI PreviewCard            | passthrough                   | keep (web-only behaviour, documented)                                                                                     |
| Tooltip                                                                                | G     | Base UI Tooltip                | no-op passthrough             | keep; native shows nothing by design (no hover); document                                                                 |
| `toast`, ToastHost                                                                     | G     | Base UI Toast                  | JS + Reanimated               | rebuild with `tone` vocabulary                                                                                            |
| TextField, TextArea                                                                    | G     | Base UI Field/Input            | JS                            | rebuild on `Field` parts (`Field.Label`, `Field.Control`, `Field.Description`, `Field.Error`)                             |
| DateTimeField                                                                          | G     | Base UI Input                  | SUI (iOS), CMP (Android)      | keep native pickers; web gains a calendar popover (S3)                                                                    |
| Switch                                                                                 | G     | Base UI Switch                 | **JS, not a platform switch** | native moves to the `@expo/ui` switch on both platforms (verified in S3)                                                  |
| Checkbox                                                                               | G     | Base UI Checkbox               | JS                            | keep JS on native (no iOS platform checkbox); add `CheckboxGroup`                                                         |
| Slider                                                                                 | G     | Base UI Slider                 | SUI + Reanimated fallback     | keep, align props                                                                                                         |
| Spinner, Skeleton, ProgressRing                                                        | G     | SVG/CSS                        | Reanimated                    | keep; add `Progress` bar and `Meter`                                                                                      |
| Avatar, AvatarStack                                                                    | G     | DOM                            | RN                            | rebuild compound (`Avatar.Image`, `Avatar.Fallback`), `AvatarGroup`                                                       |
| Divider                                                                                | G     | DOM                            | RN                            | rename `Separator` (Base UI name)                                                                                         |
| Chip, ChipRow                                                                          | G     | Pressable                      | JS                            | split: `Badge` (static), `Toggle`/`ToggleGroup` (filter chips)                                                            |
| SegmentedControl                                                                       | G     | own radio-group keyboard model | JS                            | rebuild on Base UI `ToggleGroup`/`RadioGroup` on web; native `@expo/ui` segmented picker where it exists (verified in S3) |
| Counter, UnreadDot                                                                     | G     | DOM                            | RN                            | become `Badge` variants (count, dot)                                                                                      |
| EmptyState, ErrorState                                                                 | G     | DOM                            | RN                            | `EmptyState` compound in patterns                                                                                         |
| RelativeTime, LineChart, ReorderList                                                   | G     | DOM, SVG                       | RN, Reanimated                | keep                                                                                                                      |
| Video, Audio, ImageViewer, StreamTap                                                   | M     | DOM                            | expo-video, Reanimated        | `@qntx/ui` media group, unchanged until tier 4                                                                            |
| AddressText, Amount, AssetMark, NetworkMark, QrCode, NumericKeypad                     | D     | DOM                            | RN                            | `@qntx/ui-crypto`                                                                                                         |
| TopBarScreen, TabPager (+ header), SheetHeader, SheetTitle                             | P     | DOM                            | RN, Reanimated                | `@qntx/ui-patterns` (app shell)                                                                                           |
| SettingsSection, SettingsRow, SettingsSwitchRow, InfoSection, InfoRow, NoticeRow       | P     | DOM                            | RN                            | `@qntx/ui-patterns`, rebuilt on general `List`/`ListItem`                                                                 |
| GlassPillButton                                                                        | P     | Pressable                      | SUI + GE                      | `@qntx/ui-patterns` until a second product needs it; then `Button variant="glass"`                                        |
| GrowingTextInput                                                                       | P     | textarea                       | RN                            | `TextArea autoGrow` in `@qntx/ui`                                                                                         |

Totals: 31 foundation exports, 37 general, 4 media, 6 domain, 12 Meowl patterns.

## B.2 Catalogue coverage

Reference catalogue: the union of shadcn/ui (Base UI base, commit `c666d3c`), HeroUI v3 (`@heroui/react` 3.2.9) and Base UI 1.9.0. Status: ✓ present, ◐ partial, ✗ missing.

| Component                                             | shadcn | HeroUI v3 | Base UI | qntx/ui | Note on partial                                                 |
| ----------------------------------------------------- | :----: | :-------: | :-----: | :-----: | --------------------------------------------------------------- |
| Accordion / Collapsible / Disclosure                  |   ✓    |     ✓     |    ✓    |    ✗    |                                                                 |
| Alert (inline callout)                                |   ✓    |     ✓     |         |    ◐    | `NoticeRow` is a Meowl row                                      |
| Alert dialog                                          |   ✓    |     ✓     |    ✓    |    ◐    | `ConfirmDialog` is a fixed confirm/delete                       |
| Autocomplete / Combobox                               |   ✓    |     ✓     |    ✓    |    ✗    |                                                                 |
| Avatar / avatar group                                 |   ✓    |     ✓     |    ✓    |    ✓    |                                                                 |
| Badge                                                 |   ✓    |           |         |    ◐    | `Counter`, `UnreadDot` only                                     |
| Breadcrumbs                                           |   ✓    |     ✓     |         |    ✗    |                                                                 |
| Button / button group                                 |   ✓    |     ✓     |    ✓    |    ◐    | no group, `label` string only                                   |
| Calendar / range calendar                             |   ✓    |     ✓     |         |    ✗    |                                                                 |
| Card                                                  |   ✓    |     ✓     |         |    ◐    | no parts                                                        |
| Carousel                                              |   ✓    |           |         |    ✗    |                                                                 |
| Chart                                                 |   ✓    |           |         |    ◐    | sparkline only                                                  |
| Checkbox / checkbox group                             |   ✓    |     ✓     |    ✓    |    ◐    | no group                                                        |
| Command menu                                          |   ✓    |           |         |    ✗    |                                                                 |
| Context menu                                          |   ✓    |           |    ✓    |    ✓    |                                                                 |
| Data table (sortable)                                 |   ✓    |     ✓     |         |    ✗    |                                                                 |
| Date field / date picker / date range picker          |        |     ✓     |         |    ◐    | `DateTimeField`: platform pickers on native, plain input on web |
| Dialog                                                |   ✓    |     ✓     |    ✓    |    ◐    | no parts; sizes `sm`/`lg`                                       |
| Drawer / side sheet                                   |   ✓    |     ✓     |    ✓    |    ◐    | bottom `Sheet` only                                             |
| Dropdown menu / menubar                               |   ✓    |     ✓     |    ✓    |    ◐    | `MenuButton` (items as data), no menubar                        |
| Empty state                                           |   ✓    |           |         |    ✓    |                                                                 |
| Field / label / description / error / fieldset / form |   ✓    |     ✓     |    ✓    |    ✗    | built into `TextField` only                                     |
| Hover card                                            |   ✓    |           |    ✓    |    ✓    |                                                                 |
| Input / input group / textarea / search field         |   ✓    |     ✓     |    ✓    |    ◐    | no input group, no search field                                 |
| Input OTP                                             |   ✓    |     ✓     |    ✓    |    ✗    |                                                                 |
| Kbd                                                   |   ✓    |     ✓     |         |    ✗    |                                                                 |
| List box                                              |        |     ✓     |         |    ✗    |                                                                 |
| Meter / progress bar                                  |   ✓    |     ✓     |    ✓    |    ◐    | ring only                                                       |
| Navigation menu                                       |   ✓    |     ✓     |    ✓    |    ✗    |                                                                 |
| Number field                                          |        |     ✓     |    ✓    |    ✗    |                                                                 |
| Pagination                                            |   ✓    |     ✓     |         |    ✗    |                                                                 |
| Popover                                               |   ✓    |     ✓     |    ✓    |    ✗    |                                                                 |
| Radio group                                           |   ✓    |     ✓     |    ✓    |    ✗    | `SegmentedControl` is not a radio group visually                |
| Resizable panels                                      |   ✓    |           |         |    ✗    |                                                                 |
| Scroll area                                           |   ✓    |     ✓     |    ✓    |    ◐    | edge fades, no custom scrollbar                                 |
| Select                                                |   ✓    |     ✓     |    ✓    |    ✗    |                                                                 |
| Separator                                             |   ✓    |     ✓     |    ✓    |    ✓    | `Divider`                                                       |
| Sheet (bottom)                                        |   ✓    |     ✓     |    ✓    |    ✓    |                                                                 |
| Sidebar                                               |   ✓    |           |         |    ✗    |                                                                 |
| Skeleton, spinner                                     |   ✓    |     ✓     |         |    ✓    |                                                                 |
| Slider                                                |   ✓    |     ✓     |    ✓    |    ✓    |                                                                 |
| Switch                                                |   ✓    |     ✓     |    ✓    |    ✓    | native not a platform control                                   |
| Table (static)                                        |   ✓    |     ✓     |         |    ✗    |                                                                 |
| Tabs                                                  |   ✓    |     ✓     |    ✓    |    ◐    | `TabPager` is a swipe pager                                     |
| Toast                                                 |   ✓    |     ✓     |    ✓    |    ✓    |                                                                 |
| Toggle / toggle group                                 |   ✓    |     ✓     |    ✓    |    ◐    | `IconButton selected`, no group                                 |
| Toolbar                                               |        |     ✓     |    ✓    |    ✗    |                                                                 |
| Tooltip                                               |   ✓    |     ✓     |    ✓    |    ◐    | web only                                                        |

Of 48 concepts: 10 present, 17 partial, 21 missing. qntx/ui has what no reference has: platform date pickers and menus on iOS and Android, true-sheet, Liquid Glass materials, collapsing top bars, a media viewer and the crypto components.

## B.3 API audit against the proposed conventions

Conventions (defined in RFC 0002 §8): C1 one entry point and `Name.Part` compounds; C2 content as `children`; C3 one vocabulary `variant`/`size`/`tone`; C4 Base UI state names (`value`/`onValueChange`, `checked`/`onCheckedChange`, `open`/`onOpenChange`); C5 state as `data-*` on every part, `data-slot` per part, on both trees; C6 recipes in `<name>.styles.ts`; C7 `className` on every part; C8 accessible name enforced by types.

| Component                                           | C1  | C2  | C3  | C4  | C5  | C6  | C7  | C8  | Main finding                                                                                                  |
| --------------------------------------------------- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | ------------------------------------------------------------------------------------------------------------- |
| Button                                              |  ✗  |  ✗  |  ◐  |  ◐  |  ✗  |  ◐  |  ◐  |  ✓  | `label: string`; `danger` is a variant (should be `tone`); 5 sizes `sm`–`2xl`; only `cva` user in the library |
| IconButton                                          |  ✗  |  ✗  |  ✗  |  ✗  |  ✗  |  ✗  |  ◐  |  ✓  | 7 sizes with product names (`chat`, `send`); `tone` exists only for `plain`; `selected` and `checked` both    |
| Dialog                                              |  ✗  |  ◐  |  ✗  |  ✓  | web |  ✗  |  ✗  |  ◐  | title and description as props, no parts, no `className`                                                      |
| Sheet                                               |  ✗  |  ◐  | n/a |  ✓  | web |  ✗  |  ✗  |  ◐  | same as Dialog                                                                                                |
| MenuButton, ContextMenu                             |  ✗  |  ✗  |  ◐  |  ◐  | web |  ✗  |  ◐  |  ✓  | items as data (required by native menus; keep data for native, parts on web, see S2)                          |
| TextField, TextArea                                 |  ✗  |  ✗  | n/a |  ✗  | web |  ✗  |  ✗  |  ✓  | `onChangeText`; error and hint as props; no `className`                                                       |
| Switch, Checkbox                                    |  ✗  |  ✗  | n/a |  ✗  | web |  ✗  |  ✗  |  ✓  | `value`/`onValueChange` for a boolean; `label` is not rendered                                                |
| Slider                                              |  ✗  |  ✗  |  ✗  |  ◐  | web |  ✗  |  ✗  |  ✓  | `tone: scrim                                                                                                  | ink` is a surface, not a tone |
| SegmentedControl, ChipRow                           |  ✗  |  ✗  | n/a |  ✗  |  ✗  |  ✗  |  ◐  |  ✓  | `value`/`onChange`                                                                                            |
| Toast                                               |  ✗  | n/a |  ◐  | n/a | web |  ✗  |  ✗  |  ✓  | `ToastTone` close to C3                                                                                       |
| Amount                                              |  ✗  |  ✗  |  ✗  | n/a |  ✗  |  ✗  |  ◐  |  ✓  | both `color` and `tone`; sizes named after type roles                                                         |
| Card, Avatar, Divider, Spinner                      |  ◐  |  ✓  |  ◐  | n/a |  ✗  |  ✗  |  ◐  |  ◐  | closest to the target already                                                                                 |
| Settings*, Info*, NoticeRow, TopBarScreen, TabPager |  ✗  |  ◐  | n/a |  ◐  |  ✗  |  ✗  |  ✗  |  ◐  | patterns; rebuilt on general parts                                                                            |

Library-wide: no compound component exists (0 `Name.Part`); `cva` is used once; per-part `className` exists nowhere (only `triggerClassName`, `contentClassName`, `colorClassName`); `data-*` state exists only on web and only where Base UI emits it; three names for colour intent (`variant`, `tone`, `color`); three change-event names (`onChangeText`, `onChange`, `onValueChange`); three boolean-state names (`value`, `checked`, `selected`). The one consistent family is `open`/`onOpenChange`.

## B.4 Token audit

| Aspect        | Phase A                                                                                                                                                      | Gap against the direction                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Tiers         | One tier: 36 semantic colour roles `{ light, dark }` + 3 palette values                                                                                      | No primitive scales, no component tokens                                                                |
| Colour format | hex and `rgba()`                                                                                                                                             | No OKLCH source, no P3 output                                                                           |
| Scales        | none (no numbered ramps)                                                                                                                                     | Roles cannot be derived for a new brand                                                                 |
| Dimensions    | theme (light/dark), accent (green/blue/graphite), text size (4 steps), wide overlay                                                                          | No brand, no density                                                                                    |
| Typography    | 12 sizes (11/13 to 72/76), one set for web and native, `nativeTypography` empty                                                                              | No platform-specific scale (iOS Dynamic Type styles, M3 type scale); no tabular-figure or numeric roles |
| Spacing       | none (Tailwind default 4 px grid)                                                                                                                            | No spacing or density tokens                                                                            |
| Radius        | 9 values with concentric derivations in comments (card 36 = 12 + 24)                                                                                         | Rule exists in prose only, not enforced                                                                 |
| Elevation     | 2 shadows (`float`, `popover`); dark `float` is transparent                                                                                                  | No elevation scale, no surface ladder                                                                   |
| Motion        | 4 durations, 2 easings, 2 springs in tokens; the signature springs (`card`, `accordion`) live in `spring-motion.ts` with hand-sampled CSS `linear()` easings | Springs are not tokens; the sampling method is the right idea and should become the token emitter       |
| Contrast      | 23 pairs at WCAG 4.5:1 in both themes, accents 4.5:1 / 3:1, `deriveContrast`                                                                                 | No APCA; `danger` fails on `base`/`surface` (documented exception)                                      |
| Generator     | TypeScript source, emitters 523 lines (`emit/*`), class policy 214 lines                                                                                     | Kept or replaced by S1                                                                                  |

Strength to keep: the contrast governance and the typed extension (`extendTokens` forbids overriding core keys).

## B.5 Accessibility audit

| Area                 | Finding                                                                                                                                                                                       | Evidence                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Keyboard             | Web keyboard comes from Base UI where used; `SegmentedControl` implements its own radio-group model; `ReorderList` has keyboard reordering                                                    | `segmented-control.tsx`, `reorder-list.web.tsx`             |
| Focus                | One shared ring on `Pressable` (`focus-visible:ring-2 ring-focus ring-offset-2 ring-offset-card`); text inputs show focus only by a 2 px border; ring offset colour assumes a card background | `pressable.web.tsx:76`, `text-field.web.tsx:71`             |
| Names                | Required by types for IconButton, Switch, Checkbox, Slider; `Pressable` with icon-only children can be nameless; 27 provider strings for defaults                                             | `icon-button.types.ts`, `provider/strings.ts`               |
| Roles                | `Pressable` role union lacks `slider`, `progressbar`, `image`, `header`; 34 files set roles                                                                                                   | `pressable.types.ts:30`                                     |
| Reduced motion       | Handled in 14 modules on native, 2 on web; tokens dim instead of scaling                                                                                                                      | `use-reduced-motion.*`, `motion.press.reducedMotionOpacity` |
| Reduced transparency | Hook exists                                                                                                                                                                                   | `use-reduced-transparency.*`                                |
| Contrast             | WCAG pairs tested; no APCA; no test of focus ring contrast against its surfaces                                                                                                               | `contrast.ts`                                               |
| Right-to-left        | Logical classes 131 vs physical 0 (16 deliberate `left-`/`right-`); four separate mechanisms (`rtl:` variant, `I18nManager`, `rtl` arguments, `mirrorInRtl`); no direction provider           | grep                                                        |
| Dynamic type         | Native caps per role (`content` 1.35, `chrome` 1.2, `display` 1), never disabled; web text-size attribute with 4 steps; layouts not tested at large sizes                                     | `fontScale` tokens                                          |
| Automated checks     | No axe; no native accessibility snapshot; role and name assertions in unit tests                                                                                                              |                                                             |

## B.6 Documentation and test audit

| Area            | Phase A                                                                                          | Gap                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Docs            | README (consumption only), RFC 0001, API Extractor reports for web and native, specimens         | No docs site, no prop tables, about a third of public props carry TSDoc                    |
| Unit tests      | 62 web, 66 native, 19 shared files; about 900 cases; coverage floors 80/70 (web), 85/72 (native) | No shared conformance suite applied to every component                                     |
| Visual (web)    | 292 pixel-exact baselines, deterministic container, light and dark, 375 and 1280                 | Overlays captured closed (only one open `Sheet`); no hover, pressed or focus-visible state |
| Visual (native) | none                                                                                             | No simulator screenshots                                                                   |
| Accessibility   | unit assertions, contrast suite                                                                  | No axe, no screen-reader label snapshots on native                                         |
| Consumers       | four packed fixtures (Vite, Next.js, Astro, Expo)                                                | Good; keep                                                                                 |

## B.7 Corrections to the starting assessment

- The token tier has 36 core colour roles (about 45 counted with Meowl's extension, which moves to qntx/social in Phase B).
- "Platform controls on native" holds for menus, context menus, date and time, slider, sheets and glass; it does not hold for Switch and Checkbox (React Native views) or SegmentedControl. v2 moves Switch and SegmentedControl to `@expo/ui` where it ships an equivalent (verified in S3).
- Native has no `data-*` state at all today; the direction's "state through data attributes" on native depends on Uniwind's data-attribute variants (verified in S2).
