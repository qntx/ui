# RFC 0002: qntx/ui version 2, design language and architecture

- Status: draft
- Author: worker U1
- Date: 2026-12-14
- Baseline: Phase A, `feat/design-system-v1` at `b962d6b` (RFC 0001)
- Appendices: [A benchmark](0002/benchmark.md), [B gap analysis](0002/gap-analysis.md), C design language (§7), figures in `docs/rfc/0002/`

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

### D2. Behaviour on native: <!-- S3 -->

### D3. Authoring pattern: <!-- S2 -->

### D4. Behaviour on web beyond Base UI: <!-- S3 web -->

### D5. Documentation site: <!-- S4 -->

### D6. Testing: <!-- S5 -->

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
