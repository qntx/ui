# RFC 0002: qntx/ui version 2, design language and architecture

- Status: draft
- Author: worker U1
- Date: 2026-12-14
- Baseline: Phase A, `feat/design-system-v1` at `b962d6b` (RFC 0001)
- Appendices: [A benchmark](0002/benchmark.md), [B gap analysis](0002/gap-analysis.md), [C design language](0002/design-language.md) (draft), [D spikes](0002/spikes.md); figures in `docs/rfc/0002/`

## 1. Summary

<!-- written last -->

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

Constraint found by S1, carried into the design language: APCA makes white text on a solid require lightness ≤ 0.53, and dark text on mid-lightness solids never reaches Lc 75. Solids are therefore either dark enough for white text or light enough for near-black text (amber and other bright hues use dark text); dark-theme solids stay at the light-theme lightness, so in dark themes step 8 can be lighter than step 9.

### D2. Native: platform control or own view, by rule

Rule (written before the spike, applied to each component, never per variant):

- Platform control when all hold. P1: users expect the platform's look and behaviour for this control. P2: it carries the brand through tokens: accent tint, size, density, disabled, and the invalid state on the control or through the `Field` around it. P3: it reports the same state and events as the web part (`value`/`onValueChange`, `checked`/`onCheckedChange`, `open`/`onOpenChange`, `disabled`), so the public API stays one.
- Own view when any holds. O1: the design language needs a look or a state the platform control cannot show. O2: the control must look the same on web and native inside one composed component.
- A need for rich content (icons, balances, descriptions in options) is a different component (`Combobox`, `Listbox`), not a prop on the platform one.

Evidence (spike S3-native, iOS 27.2 simulator, Expo SDK 58, `@expo/ui` 58.1.0; figures `0002/s3-rule-*.png`, `0002/s3-select-*.png`, `0002/s3-accordion-*.png`):

| Control          | Platform control tested       | Brand that applies                          | Brand that cannot apply                        | Events                      | Verdict                                                                                                      |
| ---------------- | ----------------------------- | ------------------------------------------- | ---------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Switch           | SwiftUI `Toggle`, `UISwitch`  | accent tint, light and dark                 | size, density                                  | `checked`/`onCheckedChange` | platform (P1–P3 hold; invalid is shown by `Field`)                                                           |
| SegmentedControl | SwiftUI `Picker` segmented    | none: the selection pill stays system white | accent, radius, density                        | value                       | own view (P2 fails)                                                                                          |
| Select           | SwiftUI menu `Picker`         | label accent                                | invalid, density, radius; no open/close events | value only                  | own view (P3 fails: no `open`/`onOpenChange`, so the web API cannot be kept): trigger and list in true-sheet |
| Date picker      | SwiftUI `DatePicker`          | accent inside the popover only              | trigger tint, invalid                          | value                       | platform (P1 strong; invalid through `Field`; trigger styling is recorded as a limit)                        |
| Menu             | SwiftUI `Menu`, `ContextMenu` | accent                                      | radius, density (system menus)                 | actions                     | platform (P1–P3 hold for action menus)                                                                       |
| Sheet            | true-sheet                    | platform chrome, fully themed content       | grabber and detent motion are the system's     | `open`/`onOpenChange`       | platform                                                                                                     |

No platform control shows an invalid state; every invalid state in v2 is drawn by `Field` (border and message) around the control.

Controls with no platform equivalent (Select's list, Accordion) were built three ways:

|                          | Own views               | RN Primitives 1.5.2 (MIT)                                                                         | HeroUI Native 1.1.1 (Apache-2.0)                                                                                                                       |
| ------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| JS added (`expo export`) | baseline                | about 20 KB                                                                                       | about 991 KB, plus `expo-blur`                                                                                                                         |
| Styling with our tokens  | every part              | in-flow parts style; the portaled select popover renders unstyled and mispositioned under Uniwind | needs its own variable names in themes called `light`/`dark`; Metro reports missing `--color-warning-*`, `--color-foreground`; looks good but not ours |
| Setup traps              | none                    | crashes without `SafeAreaProvider`; renders an empty popover without `<PortalHost/>`, silently    | theme collision with our stylesheet                                                                                                                    |
| VoiceOver                | roles and states we set | options detached from the trigger at the root of the hierarchy                                    | best out of the box (`menuitem`, `unchecked`)                                                                                                          |

Decision: own views for controls without a usable platform equivalent, built on qntx/ui's `Pressable`, Reanimated and true-sheet, with the accessibility semantics HeroUI Native shows as the bar (role, state and value on each option). Rejected: RN Primitives (portal styling under Uniwind, silent setup failures, detached accessibility tree) and HeroUI Native as a dependency (about 50 times the weight, a second theme vocabulary, not themable by our tokens).

Native theming shape (same spike): one Uniwind theme per theme × brand × density permutation (`qntx-light-default` …, twelve names, registered with `extraThemes`) and `ScopedTheme` for subtrees; two brands render side by side on one screen. The generator must nest each `@variant` inside `:root` in `@layer theme` (bare variants resolve nothing, silently); an unregistered variant name fails the bundle; Metro needs `--clear` after `extraThemes` changes. Android was not run in this spike (no booted emulator at API level ≥ 31 and the Gradle build too heavy for the shared machine); the same rule is checked on Android in tier 1 with `@expo/ui` Compose.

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

Evidence (spike S3-web: one calendar with single and range selection, inside a Base UI Popover as a date picker, and one 50-row sortable, selectable table, built three ways; figures `0002/s3-web-calendar.png`, `0002/s3-web-table.png`, `0002/s3-web-rtl.png`):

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

Evidence (spike S5; figures `0002/s5-web-states.png`, `0002/s5-native-specimens.png`): 10 web state specimens (Dialog and Select open, Tabs focus-visible, Button rest/hover/pressed/focus-visible/disabled/loading, TextField invalid) gave 0 pixel differences over three runs. axe found two real defects in the S2 components, both convention gaps now in §8: a Close button nested in a trigger (`nested-interactive`) and a Select trigger with no name when it shows only an icon or value (`button-name`). Native: 7 specimens × 2 runs, 0.000 % difference except the loading spinner (0.028 %, masked as on web), about 22 s per specimen with cold starts; the accessibility golden was stable across runs after filtering the clock and carrier.

Rejected: a static-only visual suite (misses every overlay and interaction state); Detox (a second test runtime next to Maestro and native-preview); per-component manual screenshots.

### D7. Visual direction: <!-- Part 4 -->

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

## 7. Design language

<!-- Part 4 -->

## 8. Component conventions (definition of done)

<!-- finalised after S2 -->

## 9. Catalogue in tiers

<!-- order of work -->

## 10. Lifecycle and versioning

<!-- -->

## 11. Documentation site

## 12. Adoption by qntx/social

## 13. What stays from Phase A and what is replaced

## 14. Risks

## 15. References (accessed 2026-12-14)
