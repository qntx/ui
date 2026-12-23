# RFC 0002: qntx/ui version 2, design language and architecture

- Status: draft
- Author: QuantX
- Date: 2026-12-14
- Baseline: Phase A, `feat/design-system-v1` at `b962d6b` (RFC 0001)
- Appendices: [A benchmark](0002/benchmark.md), [B gap analysis](0002/gap-analysis.md), [C design language](0002/design-language.md), [visual directions](0002/directions/README.md), [D spikes](0002/spikes.md), [E token boundary](0002/token-boundary.md), [F rebuild order](0002/waves.md); figures in `docs/rfc/0002/`

## 1. Summary

qntx/ui version 2 turns Phase A, the component library extracted from Meowl, into the design system for every qntx front end. It keeps what works: one API over a DOM tree on Base UI and a native tree on platform controls, Tailwind v4 and Uniwind, precompiled packages and the local gate. It replaces what the study found weak (appendix B: 10 of 48 catalogue components present, no compound parts, one tier of 36 colour roles, no interaction states or native screenshots in the tests):

- Tokens: typed TypeScript source and our own emitters, three tiers (scales, roles, component tokens) across theme, brand and density; role names are a typed union and every state-identifying colour pair is in the contrast gate (D1).
- Native: the platform control only where a written rule says it carries the brand and the web API, our own view otherwise; the six tested controls get the same verdict on iOS and Android (D2).
- One authoring pattern: compound parts, one `cva` recipe per slot, `className`, `data-slot` and state attributes on every part on both trees (D3), with a definition of done for every component (§8).
- Calendar as our own grid on `@internationalized/date` with an accessibility test plan, and `DataTable` on TanStack Table (D4); fumadocs with API tables generated from our types (D5); visual tests of interaction states, open overlays and native screenshots, with axe as a gate (D6).
- The look: QNTX takes direction B, soft depth (ink on achromatic neutrals, pill controls, layered soft shadows, glass on the functional layer), drawn from qntx.org's identity; Meowl keeps its look as a second brand from the same tokens (D7, appendix C).

Work proceeds in five tiers (§9); each is accepted when qntx/social runs it on web, iOS, Android and Electron (§12). This RFC asks for approval of D1 to D7, the packages and dependencies (§6), the definition of done (§8) and the tier order (§9).

## 2. Context

Phase A extracted Meowl's component library into `@qntx/ui-tokens` and `@qntx/ui` with one API, a DOM tree on web (Base UI 1.9.0) and a native tree (`@expo/ui` SwiftUI and Jetpack Compose, true-sheet, `expo-glass-effect`), Tailwind v4 and Uniwind, compiled with the React Compiler and gated locally (`bun run check`). The owner judges the result too plain, not maintainable for the long term and without a modern look. Version 2 makes qntx/ui a design system for every qntx front end: Meowl (Expo SDK 58, React Native 0.88, one codebase for web, iOS, Android and Electron), Vite React apps, the Tauri app, Next.js and Astro sites.

What the study found (appendix B): Phase A is a product library, not a catalogue. Of 48 components in the union of shadcn/ui, HeroUI v3 and Base UI, 10 are present, 17 partial and 21 missing. No component is compound, `cva` is used once, no part takes a `className`, state attributes exist only on web, and the API uses three names each for colour intent, change events and boolean state. Tokens are one tier of 36 colour roles without scales, brand or density. The visual suite has 292 pixel-exact baselines but captures overlays closed and no interaction state; native has no screenshots. What is right and stays: the two-tree architecture, Base UI on web, platform controls on native where they fit, Tailwind v4 + Uniwind, the contrast governance, the typed token extension, the precompiled packages and the gates.

## 3. Benchmark conclusions

Full table and 30 verdicts in appendix A. The conclusions that shape this RFC:

