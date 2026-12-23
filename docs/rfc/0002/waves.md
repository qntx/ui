# RFC 0002, appendix F: the order of the rebuild

- Status: accepted
- Author: QuantX
- Date: 2026-12-19
- Baseline: qntx/ui `origin/main` `ba272338a` (after #16, publish infrastructure) and qntx/social `origin/main` `05bd71fad` (after the cutover `6790266b7`; then consuming `@qntx/ui` 0.0.0 as vendored tarballs `vendor/qntx/*.tgz`, ruling D2)

| Wave | Status                                                                              |
| ---- | ----------------------------------------------------------------------------------- |
| W0   | Done (qntx/ui #16, #18, #19, #20; `0.1.0` of both packages on npm since 2026-12-21) |
| W1   | Not started                                                                         |
| W2   | Not started                                                                         |
| W3   | Not started                                                                         |
| W4   | Not started                                                                         |
| W5   | Not started                                                                         |
| W6   | Not started                                                                         |

Emoji: the data package of RFC 0004 section 3 does not depend on W1 and can start first; the components are E1 in W2 and the picker is E2 in W3.

This appendix applies [RFC 0002](../0002-design-system-v2.md) (decisions D1–D7, §8 definition of done, §9 tiers, §12 adoption), [RFC 0003](../0003-motion-interaction.md) (motion, §14 amendments) and [appendix E](token-boundary.md). It keeps the RFC's tiers 0–4. Tier 0 is split into two waves (tokens, then mechanism) because they have different consumers and different risks, and a release wave W0 is added in front, because nothing can be adopted from npm before it exists. Waves W3–W6 are tiers 1–4.

## 1. Rules that hold for every wave

1. A wave starts on a product that works: qntx/ui `main` green under `bun run check`, social `main` green under `bun run g:check` on the previous wave's release.
2. A wave ends with one lockstep release of every published package and one social pull request that adopts it and deletes what it replaces. qntx/ui removes the replaced Phase A API in the same release (AGENTS.md, RFC 0002 §10: no compatibility layer while `0.x`).
3. A wave is accepted only when the verification matrix of §2 is green for its scope. A wave that is green in qntx/ui but not adopted by social is not finished.
4. Inside a wave, one pilot item goes end to end through every gate on every platform first (layered growth); the rest of the wave fans out in parallel workstreams only after the pilot is merged.
5. Every new export enters `@experimental` (RFC 0002 §10) and becomes stable after it meets §8 and social has shipped it for one release.
6. Every dependency added in a wave meets the 7-day rule at the time of its pull request and is pinned exactly.

## 2. Verification matrix

Two sets of platforms are required, and they answer different questions. The library side is web, Next.js, Astro and Expo; the product side is social on web, iOS, Android and Electron. This appendix requires both.

### 2.1 Library side (in qntx/ui, every pull request, `bun run check`)

| Platform                                       | Tree and behaviour base            | What runs                                                                                                                                                 | Proves                                                                            |
| ---------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Web DOM (Vite fixture, `tests/consumer/vite`)  | DOM tree on Base UI                | packed tarball installed with no React Native package; build; render; computed-style probes                                                               | the DOM build stands alone; optional native peers stay optional                   |
| Next.js (`tests/consumer/next`)                | DOM tree on Base UI, server render | server render, a pure export, token variables, component styles                                                                                           | SSR safety, no client-only import at module scope, boot paint per theme and brand |
| Astro (`tests/consumer/astro`)                 | tokens only, no React              | `@qntx/ui-tokens` CSS and values with neither `@qntx/ui` nor React installed                                                                              | the token package is independent (qntx.org case)                                  |
| Expo (`tests/consumer/expo`)                   | native tree on platform controls   | Metro bundles for iOS and Android resolve `dist/native`, never `dist/web`                                                                                 | the native tree resolves through the `react-native` condition                     |
| Web visual and accessibility (`tests/visual`)  | DOM                                | pinned Playwright image, `maxDiffPixels: 0`, states by props or driver (D6), open overlays, axe zero serious or critical                                  | the look and the accessibility of every specimen                                  |
| Native visual (`apps/gallery-native`, from W2) | native                             | iOS simulator and Android emulator, deep-link specimens, cold start per specimen; per changed component on pull requests, full run nightly (RFC 0002 §14) | the look on both native platforms, platform controls themed (§8 item 7)           |
| Native accessibility golden (from W2)          | native                             | Maestro hierarchy golden per specimen, unit assertions of `accessibilityRole` and `accessibilityState`                                                    | native names, roles and states                                                    |
| Native runtime (`tests/native-runtime`)        | native                             | iOS launch with redbox and log scan (outside the gate today)                                                                                              | no runtime crash on device-class runtime                                          |

### 2.2 Product side (in social, the adoption pull request of the wave)

| Platform | What runs                                                                                      | Accepted when                                                                                                                                              |
| -------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web      | `g:check` (unit, visual, e2e)                                                                  | every visual baseline pixel-identical, or each difference listed and fixed in brand data or approved by the owner as the intended change of the wave       |
| iOS      | native smoke on the simulator per the social native preview tool; the screens the wave touches | screenshots attached to the pull request, no redbox                                                                                                        |
| Android  | the same on the emulator                                                                       | the same; `assembleDebug` is environment-blocked on one build machine, so Android evidence comes from a machine where it builds, named in the pull request |
| Electron | desktop build and launch, window background from `colors` (appendix E.2)                       | first paint has the brand canvas, no flash; RFC 0002 §14 puts Electron in every tier's acceptance from tier 1                                              |

## 3. Waves

### W0 Release: first publish and the adoption channel

- Scope: first npm release of `@qntx/ui-tokens` and `@qntx/ui` at `0.1.0` (ruling D3: copy the qntx/wallet trusted-publishing workflow, release owner Meowl, explicit owner approval; infrastructure merged in ui#16). Preconditions: licence metadata alignment is merged, because licence metadata baked into the registry is permanent; the owner configures trusted publishers with interactive 2FA; the owner decides on the protected `npm` environment and `v*` tag ruleset. Add the prerelease channel: `next` dist-tag `0.x.y-next.<n>`, so social adopts a wave from the registry before the stable tag.
- Out of scope: any API or visual change.
- Acceptance: `npm view @qntx/ui@0.1.0` and `@qntx/ui-tokens@0.1.0` exist with provenance; both tarballs from the registry contain no `workspace:` specifier (the check of ui#16 run against the downloaded tarballs); the four consumer fixtures pass against the registry tarballs; the bootstrap `0.0.0` entries carry a deprecation notice on the registry.
- Social adoption: one pull request replaces every `file:…/vendor/qntx/*.tgz` specifier (root, `apps/web`, `apps/mobile`, `apps/desktop`, `packages/features`, `packages/ui`) with `0.1.0`, deletes `vendor/qntx/`, and passes `g:check`; web, iOS, Android, Electron per §2.2 with no visual difference (same code as the vendored tarball).
- Handbook: `docs/engineering/design-system.mdx` is stale on `main` (says "The repository has no publish workflow" and that RFC 0002 is in pull request #2; ui#16 and ui#6 are merged). The W0 handbook pull request corrects the release-state section.

### W1 Tokens v2

- Scope (RFC 0002 D1 with the D1 conditions, appendix C, RFC 0003 M1, appendix E):
  - three tiers: 12-step OKLCH scales and alpha scales; the typed `ColorRole` union (about 40 roles); component and pattern tokens emitted into Tailwind namespaces (`h-control-md`, `rounded-control`, `shadow-overlay`);
  - three dimensions: theme (light, dark), brand (QNTX = direction B, Meowl = direction C), density; `data-brand` and `data-density` next to `data-theme`;
  - the brand entry point of the extension API (a brand is a neutral hue, an accent hue, radius and material settings);
  - motion tokens per RFC 0003 M1 (springs emitted as CSS `linear()`, Reanimated springs and Bézier fallbacks) and the RFC 0003 §14 amendments to appendix C that touch tokens (items 2, 5, 6, 7);
  - contrast gate over every state-identifying pair (the 297-check set of the directions round 8, WCAG 2.2 and APCA), the export check that every emitted hex equals the rendered CSS;
  - the appendix E boundary: value exports exactly as E.4, the export-list test, ten exports made internal (E.3);
  - DTCG 2025.10 as an additional output;
  - Uniwind upgrade 1.13.2 → 1.14.1 (published 2026-12-07, meets the 7-day rule).
- Decision: the spike of scoped variables for density and brand was rejected, because an incomplete scope inherits wrong values without any signal. The generated theme per permutation stands, with the size budget of RFC 0002 §14.
- Phase A components keep their API in this wave and are re-pointed from the old roles to the new ones in the same pull request (no alias layer, D8: `--qntx-*` throughout). This makes W1 a token-only wave that social can adopt without touching screens.
- Out of scope: component APIs, icons, docs site.
- Acceptance: `tsc` rejects a role typo; the class check rejects primitive-scale utilities and arbitrary values; contrast gate green for every theme × brand × density; Expo fixture bundles every registered permutation; Astro fixture renders both brands tokens-only; Next.js fixture server-renders with the boot rule per theme × brand (no flash); web visual suite of qntx/ui re-baselined in one commit with the reason, for the QNTX brand, and pixel-identical for the Meowl brand against the pre-wave baselines (proof that brand C reproduces today's look).
- Social adoption: social moves its token extension onto the Meowl brand entry point; extension keys that duplicate a v2 role are deleted, Meowl-only keys stay as extension; `boot-tokens.ts`, `vite.config.ts` and the Electron main process read `colors.meowl[theme]` (new shape, appendix E.4); social adds the `contrastViolations` test over its extension (appendix E.5 finding 1); social's web visual suite stays pixel-identical (RFC 0002 §12 step 2: differences are fixed in the brand data, never in screens); iOS, Android, Electron per §2.2.

### W2 Foundation and mechanism (rest of tier 0)

- Scope:
  - per-component entry points (`@qntx/ui/<name>`, RFC 0002 §8 item 1) and the root barrel; `check-pack` and the fixtures import through both;
  - recipe toolkit: one `cva` call per slot in `<name>.styles.ts`, the parent-variant context that lets a part read the root's `size` and `variant` (React context set by `Root`, read by part recipes, one helper), the class check that resolves every recipe utility against the generated utility list;
  - foundation primitives (View, Text, Pressable, ScrollView, List, SafeArea, Image, Icon, materials, motion sampler, provider with theme, brand, density, direction, locale and default strings) with `data-slot` and state-attribute passthrough on both trees;
  - the conformance suite: a component registry and one test per checkable §8 item, run for every registered component; a component outside the registry fails the gate;
  - lifecycle tags read from TSDoc and gated (§10);
  - test infrastructure of D6: the state driver and open overlays in `tests/visual`, axe as a gate, `apps/gallery-native` with the deep-link specimen registry, social's `tools/native-preview` ported, the Maestro accessibility golden;
  - `@qntx/ui-icons` (per-icon glyph modules, SVG files, SF Symbol and Material Symbol maps), with the generic clipboard icon moved up from social (ruling D6);
  - `@qntx/ui-emoji` and the render primitives `@qntx/ui/emoji` ([RFC 0004](../0004-emoji.md) §3, §4, step E1);
  - `apps/docs` skeleton on fumadocs and Next.js (D5): the extractor from `*.types.ts` and recipes with its drift check, generated foundations pages (scales, contrast tables, typography, spacing, radius, elevation, materials, motion, icons, density), the theme × brand × density switcher, `llms.txt` and markdown per page; built and link-checked in `bun run check`;
  - release notes grouped by component (§8 item 21).
- Pilot: the provider and `Text` go through every new gate (conformance, axe, native screenshots on both platforms, docs page) before the other primitives.
- Acceptance: the conformance suite runs on the primitives; native baselines exist for every foundation specimen on iOS and Android in both brands and themes; the docs site builds in the gate; the Vite fixture shows that `import { Button } from "@qntx/ui"` bundles no icon or emoji module that it does not use (the emoji boundary gate, [RFC 0004](../0004-emoji.md) §8).
- Social adoption: social imports per-component entry points where its boundary check allows only them (one codemod pull request); `@meowl/emoji` and the moved render files are deleted for `@qntx/ui-emoji` and `@qntx/ui/emoji` (E1, with its acceptance list); the clipboard icon is imported from `@qntx/ui-icons`.

### W3 Tier 1: actions and forms

- Scope: RFC 0002 §9 tier 1 (Button, ButtonGroup, IconButton, Toggle, ToggleGroup, Field, Fieldset, Form, TextField, TextArea, SearchField, InputGroup, NumberField, Checkbox, CheckboxGroup, RadioGroup, Switch, SegmentedControl, Select, Slider, Badge, Kbd, Avatar, AvatarGroup, Spinner, Skeleton, Progress, Meter, ProgressRing, Separator, Link), each meeting §8 on web, iOS and Android; RFC 0003 choreography for the ones that move; the emoji picker (E2) as soon as SearchField and SegmentedControl are in v2 form.
- Pilot: Button, then Select (the hardest native composition of the tier: sheet, labels read from children, D3 traps).
- Acceptance: §8 for every component, enforced by the conformance suite; docs page per component with generated tables and native screenshots.
- Social adoption: one pull request replaces every Phase A use of the tier's components and deletes the old imports; qntx/ui deletes the Phase A components in the same release. Electron joins the acceptance from this wave.

### W4 Tier 2: overlays and navigation

- Scope: tier 2 (Dialog, AlertDialog, Sheet, Drawer, ActionSheet, Popover, Tooltip, PreviewCard, Menu, ContextMenu, Menubar, Toast, Tabs, Accordion, Collapsible, Combobox, Autocomplete, CommandMenu, NavigationMenu, Breadcrumbs, Pagination, Toolbar, ScrollArea). The docs site chrome is rebuilt from qntx/ui itself (RFC 0002 §11), so the docs become the first consumer of every release. The testing API (`getToasts`, ruling D7) moves to the v2 Toast.
- Pilot: Dialog (true-sheet by instance ref on native, focus trap and scroll lock on web).
- Social adoption: as W3. After this wave tiers 0–2 can become stable; `1.0.0` is cut when they are stable and social has shipped them for one release (RFC 0002 §10).

### W5 Tier 3: data and dates

- Scope: tier 3 (Table, DataTable on TanStack Table, List, ListItem, Listbox, Calendar, RangeCalendar, DateField, DatePicker, DateRangePicker, TimeField, OTPField, LineChart, Sparkline). Listbox on Base UI's Listbox if it is stable at the time or has passed the 7-day rule and our accessibility tests (exported `@experimental`); own markup only if it fails them. The D4 calendar test plan is a gate.
- Pilot: DataTable (largest web surface), then Calendar.
- Social adoption: as W3.

### W6 Tier 4: crypto kit, patterns and media

- Scope: `@qntx/ui-crypto` (Amount, AmountInput, Address, AssetMark, NetworkMark, QrCode, NumericKeypad with injected labels per ruling D1, TransactionRow), `@qntx/ui-patterns` (app shell, collapsing top bar, tab pager, settings list, sheet header, empty and error states), media on the new conventions; the re-examination of the reaction views ([RFC 0004](../0004-emoji.md) §9).
- Social adoption: crypto views and app shell move to the two packages; Meowl-only compositions stay in social's thin product package (ruling D5); qntx/wallet becomes the second consumer of `@qntx/ui-crypto` (its adoption plan is outside this appendix).
- After W6: the copy-in registry for page-level blocks (RFC 0002 §6) is a separate proposal, not a wave.

## 4. Wave ordering

| Wave | Content                                                                                                      | Depends on                                                  | Release                                 | Social adoption pull request                                  |
| ---- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------- |
| W0   | first publish, prerelease channel                                                                            | licence metadata alignment; owner 2FA, environment decision | `0.1.0`                                 | vendored tarballs → registry, delete `vendor/qntx`            |
| W1   | tokens v2, brands B and C, density, motion tokens, boundary E                                                | W0                                                          | `0.2.0`                                 | Meowl brand, `colors.meowl`, contrast test, screens unchanged |
| W2   | entry points, recipe toolkit, primitives, conformance, D6 infra, icons, emoji data and render, docs skeleton | W1 (recipes need component utilities)                       | `0.3.0`                                 | entry-point codemod, emoji E1, clipboard icon                 |
| W3   | tier 1                                                                                                       | W2 (conformance, native runner, docs extractor)             | `0.4.0`                                 | tier 1 swap, emoji picker E2                                  |
| W4   | tier 2, docs chrome on qntx/ui                                                                               | W3 (overlays contain tier 1 parts)                          | `0.5.0`, then `1.0.0` after one release | tier 2 swap                                                   |
| W5   | tier 3                                                                                                       | W4 (popovers for date pickers, menus in tables)             | `1.x` minor                             | tier 3 swap                                                   |
| W6   | crypto, patterns, media                                                                                      | W3–W5                                                       | `1.x` minor                             | crypto views, app shell                                       |

Why this order:

1. W0 before everything: every later adoption path is an npm version; vendored tarballs were approved for the cutover only (D2).
2. Tokens before mechanism: the recipe toolkit and the class check resolve against the component-tier utilities W1 emits (S2 fell back to arbitrary values without them). Tokens are also the cheapest wave for social to adopt (no screen changes), so the first v2 release reaches production early.
3. Mechanism before components: the conformance suite, the native runner and the docs extractor make every later component cheaper and keep the definition of done mechanical; without them each tier-1 component would be reviewed by hand on four platforms.
4. Tiers in RFC order: each tier composes parts of the earlier ones.
5. Gap closure: W1 closes tokens and theming (1 → 3), W2 closes the mechanism half of compositionality, packaging (entry points, icons, emoji), the docs skeleton and release notes; W3–W6 close compositionality per component; W4 completes the docs site.

Parallelism: the ui-icons glyph work and the docs skeleton have no dependency on each other and may run as parallel workstreams once W0 is out; component workstreams in W3–W5 fan out after each wave's pilot.

## 5. Gates added per wave

| Wave  | New check in `bun run check` (qntx/ui)                                                                                                                             | New check in `g:check` (social)                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| W0    | registry tarball check (no `workspace:`), fixtures against registry tarballs (release job)                                                                         | none (vendored path deleted)                                   |
| W1    | role union compile test, export-list test (E.6), contrast and non-text contrast over every permutation, hex export check, permutation bundle test                  | `contrastViolations` over the extension                        |
| W2    | conformance suite, lifecycle tags, axe, state driver, docs build and link check, extractor drift, emoji boundary and dependency checks, icons package independence | deep-import ban for `@qntx/ui-emoji/src`, `@qntx/ui-icons/src` |
| W3–W6 | per-component conformance entries, D4 calendar plan (W5)                                                                                                           | none new; existing visual and e2e suites carry acceptance      |

Nightly (outside the per-pull-request gate, RFC 0002 §14): the full native screenshot run on iOS and Android, and the appendix E measurement script over social (E.6).

## 6. Decisions

- **Prerelease channel.** A `next` prerelease dist-tag is allowed.
- **Platform set for acceptance.** Both platform sets, as section 2 defines.
- **Package names.** The package family uses the `ui-` prefix: `@qntx/ui-tokens`, `@qntx/ui-icons`, `@qntx/ui-emoji`, `@qntx/ui-crypto`, `@qntx/ui-patterns`.
- **First version.** `0.1.0` is the Phase A baseline, and tokens v2 is `0.2.0`.
- **Registry hygiene.** The bootstrap versions `0.0.0` and `0.0.0-stage` get a deprecation notice.
- **Visual directions.** The three directions are only reproduced for the docs and regression; D7 is not reopened.
- **Emoji asset origin for non-Meowl products.** Each product hosts its own copy of the art; a shared QuantX origin is considered when a second product ships animated emoji.
- **Unicode files in social's `packages/core/src/emoji`.** `catalog.ts`, the Unicode halves of `search.ts` and `only.ts`, and `normalize.ts` move to the data package. They hold no protocol.
- **Reaction views.** `ReactionBar` and `ReactionChip` stay in qntx/social; wave W6 looks at them again.
