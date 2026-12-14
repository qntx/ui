# RFC 0002 appendix D: spikes

Built on a macOS (Apple silicon) development machine on 2026-12-14, outside the repository. Exact versions match Phase A unless stated (Expo SDK 58.1.1, React Native 0.88.1, React 19.3.0, Uniwind 1.13.2, `@expo/ui` 58.1.0, Reanimated 4.7.1, true-sheet 4.1.0, `@base-ui/react` 1.9.0, Tailwind 4.3.5). iOS runs used the iPhone 17 simulator on iOS 27.2. Measurements, decisions and rejected options are in the RFC sections named per spike; this appendix records the question, what was built and the evidence.

## S1 tokens (RFC §5 D1)

- Question: can DTCG 2025.10 with Terrazzo replace the TypeScript token generator for three tiers and three dimensions?
- Built: the same system twice: 8 OKLCH 12-step scales (light and dark), 2 alpha scales, 40 semantic roles, component tokens for button, field and dialog, theme × brand (QNTX, Meowl) × density (compact, default, comfortable); outputs Tailwind v4 CSS with `[data-theme]`, `[data-brand]`, `[data-density]` blocks, a Uniwind stylesheet and a typed module; a contrast gate (WCAG 2.2 and APCA via colorjs.io 0.7.1, MIT) over 152 pairs.
- Measured: byte-identical outputs from both routes; 327 authored lines + 257 generator lines (TypeScript) against 5,475 generated JSON lines + 439 generator and plugin lines (DTCG); no stock Terrazzo emitter usable; a new brand costs 13 typed lines.
- Figure: `s1-swatches.png`.
- Conclusion: keep the TypeScript source and our emitters, restructured into three tiers; DTCG becomes an export. Rejected: DTCG + Terrazzo, Style Dictionary.
- Found: APCA forces white-on-solid to lightness ≤ 0.53; bright hues use dark text on their solids.

## S3-native (RFC §5 D2)

- Question: which native controls are the platform's and which are ours, by the rule in D2; for controls with no platform equivalent, own views, RN Primitives or HeroUI Native; how theme × brand × density cascade on native.
- Built: an Expo development build with Switch, SegmentedControl, Select, date picker, menu and sheet as platform and own variants in both brands, light and dark, disabled and invalid; Select and Accordion three ways; VoiceOver trees from `maestro hierarchy`; six interaction videos (kept with the evidence, not in the repository).
- Measured: which brand properties reach each platform control (table in D2); HeroUI Native about +991 KB JS against about +20 KB for RN Primitives; RN Primitives' portaled popover unstyled under Uniwind; HeroUI Native's theme variables collide with ours.
- Figures: `s3-native-brands.png`, `s3-rule-core.png`, `s3-rule-overlays.png`, `s3-rule-dark.png`, `s3-select-compare.png`, `s3-accordion-compare.png`.
- Conclusion: platform Switch, date picker, menu and sheet; own SegmentedControl, Select and Accordion; one Uniwind theme per permutation with `ScopedTheme`. Rejected: RN Primitives, HeroUI Native. Android not run (see D2).

## S3-web (RFC §5 D4)

- Question: is Base UI enough on web, or does the calendar, date range and data table need a second library?
- Built: a calendar (single and range, inside a Base UI Popover as a date picker) and a 50-row sortable, selectable table: own on Base UI, React Aria Components, react-day-picker + TanStack Table; axe, keyboard checklist, RTL, ar-EG and fr-FR.
- Measured: table in D4.
- Figures: `s3-web-calendar.png`, `s3-web-table.png`, `s3-web-rtl.png`.
- Conclusion: own calendar with `@internationalized/date`, TanStack Table under `DataTable`. Rejected: React Aria Components, react-day-picker.

## S2 authoring pattern (RFC §5 D3)

- Question: does the proposed pattern (compound parts, recipes in a separate file, state attributes, `className` per part) work on both trees, what does it cost, and does the web tree install without React Native?
- Built: Button, TextField, Dialog, Select and Tabs for web and native as a packed library; one consumer form used unchanged on web and native in both brands.
- Measured: Button +13.3 KB gzip (12.4 KB of it tailwind-variants), Select +52 KB; tarball installs with no React Native package once native peers are optional; Uniwind `data-[…]` variants verified on native.
- Figures: `s2-form-web.png`, `s2-form-native.png`.
- Conclusion: the pattern holds; recipes use `cva` per slot. Rejected: tailwind-variants, required peers. Native traps recorded in D3.

## S5 testing (RFC §5 D6)

- Question: how to test open overlays and interaction states on web, screenshot every specimen on native, and check accessibility automatically.
- Built: Playwright specimens forced by props or driven by interaction; axe over every specimen; a deep-link specimen registry in the native app with a screenshot loop; a native accessibility golden from Maestro's hierarchy; a reading of qntx/social's `tools/native-preview`.
- Measured: 0 pixel differences over three web runs; two real axe defects; native 0.000 % over two runs except the spinner (0.028 %), about 22 s per specimen.
- Figures: `s5-web-states.png`, `s5-native-specimens.png`.
- Conclusion: driver hooks in the web suite, axe as a gate, native screenshots through a ported native-preview plus deep links. Rejected: static-only visual suite, Detox.

## S4 documentation site (RFC §5 D5)

- Question: fumadocs on Next.js or Astro Starlight, with live examples, native screenshots and API tables generated from types.
- Built: the Button page in both stacks; a 40-line TypeScript compiler API extractor producing prop, part and variant JSON, used by both.
- Measured: table in D5.
- Figures: `s4-docs-fumadocs.png`, `s4-docs-starlight.png`.
- Conclusion: fumadocs on Next.js with our extractor wired into the build and the drift check. Rejected: Starlight, `fumadocs-typescript`.