1. Every strong web library separates behaviour from styling and exposes state as attributes; the styling layer is where design systems differ. qntx/ui keeps Base UI as its behaviour layer and owns the styling layer.
2. Compound `Name.Part` components with a `className` and `data-slot` per part (Base UI, Ark, HeroUI) are the convention consumers already know. Variants belong in a recipe file next to the component (HeroUI `*.styles.ts`, Park slot recipes), so docs and visual tests can enumerate them.
3. Colour systems that scale to many brands use numbered scales with a role per step (Radix Colors) and generate themes from scales (Tamagui, Radix Themes); token systems that scale to many platforms use three tiers (Material 3: reference, system, component).
4. Density exists only per component elsewhere (Mantine's `compact` scales); a global density dimension is new and cheap with component tokens.
5. Libraries that render web and native from one tree (React Strict DOM, Tamagui, gluestack through react-native-web) give up platform controls or DOM semantics. Libraries that ship web and native separately (HeroUI) give up one API. Neither is better than Phase A's model.
6. Copy-paste registries (shadcn/ui, Reusables, Untitled UI, Park UI) fork the code into each app; good for page-level blocks, wrong for components that every qntx app must keep identical and accessible.
7. Material 3 Expressive publishes motion as spring tokens with official Bézier fallbacks for the web; Apple restricts Liquid Glass to the functional layer and requires concentric corners. Both become rules of the design language (§7).
8. Documentation at the top of the field generates prop tables and state-attribute tables from types (Base UI, React Aria, Mantine) and renders variants live.

## 4. Gap analysis

Appendix B holds the inventory matrix (every Phase A export classified as foundation, general, media, domain or Meowl pattern, with its v2 placement), the catalogue coverage, and the API, token, accessibility, documentation and test audits.

## 5. Decisions

Each decision names its evidence and the alternatives rejected.

### D1. Tokens: typed TypeScript source and our generator, three tiers, three dimensions

Decision: keep the token source in typed TypeScript with qntx/ui's own emitters (Phase A model), restructured into three tiers (primitive scales, semantic roles, component tokens) and three dimensions (theme, brand, density). DTCG 2025.10 JSON is an additional output, written by one more emitter when a design tool needs it.

Evidence (spike S1, figure `0002/s1-swatches.png`): the same system (8 OKLCH 12-step scales, 2 alpha scales, 40 semantic roles, component tokens for button, field and dialog, 2 themes × 2 brands × 3 densities) was built twice. Both routes produce byte-identical `tailwind.css`, `uniwind.css` and `tokens.ts`, and pass the same contrast gate (152 pairs, WCAG and APCA).

|                       | TypeScript generator                   | DTCG 2025.10 + Terrazzo 2.11.0                                                                                             |
| --------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Authored source       | 327 lines (scale math 136, system 191) | 26 JSON files, 5,475 lines (generated from the same math, since DTCG cannot express it)                                    |
| Generator code        | 257 lines                              | 439 lines (JSON writer 246, custom Terrazzo plugin 184)                                                                    |
| Stock emitters usable | n/a                                    | none: `plugin-css` writes all 344 tokens into every block and cannot split by dimension; no Uniwind or typed module output |
| New brand             | 13 typed lines                         | 13 lines in the spike; about 150 hand-written JSON lines if JSON were the source                                           |
| Typo in a scale name  | compile error                          | build error ("could not resolve alias")                                                                                    |
| Typo in a role name   | caught by the contrast gate            | caught by the contrast gate                                                                                                |
| Dependencies          | culori (already used)                  | `@terrazzo/cli` and four internal packages                                                                                 |

Why: Terrazzo contributes only the resolver; every output is custom code in both routes, so DTCG adds a JSON layer and a toolchain without removing any generator code. Scales are functions of a hue and a chroma curve, which DTCG cannot express, so JSON would either be generated (and then it is not the source) or hand-maintained copies of computed values. RFC 0001 §6.1 rejected DTCG for the same reasons with one dimension; S1 shows they hold with three. The S1 result also fixes a gap in Phase A: role names become a typed union, so a role typo fails compilation instead of relying on the contrast gate.

Rejected: DTCG source with Terrazzo (above); Style Dictionary 5.8 (no resolver module); Radix Colors values copied (our hues and the APCA constraint below need generated scales; Radix is MIT, but generating is less code than vendoring 30 scales).

Conditions carried into tier 0 (Meowl's acceptance of D1):

- Typed role names. The generator emits the role table as a TypeScript union (`type ColorRole = 'bg.canvas' | 'bg.surface' | …`) and the utility names derived from it; every API that takes a role (`tokens.color(role)`, the typed extension, native style helpers) takes the union, so a role typo fails `tsc`. The class check resolves every utility in a recipe against the generated utility list and fails on an unknown name, because Tailwind silently drops unknown classes.
- Component-tier utilities. Component and pattern tokens become theme variables in the namespaces Tailwind v4 maps to utilities (`--height-control-md` → `h-control-md`, `--spacing-control-md` → `px-control-md`, `--radius-control` → `rounded-control`, `--radius-field`, `--radius-surface`, `--shadow-overlay` → `shadow-overlay`), emitted per density and brand block. The directions spike (D7) built every recipe this way: no `h-(--var)` arbitrary value remains, and brand radii reach every recipe.

Constraint found by S1, carried into the design language: APCA makes white text on a solid require lightness ≤ 0.53, and dark text on mid-lightness solids never reaches Lc 75. Solids are therefore either dark enough for white text or light enough for near-black text (amber and other bright hues use dark text); dark-theme solids stay at the light-theme lightness, so in dark themes step 8 can be lighter than step 9.

### D2. Native: platform control or own view, by rule

Rule (written before the spike, applied to each component, never per variant):

- Platform control when all hold. P1: users expect the platform's look and behaviour for this control. P2: it carries the brand through tokens: accent tint, size, density, disabled, and the invalid state on the control or through the `Field` around it. P3: it reports the same state and events as the web part (`value`/`onValueChange`, `checked`/`onCheckedChange`, `open`/`onOpenChange`, `disabled`), so the public API stays one.
- Own view when any holds. O1: the design language needs a look or a state the platform control cannot show. O2: the control must look the same on web and native inside one composed component.
- A need for rich content (icons, balances, descriptions in options) is a different component (`Combobox`, `Listbox`), not a prop on the platform one.

Evidence (spike S3-native, Expo SDK 58, `@expo/ui` 58.1.0, true-sheet 4.1.0, QNTX and Meowl brands, light and dark): iOS 27.2 simulator with SwiftUI (figures `0002/s3-rule-*.png`, `0002/s3-select-*.png`, `0002/s3-accordion-*.png`); Android emulator API 36 with Jetpack Compose (figures and the full table in [`0002/android-d2/`](0002/android-d2/README.md)).

| Control          | iOS control                   | iOS: what the brand cannot reach                                          | Android control                  | Android: what the brand cannot reach                                                                                          | Verdict (both platforms)                                           |
| ---------------- | ----------------------------- | ------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Switch           | SwiftUI `Toggle`, `UISwitch`  | size, density (accent tint applies, light and dark)                       | Compose `Switch`                 | size, density (every track, thumb and border colour applies, disabled included)                                               | platform (P1–P3 hold; invalid is shown by `Field`)                 |
| SegmentedControl | SwiftUI segmented `Picker`    | accent, radius, density: the selection pill stays system white (P2 fails) | `SingleChoiceSegmentedButtonRow` | the accent applies, but the outlined connected shape and the mandatory check icon are fixed (O1)                              | own view                                                           |
| Select           | SwiftUI menu `Picker`         | invalid, density, radius; no open or close events (P3 fails)              | `ExposedDropdownMenuBox`         | open and close events exist, but the trigger is a fixed Material text field and the popup width follows the anchor (P2 fails) | own view: trigger and list in true-sheet                           |
| Date picker      | SwiftUI `DatePicker`          | trigger tint, invalid (the accent reaches the popover only)               | `DatePickerDialog`               | calendar geometry (the accent reaches the selected day, headline and buttons); the trigger is not part of the control         | platform (P1 strong; the trigger is ours, invalid through `Field`) |
| Menu             | SwiftUI `Menu`, `ContextMenu` | radius, density (system menus; the accent applies)                        | Compose `DropdownMenu`           | Material surface and elevation (`color` and `cornerRadius` apply); the trigger is themed separately                           | platform (P1–P3 hold for action menus)                             |
| Sheet            | true-sheet                    | grabber and detent motion (content fully themed)                          | true-sheet                       | grabber and detent motion; the content is a separate window and sets its own scoped theme                                     | platform                                                           |

No platform control shows an invalid state; every invalid state in v2 is drawn by `Field` (border and message) around the control. The verdicts are the same on both platforms; the reasons differ for SegmentedControl and Select, so neither verdict depends on one platform's gap. Two Android findings bind the native tree: Compose controls render Material's default violet unless every colour is passed, so the native tree always passes the brand's colours from the tokens; and true-sheet content on Android does not inherit the Uniwind scope, so sheet content wraps itself in `ScopedTheme`.

Controls with no platform equivalent (Select's list, Accordion) were built three ways:

|                          | Own views               | RN Primitives 1.5.2 (MIT)                                                                         | HeroUI Native 1.1.1 (Apache-2.0)                                                                                                                       |
| ------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| JS added (`expo export`) | baseline                | about 20 KB                                                                                       | about 991 KB, plus `expo-blur`                                                                                                                         |
| Styling with our tokens  | every part              | in-flow parts style; the portaled select popover renders unstyled and mispositioned under Uniwind | needs its own variable names in themes called `light`/`dark`; Metro reports missing `--color-warning-*`, `--color-foreground`; looks good but not ours |
| Setup traps              | none                    | crashes without `SafeAreaProvider`; renders an empty popover without `<PortalHost/>`, silently    | theme collision with our stylesheet                                                                                                                    |
| VoiceOver                | roles and states we set | options detached from the trigger at the root of the hierarchy                                    | best out of the box (`menuitem`, `unchecked`)                                                                                                          |

Decision: own views for controls without a usable platform equivalent, built on qntx/ui's `Pressable`, Reanimated and true-sheet, with the accessibility semantics HeroUI Native shows as the bar (role, state and value on each option). Rejected: RN Primitives (portal styling under Uniwind, silent setup failures, detached accessibility tree) and HeroUI Native as a dependency (about 50 times the weight, a second theme vocabulary, not themable by our tokens).

Native theming shape (same spike): one Uniwind theme per theme × brand × density permutation (`qntx-light-default` …, twelve names, registered with `extraThemes`) and `ScopedTheme` for subtrees; two brands render side by side on one screen. The generator must nest each `@variant` inside `:root` in `@layer theme` (bare variants resolve nothing, silently); an unregistered variant name fails the bundle; Metro needs `--clear` after `extraThemes` changes.

### D3. Authoring pattern: compound parts, recipes, state attributes on both trees

Decision: every component follows §8. In short: one entry point per component; compound `Name.Part` parts that mirror Base UI's part names on web; content as `children`; one vocabulary (`variant` solid | soft | outline | ghost, `tone` neutral | accent | danger | success | warning, `size` sm | md | lg); Base UI's state names (`value`/`onValueChange`, `open`/`onOpenChange`, `checked`/`onCheckedChange`) and `onPress` for actions on both platforms; `className` on every part, merged last; `data-slot="<name>-<part>"` and state attributes (`data-disabled`, `data-pressed`, `data-hovered`, `data-focus-visible`, `data-selected`, `data-open`, `data-invalid`, `data-loading`) on both trees; variants in `<name>.styles.ts`, one `cva` call per slot.

Evidence (spike S2: Button, TextField, Dialog, Select, Tabs on web and native; figures `0002/s2-form-web.png`, `0002/s2-form-native.png`):

- One consumer file (a form with TextField, Select and Button inside a Dialog, plus Tabs) runs unchanged on web and native, in the QNTX and Meowl brands, with the Select open and an invalid field.
- Uniwind applies `data-[selected=true]:…` variants on the native element that carries the attribute; class strings inside the installed package compile. State attributes therefore work on both trees; they do not cascade to children on native, so each part sets its own.
- A packed tarball installs in a Vite app with no React Native package in `node_modules`, provided every native peer is marked optional in `peerDependenciesMeta` (npm installs required peers automatically).
- Bundle cost on web: Button adds 13.3 KB gzip, of which 12.4 KB is tailwind-variants 3.3.1 (it bundles tailwind-merge even with `twMerge: false`, which is a global setting, not per recipe); Select adds 52 KB, mostly Base UI.
- Native traps found and fixed: a closed Select cannot read item labels that mount only in the sheet (the trigger reads labels from its children statically); a `Pressable` inside `Dialog.Trigger` swallows the press on native (triggers compose `onPress` into their child, Base UI's `render` on web); true-sheet's present-by-name races on the first call and two sheets with fixed names collide (sheets are addressed by instance ref).
- The token package must emit component-tier utilities (`h-button-md`, `rounded-control`): the spike fell back to `h-(--var)` arbitrary values, and brand radii did not reach the recipes.

Rejected: tailwind-variants (12.4 KB gzip for what `cva`, already a dependency, does per slot); a single `classNames` object per component (Mantine) instead of `className` per part (one channel is enough, and parts already exist); `asChild` (Radix) on web where Base UI has `render`; required peers.

### D4. Web behaviour beyond Base UI: own calendar on `@internationalized/date`, TanStack Table for the data table

Decision: Base UI stays the only behaviour library for components it covers. The calendar, range calendar and date pickers are qntx/ui's own grid on Base UI parts (Popover, Button) with date math from `@internationalized/date` 3.12.4 (Apache-2.0, published 2026-09-01, 5.0 KB gzip for the functions a calendar needs). The static `Table` is our own markup; `DataTable` (sorting, selection, later filtering, pagination and virtualisation) uses `@tanstack/react-table` 9.3.1 (MIT, published 2026-10-12) for its state model and renders our parts.

Evidence (spike S3-web: one calendar with single and range selection, inside a Base UI Popover as a date picker, and one 50-row sortable, selectable table, built three ways; figures `0002/s3-web-calendar-own.png`, `0002/s3-web-calendar-rac.png`, `0002/s3-web-calendar-rdp.png`, `0002/s3-web-table.png`, `0002/s3-web-rtl.png`):

|                        | Own on Base UI                                                                          | React Aria Components 1.23.0                                | react-day-picker + TanStack Table                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| gzip over the base app | +37.3 KB (both)                                                                         | +119 KB                                                     | +19.7 KB (day picker), +11.7 KB (table)                                                                            |
| Authored lines         | calendar 178, table 82                                                                  | 190 (both)                                                  | calendar 59, table 104                                                                                             |
| axe                    | 1 minor (empty selection header, ours to fix)                                           | 0                                                           | 1 serious on 62 nodes (`label-content-name-mismatch`: day buttons labelled "Tuesday, December 1st, 2026" show "1") |
| Keyboard (APG grid)    | complete: arrows, Home/End to week bounds, PageUp/PageDown, one tab stop; sort by Enter | Home/End jump to month bounds; cells are `div[role=button]` | correct; navigation buttons have no visible text                                                                   |
| RTL, ar-EG and fr-FR   | correct                                                                                 | correct                                                     | correct                                                                                                            |
| Styling hooks          | our `data-*`                                                                            | `data-*` and render props                                   | class names per modifier                                                                                           |

Why: our calendar was the smallest and the most correct, and it matches the state-attribute contract of every other component; the spike's hand-written `Date` helpers are replaced by `@internationalized/date` (time zones, daylight saving, non-Gregorian calendars) for 5 KB. For the table, the spike's own code covered sorting in 82 lines, but `DataTable`'s later features (column visibility, pinning, filtering, pagination, virtualisation) are exactly TanStack Table's headless model at 11.7 KB.

Rejected: React Aria Components as a second behaviour layer (three times the weight, a second state and styling model next to Base UI, Home/End deviating from the APG grid); react-day-picker (axe serious failure by default, its own class-name styling model).

Accessibility test plan for the calendar (a gate from tier 3; every item is an automated test unless marked manual):

- Keyboard per the WAI-ARIA APG grid pattern and its date picker dialog example: arrows move by day and week; Home and End to the start and end of the week; Page Up and Page Down by month, with Shift by year; Enter and Space select; one tab stop in the grid (roving `tabindex`); on open, focus goes to the selected date or today; Escape closes the popover and returns focus to the trigger.
- Semantics: `role="grid"` labelled by the visible month heading; weekday column headers with the full weekday name as their accessible name; each day's accessible name is the full date and contains the visible number (`label-content-name-mismatch` cannot occur); `aria-selected` on the selection, `aria-current="date"` on today, `aria-disabled` on unavailable dates; range start, end and in-range days state their role in the accessible description.
- Announcements: the month heading is a polite live region, so paging announces the new month; selection is announced through the trigger's value. Manual per release: VoiceOver with Safari on macOS and NVDA with Firefox on Windows run a scripted pass (open, page, select, range, close).
- Right-to-left: `ar-EG` and `he-IL` render mirrored grids, Left Arrow moves to the next day, navigation chevrons mirror, and `ar-EG` shows Arabic-Indic digits.
- Non-Gregorian calendars through `@internationalized/date`: Islamic (Umm al-Qura), Hebrew, Persian, Buddhist and Japanese render with correct month lengths, eras and first day of the week per locale, and keyboard paging crosses month and year boundaries correctly.
- Values are `CalendarDate` (no time, no time zone) for date pickers; tests cover daylight-saving boundaries when a `ZonedDateTime` is converted for display.
- axe on every calendar specimen, open, in every theme, brand and direction.

Replacement rule: these tests are written against qntx/ui's public API and the ARIA tree, not against our grid's internals. If Base UI ships a calendar part that passes the same suite, qntx/ui replaces its own grid with it in the next minor release, with no API change.

### D5. Documentation site: fumadocs on Next.js, API tables from our types

Decision: `apps/docs` is fumadocs 16.20.0 (MIT) on Next.js 16.5.1. Prop, part and state tables come from a generator in qntx/ui (TypeScript compiler API over `*.types.ts` and the recipes) that writes JSON during the docs build; the same generator feeds the drift check, so a table cannot fall behind its type.

Evidence (spike S4: the Button page built in both stacks with a live variant × tone × size grid generated from the recipe, a native screenshot, an API table and a slot and state table; figures `0002/s4-docs-fumadocs.png`, `0002/s4-docs-starlight.png`):

|                              | fumadocs on Next.js                                                                                                          | Astro Starlight 0.43.2                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Glue and config              | about 157 lines                                                                                                              | about 139 lines                                                |
| Direct dependencies          | 8                                                                                                                            | 9                                                              |
| Build                        | 1.9–3.0 s                                                                                                                    | 2.0 s                                                          |
| Dev server ready             | 0.13 s                                                                                                                       | 1.3 s                                                          |
| Page JS                      | about 1,080 KB                                                                                                               | about 815 KB                                                   |
| Compound parts in API tables | one table per part (Select: 5)                                                                                               | same                                                           |
| Dark mode with our tokens    | no glue                                                                                                                      | no glue                                                        |
| Problem met                  | `fumadocs-ui` preset's `@plugin` typography does not resolve under Turbopack's PostCSS; fixed by importing the generated CSS | `jsxDEV` from a dev build of the library (fixed at the source) |

Why: both stacks meet the requirement; fumadocs is the stack docs.qntx.org already runs, every example and future playground is plain React without island boundaries, and the docs chrome can later be built from qntx/ui itself. The 30 % larger page JS of Next.js is acceptable for a documentation site.

Rejected: Starlight (an island boundary around every interactive example and a second documentation stack for the same organisation); `fumadocs-typescript` (it renders props only; our generator also emits parts, state attributes and recipe variants from the same pass).

### D6. Testing: interaction states and open overlays on web, simulator screenshots of every specimen, automated accessibility

Decision:

- Web visual: specimens declare a state either by props (`defaultOpen`) or by a driver (`hover`, `press`, `focus` by keyboard, `click`) that the Playwright suite runs before the screenshot. Waits: reduced motion, animations off, `data-open` present with no `data-starting-style`/`data-ending-style`, fonts ready. Phase A's pinned container runner gains the driver hook (today `gallery.spec.ts` only renders static states).
- Accessibility on web: `@axe-core/playwright` 4.14.1 (MPL-2.0, test-only, never shipped) over every specimen, open overlays included; any serious or critical violation fails the gate.
- Native visual: `apps/gallery-native` registers every specimen behind a deep link (`qntxgallery://specimen/<id>?brand=&theme=&density=`); the runner overrides the status bar, cold-starts per specimen (sheets otherwise survive between specimens), waits for a `specimen-ready` test ID and screenshots. Build, simulator and Metro management come from qntx/social's `tools/native-preview` (per-worktree build keyed by an input hash, a dedicated simulator per lane, its own Metro port), ported into qntx/ui; Maestro drives interaction flows.
- Accessibility on native: a golden file per specimen of label, value and state from Maestro's hierarchy, plus unit assertions of `accessibilityRole` and `accessibilityState`, because Maestro does not expose roles or traits.

Evidence (spike S5; figures `0002/s5-web-states.png`, `0002/s5-native-specimens.png`): 10 web state specimens (Dialog and Select open, Tabs focus-visible, Button rest/hover/pressed/focus-visible/disabled/loading, TextField invalid) gave 0 pixel differences over three runs. The first run captured the invalid TextField without its error (Base UI 1.9 shows `Field.Error` with `match`, not `forceShow`), so that specimen was stable in the wrong state; after the fix it shows the danger border and message and the three-run result is again 0 differences for all 10. axe found two real defects in the S2 components, both convention gaps now in §8: a Close button nested in a trigger (`nested-interactive`) and a Select trigger with no name when it shows only an icon or value (`button-name`). Base UI's focus guards (`aria-hidden` elements with `tabIndex=0`, by design) report `aria-hidden-focus` on open Selects; the gate excludes them by selector, as the directions gate does. Native: 7 specimens × 2 runs, 0 differences on five; the loading spinner and the settling select sheet differ inside their animated region only (masked as on web), about 22 s per specimen with cold starts; the accessibility golden was stable across runs after filtering the clock and carrier.

Rejected: a static-only visual suite (misses every overlay and interaction state); Detox (a second test runtime next to Maestro and native-preview); per-component manual screenshots.

### D7. Visual direction: soft depth (B) for QNTX, the Meowl look (C) for Meowl

Decision (coordinator, 2026-12-14): the QNTX brand is direction B "soft depth": ink accent on an achromatic neutral, a grey canvas with floating white cards, pill controls with 12 px fields, 20/28 surface and modal radii, two-layer soft shadows, glass on transient overlays and on the mobile tab bar, depth in dark through lighter layers, top highlights and hairline edges. Data views use compact density, and grouped lists use inset hairline separators. Meowl is direction C, its current look expressed in the new tokens. QNTX gets no hue accent: hue marks status only. Inter and Geist Mono are accepted on the web under the conditions of §C.2. Values are in §C.15.

Evidence (`0002/directions/`, README there): three directions rendered from one component set and one pair of composed screens (13 component pages, a 375 px wallet home and a 1280 px dashboard, light and dark, 2x), each a token configuration with no recipe branch; three quality rounds against the documentation of shadcn/ui and HeroUI v3; the B wallet on the iOS simulator with the platform glass tab bar matching the web render. The brand facts come from qntx/qntx.org (§C.0): monochrome, ink `#171717` as the only action colour, a pill call to action, system fonts.

Why: B answers the owner's complaint ("plain, no modern aesthetics") with shape, depth and material, not with a colour the brand lacks; its pill is the site's own button; its glass and concentric radii follow Apple's rules on the platform where the wallet runs; it needs no recipe branch, only token data.

Conditions the coordinator set, met before B was final: the switch thumb, segmented thumb, control borders and invalid borders reach 3:1 (WCAG 1.4.11) in every theme, through the generator-computed `border.control`, `danger.solid` for every invalid border (the generator places the dark red solid so it reaches 3:1 on surface and canvas) and the ink thumb; dark separators are at least as visible as light ones and weaker than control borders (a design rule, gated, §C.8); the contrast gate covers every state-identifying non-text pair; web and iOS follow one list rule (inset hairlines, row height from the density token) and differ only by the platform type ramp; `tone="accent"` and `tone="neutral"` stay in the API and are documented as identical in QNTX.

Rejected: A "quiet precision" (strongest on dense tables and closest to the site's tone, but flat: hierarchy by weight alone, utilitarian on mobile; its density and separators survive as settings of B); a hue accent for QNTX (no basis in the identity, and it would compete with status hues).

## 6. Packages

| Package                         | Contents                                                                                                                                                                | Depends on                                            |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `@qntx/ui-tokens`               | Typed token source (scales, roles, component tokens, dimensions), generator API, outputs: `tailwind.css`, `uniwind.css`, typed module, DTCG export                      | none at runtime                                       |
| `@qntx/ui-icons`                | Glyph data as per-icon modules, SVG files, SF Symbol and Material Symbol mappings                                                                                       | none                                                  |
| `@qntx/ui`                      | Foundation (View, Text, Pressable, Icon, materials, motion, provider) and the general catalogue, one entry point per component (`@qntx/ui/button`) plus the root barrel | tokens, icons, Base UI (web), platform peers (native) |
| `@qntx/ui-crypto`               | Amount, AmountInput, Address, AssetMark, NetworkMark, QrCode, NumericKeypad                                                                                             | `@qntx/ui`                                            |
| `@qntx/ui-patterns`             | Product compositions: app shell, collapsing top bar, tab pager, settings list, sheet header, empty and error states                                                     | `@qntx/ui`                                            |
| `apps/docs` (private)           | Documentation site (D5)                                                                                                                                                 | all                                                   |
| `apps/gallery` (private)        | Web specimens and the visual suite                                                                                                                                      | all                                                   |
| `apps/gallery-native` (private) | Expo app rendering every specimen on iOS and Android, source of native screenshots (D6)                                                                                 | all                                                   |

All published packages share one version (lockstep, as RFC 0001 §14). `@qntx/ui-icons` reverses RFC 0001 §8: the docs site, qntx.org (Astro, no React) and `@qntx/ui-crypto` now consume glyphs without the components, and the Android Material Symbol mapping needs a home next to the SF Symbol one. A copy-paste registry is added later only for page-level blocks (§12).

Dependencies. Exact pins; every version was published at least 7 days before 2026-12-14 and is licensed compatibly with MIT OR Apache-2.0 (MPL-2.0 for a test-only tool that is never shipped). Dates from the npm registry, checked 2026-12-14.

| Package                            | Version | Published  | Licence    | Used by                                    | Status                      |
| ---------------------------------- | ------- | ---------- | ---------- | ------------------------------------------ | --------------------------- |
| `@base-ui/react`                   | 1.9.0   | 2026-10-09 | MIT        | `@qntx/ui` web behaviour                   | Phase A                     |
| `class-variance-authority`         | 0.7.1   | 2024-11-26 | Apache-2.0 | recipes (D3)                               | Phase A                     |
| `culori`                           | 4.0.2   | 2025-06-27 | MIT        | token generator (D1)                       | Phase A                     |
| `tailwindcss`                      | 4.3.5   | 2026-11-06 | MIT        | web styling                                | Phase A                     |
| `uniwind`                          | 1.13.2  | 2026-11-05 | MIT        | native styling and permutation themes (D2) | Phase A                     |
| `@expo/ui`                         | 58.1.0  | 2026-12-02 | MIT        | SwiftUI and Compose controls (D2)          | Phase A (58.1.2 is too new) |
| `expo-glass-effect`                | 58.0.6  | 2026-11-26 | MIT        | Liquid Glass (§C.6)                        | Phase A                     |
| `@lodev09/react-native-true-sheet` | 4.1.0   | 2026-11-07 | MIT        | native sheets (D2)                         | Phase A                     |
| `@internationalized/date`          | 3.12.4  | 2026-09-01 | Apache-2.0 | calendar and date pickers (D4)             | new                         |
| `@tanstack/react-table`            | 9.3.1   | 2026-10-12 | MIT        | `DataTable` state (D4)                     | new                         |
| `fumadocs-core`, `fumadocs-ui`     | 16.20.0 | 2026-12-07 | MIT        | `apps/docs` (D5)                           | new (16.20.5 is too new)    |
| `next`                             | 16.5.1  | 2026-12-07 | MIT        | `apps/docs` (D5)                           | new for docs                |
| `@fontsource-variable/inter`       | 5.3.1   | 2026-12-06 | OFL-1.1    | QNTX web text face (§C.2)                  | new, font files self-hosted |
| `@fontsource-variable/geist-mono`  | 5.3.1   | 2026-12-06 | OFL-1.1    | QNTX web mono face (§C.2)                  | new, font files self-hosted |
| `@axe-core/playwright`             | 4.14.1  | 2026-11-24 | MPL-2.0    | accessibility gate (D6), test only         | new, never shipped          |

Maestro (Apache-2.0) drives native flows (D6); it is a command-line tool installed outside npm (the npm package named `maestro` is unrelated). Rejected in D1–D5 and not proposed: tailwind-variants, Terrazzo, React Aria Components, react-day-picker, RN Primitives, HeroUI Native, Astro Starlight.

## 7. Design language

The rules are appendix C; each is checkable in review, by a recipe or by a test. The ones that shape every component:

- The QNTX brand starts from qntx.org's identity: monochrome with an ink accent (§C.0, §C.8); hue means status. Meowl keeps its green accent as a second brand.
- Typography: Inter and Geist Mono on the web for QNTX, the system fonts on native; ten shared roles with per-platform sizes; tabular numerals for amounts, slashed-zero mono for addresses (§C.2).
- 4-point spacing; radius roles per direction with the concentric rule computed by the tokens package (§C.3, §C.4).
- Depth: hairline or shadow by direction in light, lighter layers with highlights in dark; Liquid Glass only on the functional layer, with opaque fallbacks (§C.5, §C.6).
- Colour: 12-step OKLCH scales with one role per step; the APCA constraint decides the text colour on solids, and hover moves toward more contrast (§C.7, §C.8).
- One state model with the same `data-*` attributes and token changes on both trees (§C.11); motion from spring tokens with a Reduce Motion path (§C.12); density changes component tokens only (§C.14); content rules from the brand's voice (§C.16).

## 8. Component conventions (definition of done)

A component is done when every item below holds on web, iOS and Android. The conformance suite (tier 0) turns each checkable item into a test that runs for every component in the registry; a component missing from the registry fails the gate.

API

1. One entry point `@qntx/ui/<name>` and the root barrel. Compound components export a `Name` namespace whose parts mirror Base UI's part names (`Select.Root`, `Select.Trigger`, `Select.Value`, `Select.Popup`, `Select.Item`); single-element components (`Badge`, `Spinner`, `Kbd`) export `Name`.
2. Content through `children`. String props only for accessibility text or where a platform control requires a string (native menu titles, SwiftUI picker labels).
3. Vocabulary, no synonyms: `variant` solid | soft | outline | ghost (+ `link` on Button); `tone` neutral | accent | danger | success | warning; `size` sm | md | lg. State props use Base UI's names: `value`/`defaultValue`/`onValueChange`, `checked`/`defaultChecked`/`onCheckedChange`, `open`/`defaultOpen`/`onOpenChange`, `disabled`, `invalid`, `loading`. Actions use `onPress` on both platforms.
4. Every part takes `className`, merged last; web parts take Base UI's `render`. Every part sets `data-slot="<name>-<part>"` and the state attributes of §C.10 on both trees.
5. Variants live in `<name>.styles.ts`, one `cva` call per slot; component files contain no class strings. Recipes use token utilities only (`h-control-md`, `rounded-control`, `bg-accent-solid`); the class check rejects raw values and arbitrary-value utilities.
6. Props, parts, state attributes and recipe variants are typed in `<name>.types.ts`, which the docs extractor reads (D5). Native-only and web-only props are typed per platform file and documented as such.
7. Native composition: every Compose control is a direct child of its own `Host` (a React Native `View` in between renders nothing on Android), slot children of Compose controls are Compose `Text`, never raw strings, every platform control receives the brand's full colour set from the tokens (Compose otherwise falls back to Material's default violet), and every SwiftUI `Host` receives the app's colour scheme (`preferredColorScheme`; a `Host` renders light by default, so a SwiftUI label was black on a dark panel in S3 until set).

Accessibility

8. Keyboard model per the WAI-ARIA APG pattern the component implements, tested by interaction tests on web (the pattern is named on the docs page).
9. Accessible name enforced by types: a part with no visible label requires `aria-label` (union type), so `button-name` and `label` violations cannot compile. A Select trigger always has a name, also when it shows only an icon or a value (S5 defect).
10. No interactive element inside a trigger or another interactive part (S5 `nested-interactive` defect): close buttons, clear buttons and inline actions are siblings, positioned by the parent.
11. Native: `accessibilityRole`, `accessibilityState` (`selected`, `checked`, `disabled`, `busy`, `expanded`) and `accessibilityValue` set on the element that carries the state; asserted by unit tests and by the Maestro accessibility golden (D6).
12. axe on every specimen, overlays open: zero serious or critical violations.
13. Reduce Motion, Reduce Transparency and the text size settings (Dynamic Type up to AX5 with the per-role caps of §C.2; browser text size and `data-text-size`) change the component as §C.6, §C.11 and §C.2 say; specimens exist for each.
14. Right-to-left: logical classes only (`ms-`, `pe-`, `start-`), directional icons mirror, a right-to-left specimen per component (Arabic content) on web and native.

States, themes, brands and density

15. Every state of §C.10 that applies to the component has a specimen, forced by props or by a driver (D6): rest, hover, pressed, focus-visible, selected or checked, disabled, loading, invalid, open.
16. Specimens render in every theme × brand × density permutation; the contrast gate covers every colour pair the recipe uses (WCAG 2.2 and APCA, §C.7).

Tests and baselines

17. Unit and interaction tests for the behaviour qntx/ui adds on top of Base UI or the platform control (composition, controlled and uncontrolled state, events on both trees).
18. Web visual baselines for every specimen (states and open overlays) in the pinned container runner; native baselines from the iOS simulator and the Android emulator through the deep-link specimen registry (D6).
19. A consumer fixture compiles and renders the component from the packed tarball in a Vite app with no React Native packages installed (Phase A's fixtures).

Documentation and release

20. A docs page (§11) with description, live example, variant grid generated from the recipe, anatomy, generated API tables per part, state attribute table, keyboard table, native screenshots (iOS and Android, light and dark), the behaviour base (Base UI part, platform control or own view) and the lifecycle badge.
21. A changelog entry under the component's name in the release notes; a breaking change states the migration in one paragraph.

## 9. Catalogue in tiers

Work proceeds tier by tier; a tier is finished when each of its components meets §8 and qntx/social uses it on web, iOS, Android and Electron (§12). Behaviour base: web column names the Base UI part (or our own markup); native column names the platform control (P), our own view (O) or "web only".

### Tier 0: foundations

Tokens v2 (D1: three tiers, typed role union, component-tier utilities, theme × brand × density, ink and hue accents, DTCG export); `@qntx/ui-icons` (glyphs, SF Symbol and Material Symbol maps); foundation primitives carried from Phase A with `data-*` passthrough (View, Text, Pressable, ScrollView, List, SafeArea, Image, Icon, materials, motion tokens and spring sampler, provider with theme, brand, density, direction, locale and default strings); the recipe helpers and class check; the conformance suite; `apps/gallery` and `apps/gallery-native` with the specimen registry and both runners (D6); `apps/docs` skeleton with the extractor (D5).

### Tier 1: actions and forms

| Component                                    | Web behaviour                   | Native behaviour                                        |
| -------------------------------------------- | ------------------------------- | ------------------------------------------------------- |
| Button, ButtonGroup                          | Base UI Button; own group       | O                                                       |
| IconButton                                   | Base UI Button                  | O (glass variant on the functional layer, §C.6)         |
| Toggle, ToggleGroup                          | Base UI Toggle, ToggleGroup     | O                                                       |
| Field, Fieldset, Form                        | Base UI Field, Fieldset, Form   | O                                                       |
| TextField, TextArea, SearchField, InputGroup | Base UI Input in Field          | P (`TextInput`) inside our Field                        |
| NumberField                                  | Base UI NumberField             | P (`TextInput`) + O steppers                            |
| Checkbox, CheckboxGroup                      | Base UI Checkbox, CheckboxGroup | O (no iOS platform checkbox; one look on both)          |
| RadioGroup                                   | Base UI RadioGroup              | O                                                       |
| Switch                                       | Base UI Switch                  | P (SwiftUI `Toggle`, Compose `Switch`)                  |
| SegmentedControl                             | Base UI ToggleGroup (single)    | O (D2: platform pill cannot take the accent)            |
| Select                                       | Base UI Select                  | O (trigger + list in true-sheet, D2)                    |
| Slider                                       | Base UI Slider                  | P (SwiftUI `Slider`) with Phase A's Reanimated fallback |
| Badge, Kbd                                   | own markup                      | O (Kbd web only)                                        |
| Avatar, AvatarGroup                          | Base UI Avatar                  | O                                                       |
| Spinner, Skeleton                            | own                             | O                                                       |
| Progress, Meter, ProgressRing                | Base UI Progress, Meter         | O                                                       |
| Separator, Link                              | Base UI Separator; anchor       | O                                                       |

### Tier 2: overlays and navigation

| Component                               | Web behaviour                      | Native behaviour                                               |
| --------------------------------------- | ---------------------------------- | -------------------------------------------------------------- |
| Dialog, AlertDialog                     | Base UI Dialog, AlertDialog        | AlertDialog P (platform alert); Dialog O content in true-sheet |
| Sheet, Drawer                           | Base UI Drawer                     | P (true-sheet)                                                 |
| ActionSheet                             | Base UI Menu in a Drawer           | P (platform action sheet)                                      |
| Popover                                 | Base UI Popover                    | O (anchored view; sheet on compact width)                      |
| Tooltip                                 | Base UI Tooltip                    | web only (no hover; the label becomes `accessibilityHint`)     |
| PreviewCard (hover card)                | Base UI PreviewCard                | web only                                                       |
| Menu, ContextMenu                       | Base UI Menu, ContextMenu          | P (SwiftUI `Menu`/`ContextMenu`, Compose `DropdownMenu`)       |
| Menubar                                 | Base UI Menubar                    | web only (Electron and desktop web)                            |
| Toast                                   | Base UI Toast                      | O                                                              |
| Tabs                                    | Base UI Tabs                       | O                                                              |
| Accordion, Collapsible                  | Base UI Accordion, Collapsible     | O (S3)                                                         |
| Combobox, Autocomplete                  | Base UI Combobox, Autocomplete     | O (search field + list in true-sheet)                          |
| CommandMenu                             | Base UI Dialog + Autocomplete      | web only                                                       |
| NavigationMenu, Breadcrumbs, Pagination | Base UI NavigationMenu; own markup | web only                                                       |
| Toolbar                                 | Base UI Toolbar                    | O                                                              |
| ScrollArea                              | Base UI ScrollArea                 | P (`ScrollView`)                                               |

### Tier 3: data and dates

| Component                              | Web behaviour                                                     | Native behaviour                                         |
| -------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------- |
| Table                                  | own markup                                                        | O (rows as a list)                                       |
| DataTable                              | `@tanstack/react-table` 9.3.1 state, our parts (D4)               | web only; native products use List                       |
| List, ListItem, Listbox                | own markup (APG listbox for Listbox)                              | O                                                        |
| Calendar, RangeCalendar                | own grid on Base UI parts + `@internationalized/date` 3.12.4 (D4) | P (SwiftUI graphical `DatePicker`, Compose `DatePicker`) |
| DateField, DatePicker, DateRangePicker | own + Base UI Popover                                             | P (platform date pickers, Phase A)                       |
| TimeField                              | own segmented field                                               | P                                                        |
| OTPField                               | Base UI OTP field                                                 | P (`TextInput`, one-time-code content type) + O cells    |
| LineChart, Sparkline                   | own SVG (Phase A)                                                 | O (Phase A)                                              |

Carousel, resizable panels and a general chart library are out of the catalogue until a product needs them.

### Tier 4: crypto kit and patterns

`@qntx/ui-crypto`: Amount, AmountInput, Address, AssetMark, NetworkMark, QrCode, NumericKeypad, TransactionRow, rebuilt on the tier 1–3 parts with the numeric rules of §C.2. `@qntx/ui-patterns`: app shell (sidebar layout on desktop, tab layout on mobile), collapsing top bar, tab pager, settings list, sheet header, empty and error states, rebuilt on general `List`. Media (Video, Audio, ImageViewer) stays in `@qntx/ui` and moves to the new conventions in this tier.

## 10. Lifecycle and versioning

- Every export carries one stage in its TSDoc, read by the docs extractor (D5) and checked by the gate: `@experimental` (API may change in any minor; docs badge "Experimental"), stable (no tag; breaking changes only in a major), `@deprecated <replacement>` (TypeScript strikes it through in editors; removed in the next major). No new tool is needed: the extractor that writes the API tables reads the tags.
- A component enters as experimental and becomes stable when it meets §8 and one product has shipped it for one release.
- The gate fails when a stable export references an experimental type, or when a deprecated export has no replacement named.
- Versions: one version for every published package (lockstep, RFC 0001 §14), semver. Phase A was never published (`0.0.0`); v2 publishes `0.x` from tier 0, and `1.0.0` when tiers 0–2 are stable and qntx/social runs on them. Release notes group entries by component (§8 item 21).
- No compatibility layers (AGENTS.md): a replaced API is removed in the release that replaces it while the version is `0.x`, and deprecated for one minor after `1.0.0`.

## 11. Documentation site

`apps/docs` (D5) is fumadocs on Next.js, built and link-checked by `bun run check`, deployed with docs.qntx.org.

- Structure: Getting started (installation per consumer: Vite, Next.js, Astro, Expo, Tauri, Electron), Foundations (colour scales with their contrast tables, typography, spacing, radius, elevation, materials, motion with live springs, icons, density, all generated from `@qntx/ui-tokens`), Components (tiers 1–3), Crypto, Patterns, Brands, Changelog.
- Component page: §8 item 20. The variant grid, API tables and state tables are generated; the prose (when to use, when not, content rules) is written.
- The docs chrome has a theme × brand × density switcher that sets the root attributes, so every example renders in each brand without a rebuild.
- Native screenshots on the page are the visual baselines of `apps/gallery-native` (D6), so the docs show what the tests check.
- The docs site is built from qntx/ui itself once tier 2 is stable (navigation, menus, command menu), which makes it the first consumer of every release.

## 12. Adoption by qntx/social

Meowl (qntx/social) is the first consumer and the proof of each tier.

1. Before tier 0: social completes its move to Phase A (`@qntx/ui` 0.0.0 from the workspace); Meowl's token extension moves to social as RFC 0001 planned.
2. Tier 0: social switches to tokens v2 with the Meowl brand (`mono` neutral, `green` accent, its radii and materials, direction C). Screens must match today's Meowl look; the native and web visual suites of social show the differences, which are fixed in the brand data, not in screens.
3. Tiers 1–3: for each tier, one pull request in social replaces every use of the replaced Phase A components with the v2 component and deletes the old imports; qntx/ui removes the Phase A component in the same release (no compatibility layer). Each tier is accepted when social's screens pass its visual and accessibility suites on web, iOS, Android and Electron.
4. Tier 4: social moves its crypto views and app shell to `@qntx/ui-crypto` and `@qntx/ui-patterns`; Meowl-only compositions stay in social.

## 13. What stays from Phase A and what is replaced

Stays: the two-tree architecture (DOM on web, native tree with platform controls); Base UI on web; Tailwind v4 and Uniwind; precompiled packages with the React Compiler; `bun run check` and its gates; the consumer fixtures from packed tarballs; contrast governance (now WCAG and APCA over every required pair); the typed token extension; platform date pickers, menus, true-sheet and Liquid Glass materials; the Phase A foundation primitives; the pinned container runner for web baselines.

Replaced: the one-tier token set (36 roles) by three tiers with scales, brands and density; every component API (by §8: compound parts, one vocabulary, recipes, `className` and state attributes on both trees); the JS Switch on native (platform switch); the static-only visual suite (states and open overlays, plus native baselines); hand-written documentation (generated tables); Meowl patterns in the general catalogue (moved to `@qntx/ui-patterns` or back to social).

## 14. Risks

| Risk                                                                                                                                                                                                | Effect                                                                                   | Mitigation                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Uniwind themes per permutation (theme × brand × density = 12 per brand pair, growing with brands)                                                                                                   | Larger native CSS, slower Metro, silent failures when a variant is not nested in `:root` | The generator emits and registers the themes; a test bundles every permutation; brands beyond two are added only with a measured CSS size                                                      |
| true-sheet presents by instance ref, naming collisions, sheets surviving navigation                                                                                                                 | Wrong sheet open, flaky native screenshots                                               | Instance refs only (D3), cold start per specimen (D6)                                                                                                                                          |
| Platform coverage: D2 holds on iOS and Android, Electron is unproven; Compose controls fall back to Material violet unless themed; true-sheet content on Android does not inherit the Uniwind scope | A control off-brand on Android, unthemed sheet content, Electron-only defects found late | §8 item 7 (full colour set to every platform control, checked by the conformance suite); sheet content wraps itself in `ScopedTheme`; Electron is in every tier's acceptance from tier 1 (§12) |
| APCA-constrained palettes                                                                                                                                                                           | A future brand hue may not reach Lc 75 with either text colour                           | The generator moves the solid's lightness and fails the build if no step passes                                                                                                                |
| fumadocs and Next.js under Turbopack (PostCSS `@plugin` did not resolve in S4)                                                                                                                      | Docs build breaks on an upgrade                                                          | Docs import the generated CSS; docs build is in the gate                                                                                                                                       |
| Native screenshot time (about 22 s per specimen with cold starts)                                                                                                                                   | Native suite of a few hundred specimens takes hours                                      | Run native baselines per changed component, full runs nightly on a dedicated simulator                                                                                                         |
| Own calendar (D4)                                                                                                                                                                                   | Accessibility defects that a library would have fixed                                    | The test plan in D4 is a gate; replace our grid when Base UI ships a calendar that passes it                                                                                                   |
| Ink accent (QNTX brand)                                                                                                                                                                             | Selection and focus rely on lightness only                                               | Links underlined, selection paired with a check or indicator, focus ring contrast in the gate                                                                                                  |
| Liquid Glass changes across iOS releases                                                                                                                                                            | Materials look different per release                                                     | Glass only on the functional layer through `expo-glass-effect`, opaque fallback with Reduce Transparency                                                                                       |
| Dependencies near the 7-day line (fumadocs 16.20.0 and Next.js 16.5.1 were 7 days old when chosen)                                                                                                  | A defect fixed in a later patch                                                          | Exact pins; each upgrade is a reviewed change that meets the 7-day rule and passes the docs build in the gate                                                                                  |
| Web fonts (Inter, Geist Mono) on the QNTX brand                                                                                                                                                     | Layout shift and a heavier first load                                                    | Self-hosted variable woff2, Latin subset, `font-display: swap`, metric-matched fallback with `size-adjust` (§C.2)                                                                              |

## 15. References (accessed 2026-12-14)

Every link below returned HTTP 200 on 2026-12-14 (two moved and are given at their new address); qntx/qntx.org is private and resolves for organisation members.

Behaviour and components

- Base UI, quick start: <https://base-ui.com/react/overview/quick-start>
- TanStack Table: <https://tanstack.com/table/latest>
- `@internationalized/date`: <https://react-aria.adobe.com/internationalized/date/>
- shadcn/ui (benchmark and reference renders only): <https://ui.shadcn.com/>
- HeroUI v3 components (benchmark and reference renders only): <https://heroui.com/en/docs/react/components>

Native

- Expo UI (SwiftUI and Jetpack Compose): <https://docs.expo.dev/versions/latest/sdk/ui/>
- Expo GlassEffect: <https://docs.expo.dev/versions/latest/sdk/glass-effect/>
- Uniwind: <https://docs.uniwind.dev/>
- Apple Human Interface Guidelines, Materials: <https://developer.apple.com/design/human-interface-guidelines/materials>
- Apple, Liquid Glass technology overview: <https://developer.apple.com/documentation/technologyoverviews/liquid-glass>
- Material 3 motion: <https://m3.material.io/styles/motion/overview>

Tokens and colour

- Design Tokens Format Module 2025.10: <https://www.designtokens.org/tr/2025.10/format/>
- Radix Colors, understanding the scale: <https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale>
- APCA in a nutshell: <https://git.apcacontrast.com/documentation/APCA_in_a_Nutshell>

Accessibility and testing

- WCAG 2.2: <https://www.w3.org/TR/WCAG22/>
- WAI-ARIA APG grid pattern: <https://www.w3.org/WAI/ARIA/apg/patterns/grid/>
- WAI-ARIA APG date picker dialog example: <https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/>
- axe-core: <https://github.com/dequelabs/axe-core>
- Maestro: <https://docs.maestro.dev/>

Documentation

- Fumadocs: <https://www.fumadocs.dev/>

qntx sources

- RFC 0001, design system Phase A: [`docs/rfc/0001-design-system.md`](0001-design-system.md)
- QNTX identity: qntx/qntx.org (private repository; facts in appendix C §C.0)
- Appendices of this RFC: [A](0002/benchmark.md), [B](0002/gap-analysis.md), [C](0002/design-language.md), [visual directions](0002/directions/README.md), [Android D2](0002/android-d2/README.md), [D](0002/spikes.md), [E](0002/token-boundary.md), [F](0002/waves.md)
