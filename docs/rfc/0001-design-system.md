# RFC 0001: The qntx design system (`@qntx/ui-tokens`, `@qntx/ui`)

- Status: proposed (awaiting Meowl approval)
- Author: worker W1 (task `task_5ac9e221f7f0`)
- Date: 2026-12-13
- Seed: qntx/social `main` at `be3d35e36033ccd988f6476a1e35be021033e591`, `packages/ui` (807 files: 683 under `src/`, 124 elsewhere)
- Scope: Phase A only. qntx/social is not changed; Phase B moves Meowl onto the published packages (§17).

## 1. Summary

qntx/ui is a Bun workspace with two published packages and the tooling that proves them:

- `@qntx/ui-tokens`: one typed token source (TypeScript), a generator, and generated outputs: an ESM module, plain CSS variables, a Tailwind v4 `@theme` stylesheet and a Uniwind stylesheet. Zero runtime dependencies. Products add their own roles through a typed extension (`extendTokens`) and the same generator.
- `@qntx/ui`: the universal React component library ported from `@meowl/ui`, one source tree with platform-split files, shipped as two compiled trees (`dist/web`, `dist/native`) routed by `exports` conditions. Compiled with the React Compiler at build time. No Lingui, no `@meowl/*`: user-facing text is props, accessibility defaults come from one typed strings provider.

The build is `vp pack` (tsdown on Rolldown, the org convention). A throwaway spike (§7.3) proved the three-pass build on vite-plus 1.8.0: an unbundled web tree with `.web` files resolved at build time, a per-file native tree that keeps `.ios`/`.android`/`.native` files for Metro, and bundled native declarations, all with React Compiler output.

Every gate runs locally behind `bun run check` (§15). Four packed-tarball consumer fixtures (Vite, Next.js, Astro, Expo SDK 58) prove the packages from the outside (§12).

Three items need a decision from Meowl before implementation (§20): D1 the spinner glyph (it is the Meowl brand mouth), D2 how product token classes reach the class merger (decision 4 forbids global configuration beyond the strings provider), D3 peer ranges for `react` and `tailwindcss`. Two items need the owner: relicensing the seed code from AGPL-3.0-only to `MIT OR Apache-2.0`, and repository visibility for npm OIDC provenance.

## 2. Context and verified facts

Read from a scratch clone at the seed SHA on 2026-12-13.

- `@meowl/ui` exports source (`./src/index.ts`) plus `./gallery`, `./tokens`, `./web.css`, `./native.css`, `./motion.css`, `./view.css` and seven `./testing/*` Jest mocks. 342-line root barrel.
- Platform files: `*.web.tsx` (DOM, `@base-ui/react` 1.9.0, Tailwind 4.3.5), `*.native.tsx` (React Native 0.88.1, Uniwind 1.13.2, Reanimated 4.7.1, Gesture Handler 3.5.0, `@expo/ui` 58.1.0, expo-glass-effect, true-sheet 4.1.0), three modules with `.ios.tsx` + `.android.tsx` pairs (`context-menu`, `date-time-field`, `menu-button`) and one iOS-only module (`menu-swift-items.ios.tsx`, imported only from iOS files). `tsconfig.native.json` uses `moduleSuffixes: [".ios", ".android", ".native", ""]`, so today only the iOS files of those pairs are type-checked.
- Import graph from `src/index.ts` (resolved per platform with a scratch script): the web tree reaches 193 files and no React Native package; the native tree reaches 202 files. Meowl couplings: `@meowl/emoji` (3 production files), `@meowl/i18n` (4 production files: `counter`, `relative-time`, `avatar-stack`, `date-time-field.android`), Lingui in 18 production files.
- Social apps import `@meowl/ui/web.css` (Tailwind `@theme`, `--meowl-*` variables) or `native.css` (Uniwind `@variant light/dark`), and point `@source` at `packages/ui/src` with a `@source not` for the other platform.
- React Compiler: web via `reactCompilerPreset()` from `@vitejs/plugin-react` 6.3.0 through `@rolldown/plugin-babel` 0.3.1; native via `babel-preset-expo` with `supportsReactCompiler`. `babel-preset-expo` skips files under `node_modules` (`isNodeModule`), so a published package that is not precompiled loses memoization in every Metro app. This is why decision 5 is required, not optional.
- Visual baselines: 2020 PNGs in `apps/web/e2e/visual/__screenshots__/gallery.spec.ts`, pixel-exact (`maxDiffPixels: 0`), shot by `apps/web/scripts/visual.ts` with Chromium in `mcr.microsoft.com/playwright:v1.65.1-noble` run as `linux/amd64`.
- Coverage: `packages/ui` Vitest thresholds lines 80, branches 70. The native Jest run has no threshold.
- Authors of every commit touching `packages/ui`: the owner's identities (`Jinhao Xu`, `x.qntx.eth`, `Jasper Xu`) and Devin bots acting for the owner. No third-party contributor (§9.3).
- ADR-003 and ADR-004 (qntx/handbook `architecture/decisions.mdx`) reject `ui-contract` + `ui-web` + `ui-native` and full react-native-web. This RFC keeps the universal single package.
- Consumers: q and poker live outside the qntx organization, in `qntx-labs` (read-only here): `qntx-labs/q` (Vite React, Tailwind 4.3.3, React 19.3.1) and `qntx-labs/poker` (Vite React, Tailwind 4.3.3, wagmi, viem, React 19.3.1). qntx/bot desktop uses React 19.3.1 without Tailwind. docs.qntx.org is Next.js 16.4.3 with fumadocs and Tailwind 4.3.3. qntx.org is Astro 7.3.8 with Tailwind 4.3.3.

## 3. Goals and non-goals

Goals: one token source and one component library for every qntx front end; visual and behavioural parity with the seed for moved modules; consumers install and import with no bundler configuration; every public API change visible in review; all gates local.

Non-goals in Phase A: changing qntx/social or other consumers; redesigning components; a native gallery app; publishing (dry run only).

## 4. Brief decisions this RFC implements

Decisions 1 to 12 of the brief are adopted as written, with these refinements, each argued below: the native tree ships `.js`/`.d.ts` (not `.mjs`) so Metro's platform resolution of extensionless relative imports works (§7.2); `@base-ui/react` and the other web-only libraries are regular dependencies (§7.6); commit hooks use vite-plus's built-in hooks as qntx/wallet does, not lefthook (D4, §20); three seed component APIs change for licensing or scope reasons and are listed in §7.9.

## 5. Repository layout

```text
qntx/ui
├── package.json                 private workspace root, scripts, packageManager bun@1.4.4
├── bun.lock  bunfig.toml
├── vite.config.ts               vp lint/fmt/staged config (@qntx/oxlint, @qntx/oxfmt)
├── tsconfig.base.json           extends @qntx/tsconfig strictest
├── tsconfig.json                tools/, scripts, root configs
├── bump.config.ts               lockstep release of both packages
├── .vite-hooks/commit-msg       Conventional Commits check
├── AGENTS.md  README.md  CONTRIBUTING.md  CHANGELOG.md  SECURITY.md
├── LICENSE-MIT  LICENSE-APACHE  THIRD_PARTY_NOTICES.md
├── docs/rfc/0001-design-system.md
├── packages/
│   ├── ui-tokens/
│   │   ├── package.json  vite.config.ts  tsconfig.json  api/index.api.md  api/build.api.md
│   │   ├── src/core.ts            the org core tokens (source of truth)
│   │   ├── src/schema.ts          token types, ThemeColorValue, TokenExtension
│   │   ├── src/extend.ts          extendTokens()
│   │   ├── src/derive.ts          deriveContrast(), resolveThemeColors()
│   │   ├── src/contrast.ts        contrastViolations() and the core pair list
│   │   ├── src/emit/*.ts          variables, tailwind, uniwind, module emitters
│   │   ├── src/class-allowlist.ts cross-platform class policy
│   │   ├── src/index.ts           runtime entry: re-exports generated values
│   │   ├── src/build.ts           build-time entry: generator API
│   │   ├── generated/             committed outputs (values.ts, variables.css, tailwind.css, uniwind.css)
│   │   ├── scripts/gen.ts         writes generated/
│   │   └── tests/                 contrast, generated-css, native-css, text-namespace, extend
│   └── ui/
│       ├── package.json  vite.config.ts  jest.config.cjs  babel.config.cjs
│       ├── tsconfig.json tsconfig.web.json tsconfig.ios.json tsconfig.android.json tsconfig.node.json
│       ├── api/index.web.api.md  api/index.native.api.md  api/gallery.api.md
│       ├── src/                   ported modules (§16), strings/, format/, generated/icons.gen.ts, generated/asset-logos.gen.ts
│       ├── css/web.css  css/native.css   CSS entry sources copied to dist
│       ├── testing/               Jest mocks published as @qntx/ui/testing/*
│       ├── icons/*.svg + LICENSES.md
│       ├── logos/btc.svg eth.svg + LICENSES.md
│       └── scripts/gen-icons.ts
├── apps/gallery/                Vite app rendering every specimen, light and dark (port 4950)
├── tests/visual/                Playwright suite, Docker runner, baselines
├── tests/consumer/              vite/ next/ astro/ expo/ fixtures and run.ts
└── tools/                       checks and generators (§10), gate.ts, seed-diff.ts
```

`.d.mts`/`.mjs` names below follow qntx/wallet.

## 6. `@qntx/ui-tokens`

### 6.1 Source format: keep typed TypeScript, generalise the generator

Decision: keep `tokens.ts` + `derive.ts` + `gen-tokens.ts` as the model, generalised into the package layout above. Rejected: W3C DTCG 2025.10 JSON with Style Dictionary or Terrazzo.

Reasons, by maintenance cost and output fidelity:

- The outputs are not generic. `native.css` needs Uniwind `@variant light/dark/android` blocks inside `@layer theme` with `unset` placeholders; `web.css` needs `@theme` resets, `@theme inline` indirection to `--qntx-*` variables, generated `@utility` rules (side-specific radii with the fitted `superellipse` upgrade, `card-edge`, native `hairlineWidth()` utilities, `z-*`), the wide overlay media block, `[data-accent]` and `[data-text-size]` blocks. Style Dictionary or Terrazzo would need custom formats for every one of these, so the generator code does not shrink; a JSON layer and a toolchain are added on top.
- Per-platform splits (`line`, `gutter`, font families) and the contrast derivation are typed TypeScript today, checked at compile time (`colorKeysAreExhaustive`). DTCG has no per-platform value type; it would become a custom `$extensions` convention.
- Products extend tokens from TypeScript (§6.3), with key collisions and missing light/dark values caught by the compiler.
- No design tool consumes the tokens today. If one needs DTCG later, a DTCG emitter is one more emitter over the same typed source.

OKLCH: `deriveContrast` keeps hue and chroma in OKLCH and steps lightness by 0.005 (culori 4.0.2). Output stays sRGB hex as in the seed, so rendering is byte-identical.

### 6.2 Core tokens

Core contains what any product needs. Rule: a token is core if a `@qntx/ui` module uses it or it belongs to a generic scale; the class check (§10) fails if a `@qntx/ui` module uses a class that resolves to no core token. Measured on the seed (production files of modules classified `ui`):

| Group | Core | Moves to the Meowl extension |
| --- | --- | --- |
| Colours | surface, surfaceRaised, hover, pressed, shade, line, lineStrong, ink, inkSecondary, muted, iconMuted, primary, primaryHover, onPrimary, danger (+ derived dangerFill, dangerTint), gain (+ gainTint), loss, warning (+ warningTint), onDanger, toast, onToast, scrim, onScrim, scrimPill, scrimBadge, scrimVeil, focus, glass, glassHighlight, overlay, accent, base, panel, card, palette white/black/red | paper, like, likeTint, repost, repostTint, zap, zapRing, zapTint, chatDim, chatFill, walletCardStart, walletCardEnd, walletCardMark, pill, onPill, pillEdge, pillStrong, onPillStrong, pillStrongEdge |
| Wide overlay | base, line | paper, chatFill |
| Typography | 2xs, xs, body, md, lg, xl, 2xl, 3xl, 4xl, hero, display, giant | menu-display, menu-page, chat, chat-emoji-1 … 10, article-title, article-body, article-h1 … h3, native post, post-lg |
| Radii | sm, md, lg, xl, block, nested, card, sheet, full | tile-ring, chat, menu |
| Sizes | header, tab, bottomBar, nativeHeader, nativeTabbar, fab, modal, hoverCard, gutter, rail, navLogo, main | navExpanded, navCollapsed, mainWide, railNarrow, railGap, drawer, auth |
| z-order | content, header, tabbar, fab, popover, modal, toast | menuLayer |
| Other | fontWeights, fontFamily, nativeFontFamily, spacingUnit, tracking, aspect, cornerRadiusFactor, cornerShapeK, shadows (float, popover), breakpoints, iconButton, fontScale, textScales, motion | none |

The exact core lists are fixed during implementation by the class check against the ported modules; any token that moves between columns is recorded in this table.

Accent selection (SET-ACCENT) is core: `accents` (green default, blue, graphite) with the contrast guarantee "4.5:1 on card, 3:1 on base and surface" as a test, `[data-accent]` CSS blocks and the `ThemeSync` primitive. Text size (SET-FONT-SIZE, `textScales`, `[data-text-size]`) is core.

Variable prefix: `--meowl-*` becomes `--qntx-*` (for example `--qntx-surface`, `--qntx-text-scale`). Tailwind utility names do not change (`bg-surface`, `text-ink`, `rounded-card`).

### 6.3 Product extension

```ts
// @qntx/ui-tokens/build
export function extendTokens<const E extends TokenExtension>(base: CoreTokens, extension: E): Tokens<E>;

type TokenExtension = {
  readonly colors?: Readonly<Record<string, ThemeColorValueByTheme>>; // { light, dark } with optional per-platform split
  readonly wide?: Readonly<Record<ThemeName, Readonly<Record<string, string>>>>;
  readonly typography?: Readonly<Record<string, { size: number; lineHeight: number }>>;
  readonly nativeTypography?: Readonly<Record<string, { size: number; lineHeight: number }>>;
  readonly radii?: Readonly<Record<string, number>>;
  readonly sizes?: Readonly<Record<string, number | { web: number; native: number }>>;
  readonly zIndex?: Readonly<Record<string, number>>;
  readonly shadows?: Readonly<Record<string, Readonly<Record<ThemeName, string>>>>;
  readonly accents?: Readonly<Record<string, Readonly<Record<ThemeName, string>>>>;
  readonly contrast?: ReadonlyArray<ContrastPair>; // extra pairs the product guarantees
};
```

Rules: an extension adds keys and never overrides a core key (type error through `Exclude` on core keys, plus a runtime throw); a typography name that equals a colour name is rejected (the existing `textColorCollisions` rule, now across core and extension). The emitters accept `{ scope: "extension" }` and then emit only the extension's delta (`@theme inline` entries, theme blocks, Uniwind variants), so a product imports `@qntx/ui/web.css` followed by its own generated `<product>.css` and nothing is duplicated. `contrastViolations(tokens)` runs the core pairs plus the extension pairs; a product test asserts it is empty. Phase A proves the mechanism with a test extension in `packages/ui-tokens/tests/extend.test.ts`; Meowl's real extension is written in Phase B.

### 6.4 Outputs and package shape

| File | Content |
| --- | --- |
| `dist/index.mjs` + `.d.mts` | Typed values: `themeNames`, `colors` (light/dark, web-resolved), `typography`, `nativeTypography`, `radii`, `shadows`, `zIndex`, `breakpoints`, `sizes`, `iconButton`, `fontScale`, `motion`, `accents`, `textScales`, `cornerRadiusFactor`, `cornerShapeK`, and their types |
| `dist/build.mjs` + `.d.mts` | Generator API: `core`, `extendTokens`, `emitVariablesCss`, `emitTailwindCss`, `emitUniwindCss`, `emitModule`, `deriveContrast`, `contrastViolations`, `classAllowlist`. Build-time only (Node/Bun). culori's used functions are bundled in (`deps.alwaysBundle`), so the package keeps zero runtime dependencies; culori's MIT notice goes to `THIRD_PARTY_NOTICES.md` |
| `dist/variables.css` | `--qntx-*` custom properties for light (`:root, [data-theme="light"]`), dark, wide overlay, accents, text scale. Usable without Tailwind |
| `dist/tailwind.css` | `@import "./variables.css"` plus `@theme`, `@theme inline` and the generated `@utility` rules. Works with `@tailwindcss/vite` (Vite, Astro) and `@tailwindcss/postcss` (Next.js) |
| `dist/uniwind.css` | The Uniwind stylesheet (`@theme`, `@layer theme` variants, native utilities) |

```json
"exports": {
  ".": { "types": "./dist/index.d.mts", "default": "./dist/index.mjs" },
  "./build": { "types": "./dist/build.d.mts", "default": "./dist/build.mjs" },
  "./variables.css": "./dist/variables.css",
  "./tailwind.css": "./dist/tailwind.css",
  "./uniwind.css": "./dist/uniwind.css",
  "./package.json": "./package.json"
}
```

`generated/` is committed (as in social) so token changes show as CSS diffs in review, and a drift check regenerates and compares it (§10).

## 7. `@qntx/ui`

### 7.1 Package layout and exports map

Root barrel plus three subpaths. Rejected: per-feature subpaths (`@qntx/ui/media`, …). Metro resolves every import reachable from the barrel regardless of use, so subpaths would only matter if a native app wanted to skip a native peer, and no consumer needs that; they would multiply API reports and the exports map for no current requirement.

```json
"exports": {
  ".": {
    "browser": { "types": "./dist/web/index.d.mts", "default": "./dist/web/index.mjs" },
    "react-native": { "types": "./dist/native/index.d.ts", "default": "./dist/native/index.js" },
    "default": { "types": "./dist/web/index.d.mts", "default": "./dist/web/index.mjs" }
  },
  "./gallery": { "types": "./dist/gallery.d.mts", "default": "./dist/gallery.mjs" },
  "./testing/*": { "types": "./dist/testing/*.d.ts", "default": "./dist/testing/*.js" },
  "./web.css": "./dist/web.css",
  "./native.css": "./dist/native.css",
  "./package.json": "./package.json"
}
```

- Vite, Next.js (client and server builds) and webpack assert neither `react-native` nor necessarily `browser`, and land on `default` (the web tree).
- Metro with React Native defaults asserts `react-native` (Metro docs: "When using React Native, `unstable_conditionNames` defaults to `['react-native']`"); for an Expo web bundle it also asserts `browser`, which is listed first so Metro-web gets the DOM tree.
- TypeScript picks `types` inside the matched branch. Web projects get the web declarations; Expo's base tsconfig sets `customConditions: ["react-native"]`, which the Expo fixture verifies by type-checking against the native declarations.
- `./gallery` is the specimen contract (`defineSpecimens`, `SPECIMEN_GROUPS`, `statesForPlatform`, types) so product galleries use the same specimen format. `./testing/*` publishes the seven Jest mocks (`expo-ui-swift`, `expo-ui-swift-modifiers`, `expo-ui-jetpack`, `masked-view`, `react-native-screens`, `uniwind`, `expo-media`) that any Jest consumer of the native tree needs; the `uniwind` mock resolves colour classes against the core light tokens.

### 7.2 Platform resolution at build time

| Tree | Resolution | Output |
| --- | --- | --- |
| web | Rolldown `resolve.extensions: [".web.tsx", ".web.ts", ".tsx", ".ts"]`, `unbundle: true`. Relative imports are resolved and rewritten to explicit files (`./box.web.mjs`), so consumers need no `resolve.extensions`. `.native`, `.ios`, `.android` files are never reached | `dist/web/**/*.mjs` + per-file `.d.mts` (tsgo, `moduleSuffixes: [".web", ""]`) |
| native JS | Every non-web source file is an entry, `unbundle: true`, relative imports kept external and extensionless. Metro resolves `./context-menu` to `context-menu.ios.js` or `context-menu.android.js`, and `./view` to `view.native.js`, exactly as it resolves the seed's source today | `dist/native/**/*.js` (`.ios.js`, `.android.js`, `.native.js`, shared `.js`) |
| native types | One bundled declaration file from `src/index.ts`, tsgo with `moduleSuffixes: [".ios", ".native", ""]`. Extensionless relative specifiers in per-file declarations would not resolve for a consumer without `moduleSuffixes`, so the declarations are bundled | `dist/native/index.d.ts` |

The native tree uses `.js`, not `.mjs`: Metro tries `sourceExts` for extensionless specifiers, and `js` is in every Metro default, so platform files resolve without any consumer configuration. The package is `"type": "module"`, so `.js` is ESM.

`.ios`/`.android` pairs: both files ship. Type safety improves on the seed: `typecheck:ios` (`[".ios", ".native", ""]`) and `typecheck:android` (`[".android", ".native", ""]`) both run, where the seed only checked iOS.

### 7.3 Build tool: `vp pack`, three configs (spike evidence)

Decision: `vp pack` (vite-plus 1.8.0, tsdown 0.23.4, Rolldown 1.2.19), with `pack` as an array of configs (supported by `PackUserConfig | PackUserConfig[]`). Rejected: react-native-builder-bob (Babel per-file builds, no build-time web resolution, a second build tool next to the org's), plain `tsc` emit (no React Compiler, no `.web` resolution), a bespoke Rolldown script (re-implements what tsdown configures).

Spike, 2026-12-13, in a scratch directory with `box.{web,native}.tsx`, `menu.{web,ios,android}.tsx`, shared types and a barrel: one `vp pack` produced `dist/web/{index,box.web,menu.web,shared}.js` with rewritten specifiers (`import { Box } from "./box.web.js"`), `dist/native/{index,box.native,menu.ios,menu.android,shared}.js` with `import { Menu } from "./menu"` preserved, and a bundled `dist/native/index.d.ts`. Both trees contained React Compiler output (`import { c } from "react/compiler-runtime"`, `const $ = c(4)`).

React Compiler in the pipeline: both JS configs use `@rolldown/plugin-babel` 0.3.1 with `reactCompilerPreset({ target: "19" })` from `@vitejs/plugin-react` 6.3.0 (`babel-plugin-react-compiler` 1.0.0), the exact preset social's web build uses. The build sets production mode so the compiler emits no Fast Refresh cache-reset blocks (the spike's dev-mode output contained the hash check; the production flag removes it, verified by the compiled-output check).

Worklets: the native tree must keep Reanimated auto-workletization working in the consumer's Metro, where `babel-preset-expo` runs the worklets plugin over `node_modules` (it skips only the React Compiler there). Order equals social's today (compiler first, worklets plugin second). Risk: Rolldown could rename an imported binding (`useAnimatedStyle$1`) and defeat call-site detection. Guard: `tools/check-worklets.ts` runs `react-native-worklets/plugin` (0.13.0, the seed's pin) over each `src/**/*.native.tsx`/`.ios.tsx`/`.android.tsx` and its `dist/native` counterpart and requires the same number of workletized functions per file.

### 7.4 CSS entry points

```css
/* dist/web.css */
@import "tailwindcss";
@import "@qntx/ui-tokens/tailwind.css";
/* view.css and motion.css from the seed, inlined */
@source "./web";
```

```css
/* dist/native.css */
@import "tailwindcss";
@import "uniwind";
@import "@qntx/ui-tokens/uniwind.css";
@source "./native";
```

A consumer writes one line (`@import "@qntx/ui/web.css";` in the app stylesheet, or `@import "@qntx/ui/native.css";` in the Uniwind entry file named by `withUniwindConfig`) and keeps its own CSS below it. `@source` paths in an imported stylesheet resolve relative to that stylesheet, and an explicit `@source` is scanned even inside `node_modules` (Uniwind monorepo guide: "Including components from a private npm package that contains Uniwind classes"). Tailwind's automatic detection of the consumer's own files is unchanged. Each fixture asserts a utility used only inside `@qntx/ui` is present in the consumer's built CSS. If Uniwind requires `@import "uniwind"` to stay in the consumer's entry file, the fixture fails and this section is updated with that one extra line.

### 7.5 Peer dependencies

| Package | Kind | Range |
| --- | --- | --- |
| `react` | required peer | see D3 (proposed `^19.3.0`) |
| `react-dom` | optional peer (web) | see D3 (proposed `^19.3.0`) |
| `tailwindcss` | required peer (both CSS entries import it) | see D3 (proposed `^4.3.5`) |
| `react-native` | optional peer | `~0.88.1` |
| `react-native-reanimated` `~4.7.1`, `react-native-worklets` `~0.13.0`, `react-native-gesture-handler` `~3.5.0`, `react-native-screens` `~4.30.1`, `react-native-safe-area-context` `~5.11.1`, `react-native-svg` `~15.16.0`, `react-native-keyboard-controller` `~1.23.0`, `react-native-zoom-toolkit` `~5.1.1`, `@react-native-masked-view/masked-view` `~0.3.2`, `@lodev09/react-native-true-sheet` `~4.1.0`, `uniwind` `~1.13.2`, `@expo/ui` `~58.1.0`, `expo-audio` `~58.0.12`, `expo-blur` `~58.0.6`, `expo-glass-effect` `~58.0.6`, `expo-haptics` `~58.0.8`, `expo-image` `~58.0.19`, `expo-linear-gradient` `~58.0.4`, `expo-video` `~58.0.14`, `expo-web-browser` `~58.1.0` | optional peers | patch range on the seed's exact version |

Dev dependencies pin those exact seed versions. Native consumers install the whole native set (README gives one `npx expo install` line); a web-only consumer installs none (fixture a asserts no `react-native*`/`expo*` directory in its `node_modules`).

### 7.6 Regular dependencies

Pinned exactly to the seed: `@qntx/ui-tokens` (same lockstep version), `@base-ui/react` 1.9.0, `@legendapp/list` 3.7.2 (both trees), `class-variance-authority` 0.7.1, `clsx` 2.1.1, `tailwind-merge` 3.7.0, `uqr` 0.1.3, `blurhash` 2.0.5, `thumbhash` 0.1.1, `yet-another-react-lightbox` 3.33.1. `@base-ui/react` and the lightbox are regular dependencies, not optional peers: a web consumer must not have to know which internal library renders a dialog, and they are inert for native consumers (never imported by the native tree). Dropped from the seed's list because their modules stay in social: `@lingui/*`, `@meowl/*`, `@noble/hashes`, `culori` (moves to the tokens build entry, bundled), `expo-asset` (gallery fixtures only).

`tools/check-dist-deps.ts` (qntx/wallet's script) fails if a packed import is undeclared or a regular dependency is unused, and fails if `dist/web` imports any `react-native*`, `expo*`, `@expo/*`, `uniwind` or native-only peer.

### 7.7 Text, locale and class merging

Strings provider (decision 4):

```ts
export type UiStrings = {
  readonly close: string; readonly cancel: string; readonly back: string; readonly delete: string;
  readonly retry: string; readonly copyDetails: string; readonly somethingWentWrong: string;
  readonly amountHidden: string; readonly unmute: string; readonly previous: string; readonly next: string;
  readonly imageOptions: string; readonly loading: string; readonly now: string;
  readonly imagePosition: (index: number, count: number) => string;
  readonly avatarAlt: (name: string) => string;
  readonly andOthers: (names: string, others: number) => string;
  // plus the reorder-list, audio-row and menu-items labels found during the port
};
export function UiStringsProvider(props: { strings?: Partial<UiStrings>; locale?: string; children: ReactNode }): ReactElement;
```

English defaults; `locale` (BCP 47, default `en`) feeds the four formatters ported from `@meowl/i18n` (`formatRelativeTime`, `formatFullTime`, `formatList`, `formatCount`), which are already pure `Intl` with a formatter cache. Meowl passes Lingui-translated strings and its locale in Phase B. Image viewer's `Show thread`/`Hide thread` become `asideLabel` props because they name a Meowl concept.

Class merging: `cn` uses `tailwind-merge` configured with the token names (typography sizes, radii, sizes, z-order, shadows) so that `text-2xs` is a font size, not a colour. Product extension names (`text-chat`, `text-like`) are unknown to the core configuration: `cn("text-body", "text-chat text-muted")` would drop `text-chat` as a colour. `Text` alone merges consumer classes with a default in 87 seed files. A fix needs the product's registry inside `@qntx/ui` components; see D2.

### 7.8 Specimens, gallery and testing support

Specimens (`*.specimen.tsx`) stay next to their modules and are excluded from `dist` (the packs start from the barrel). `tools/gen-gallery.ts` writes the specimen index for `apps/gallery`. The Meowl-specific `style: "orb" | "legacy"` field and the legacy inventory are dropped (redesign tracking, not a design-system rule). Gallery fixtures that are generic (photos, audio, video, people, loopback server) move to `apps/gallery`; emoji fixtures stay in social.

### 7.9 API changes against the seed

Each is required by the scope rule or licensing; everything else keeps its seed API.

| Seed API | qntx/ui API | Why |
| --- | --- | --- |
| `Avatar.seed` (pubkey art fallback) | `Avatar.fallback?: ReactNode` | Generated art encodes Meowl identity; Meowl passes `<GeneratedArt seed=… />` |
| `AssetMark.logo`, `NetworkMark.logo`, `LogoShape.name`: `AssetLogoName` | `LogoData` objects; `assetLogos.btc`, `assetLogos.eth` bundled | USDC and Base logos cannot be redistributed by the org library (§9) |
| `Button` variants `pill`, `pill-strong` | removed | They paint Meowl's sign-in pill tokens; social gets `PillButton` |
| `IconName` includes `zap`, `relay`, `x-logo` | removed; icon props take `IconSource` | §8 |
| `ThemePreference` includes `og` | `system \| light \| dark` | `og` is a Meowl theme; Meowl maps it before `resolveTheme` |
| CSS variables `--meowl-*` | `--qntx-*` | Org prefix |
| `fontScale`, `motion`, `sizes` re-exported from `@meowl/ui` | imported from `@qntx/ui-tokens` | One owner per value |

## 8. Icons

Decision: icons stay inside `@qntx/ui` (no third package). `Icon` is a primitive that `Button`, `IconButton`, menus and SwiftUI chrome depend on; the generated glyph data is one module; no consumer needs icons without components (token-only sites use their own SVGs). A third package would add a release unit and a cross-package type (`IconName`) for no consumer.

- `scripts/gen-icons.ts` (from social `tools/gen-icons.ts`) reads `icons/<name>-line.svg`/`-fill.svg` and `logos/*.svg` and writes `src/generated/icons.gen.ts` and `asset-logos.gen.ts`; the drift check covers both.
- Core icon set: every seed glyph except `zap` and `relay` (Nostr concepts) and `x-logo` (the mark of X Corp., §9). Those three stay in social.
- `IconSource = IconName | IconGlyph`, where `IconGlyph = { line: IconNodes; fill?: IconNodes; sfSymbol?: SFSymbol }`. `Icon`, `IconButton`, `Button`, `GlassPillButton`, `MenuItem.icon` accept an `IconSource`, so a product renders its own glyphs through the same primitives; SwiftUI menus read `sfSymbol` from the glyph. `sf-symbols-typescript` 2.2.0 stays a dev dependency (types only). Social keeps its generator for its three glyphs.
- Solar Icons (CC BY 4.0) and Lucide `wallet-cards` (ISC) keep `icons/LICENSES.md` and an entry in `THIRD_PARTY_NOTICES.md`.

## 9. Assets and licences

### 9.1 Third-party brand logos

Read on 2026-12-13.

| Asset | Terms | Clause | Decision |
| --- | --- | --- | --- |
| `usdc.svg` (Circle) | <https://www.circle.com/brand> | "Use the assets below to accurately represent each brand across press, partner, and marketing materials. Please use approved logos as provided. Do not alter, stretch, or modify the assets." | Stays in social. The terms permit representation in materials, not redistribution under MIT/Apache in an org library that anyone may copy |
| `base.svg` (Base) | <https://base.org/brand/core-identifiers> | "In order to maintain brand consistency and integrity, please adhere to all usage guidelines outlined in this document" with misuse rules ("Do not create your own square", colours limited to "black, white, and blue"); no licence to redistribute | Stays in social |
| `x-logo-line.svg` (drawn after X's mark) | X Corp. trademark; no licence in social's records | n/a | Stays in social as a product glyph |
| `btc.svg`, `eth.svg` | `spothq/cryptocurrency-icons` at `1a63530b`, CC0 1.0 (repository `LICENSE.md`); ETH diamond not among the Ethereum Foundation's reserved marks (<https://ethereum.org/terms-of-use/>) | CC0 | Enter qntx/ui with `logos/LICENSES.md` |

### 9.2 Vendored glyphs and bundled code

Solar Icons 1.2.13 (CC BY 4.0, attribution "Solar Icons — 480 Design"), Lucide `wallet-cards` from `lucide-static` 1.65.0 (ISC), cryptocurrency-icons (CC0), culori 4.0.2 (MIT, bundled into `@qntx/ui-tokens/build`). Each has a section in `THIRD_PARTY_NOTICES.md`, and per-file sources stay in `icons/LICENSES.md` and `logos/LICENSES.md`. `tools/check-notices.ts` fails if a vendored directory or a bundled package has no notice.

### 9.3 Relicensing the seed (owner)

qntx/social is `AGPL-3.0-only`. qntx/ui is `MIT OR Apache-2.0`. Every commit touching `packages/ui` is by the owner's identities or by Devin acting for the owner, so the copyright holder can relicense. The owner must confirm this relicensing in writing before the port lands (Meowl's delegation covers design, not licence grants). The same applies to the tools ported from social (`check-boundaries`, `check-classnames`, `gen-gallery`, `gen-icons`, `check-compiled-output`, `check-secrets`).

## 10. Checks: social to qntx/ui

| Social check guarding `packages/ui` | qntx/ui check |
| --- | --- |
| `check-boundaries.ts` (platform-isolation, no-dom-jsx, platform-pair, types-contract, press-primitive, icon-button, curvature-owner, material-owner, surface-branch, reanimated-native-deps, deps-declared, no-relative-escape) | `tools/check-boundaries.ts` with those rules on `packages/ui/src`, plus: no import of `@meowl/*`, `@lingui/*`, any `@qntx/*` other than `@qntx/ui-tokens`, or a path outside the package; `@qntx/ui-tokens/src` imports nothing outside Node built-ins in build code and nothing at all in runtime code. Social-only rules (core purity, wallet, nostr, spark, account storage, gallery-subpath, dev-only-import, test-export, shared-globals) are dropped: their subjects are not in qntx/ui |
| `check-classnames.ts`, `class-ground-truth.ts`, `tokens/class-allowlist.ts` | `tools/check-classnames.ts` compiling every class in `packages/ui/src` against real Tailwind (via `dist/web.css` sources) and Uniwind (via `native.css`), with the allowlist from `@qntx/ui-tokens/build`; also fails on a class that resolves to no core token |
| `check-gallery.ts`, `gen-gallery.ts`, `gallery-exemptions.ts` | `tools/gen-gallery.ts --check` and `tools/check-gallery.ts`: every component export of `src/index.ts` has a specimen or a reasoned exemption, exemptions stay fresh, orphan baselines fail. Legacy baseline and inventory dropped |
| `check-compiled-output.ts` | `tools/check-compiled-output.ts`: every module in `dist/web` and `dist/native` whose source defines a component or hook imports `react/compiler-runtime`; no Fast Refresh blocks in `dist`; the Vitest config and the Jest transform both run the compiler (probe tests in each runner) |
| none | `tools/check-worklets.ts` (§7.3) |
| `gen-icons.ts` | `packages/ui/scripts/gen-icons.ts`, drift-checked |
| `gen-brand.ts` | stays in social (Meowl app icons) |
| `check-test-ids.ts` | dropped: it validates Maestro flows, which live in social; `testID` props stay |
| `check-i18n.ts` | dropped: no Lingui. Replaced by the boundary ban on `@lingui/*` and the typed `UiStrings` contract (a missing default is a type error) |
| `generated.ts`, `check-generated.ts` | `tools/check-generated.ts` over: tokens `generated/`, icons, asset logos, specimen index |
| `check-versions.ts` | `tools/check-versions.ts`: exact versions everywhere except peer ranges; peer floor equals the dev pin; both packages share one version |
| `check-secrets.ts` | `tools/check-secrets.ts` over tracked files (public readiness) |
| none | `tools/check-api.ts`, `check-dist-deps.ts`, `check-pack.ts`, `check-notices.ts` (§13, §14, §9) |

## 11. Tests

- Web: Vitest through `vp test` (vite-plus 1.8.0 bundles Vitest 5.1.1; social uses 5.1.2, same major), happy-dom 21.0.4, Testing Library, the same `reactCompilerPreset` via `@rolldown/plugin-babel`, `resolve.extensions` with `.web` first (inside the repo only). Coverage v8, thresholds lines 80 and branches 70 over moved code (not lower than social's), barrels and generated files excluded as in social.
- Native: Jest 30.5.2 with `jest-expo` 58.0.16 and `babel-preset-expo` 58.0.28 with `supportsReactCompiler`, the seed's moduleNameMapper pointing at `packages/ui/testing/*`. Social has no native threshold; qntx/ui records the measured coverage of the ported suite as its threshold so it can only ratchet up.
- Ported: every `*.test.ts(x)`, `*.web.test.tsx`, `*.native.test.tsx` of modules classified `ui`, with Lingui setup replaced by `UiStringsProvider`. Tests of `social` modules stay in social. No test is skipped or weakened; a test that asserted a Meowl string asserts the English default instead.
- Tokens: `contrast.test.ts`, `generated-css.test.ts`, `native-css.test.ts`, `text-namespace.test.ts` ported; `extend.test.ts` added.
- Tools: each `tools/*.ts` has a Bun test, as in social.

### 11.1 Gallery and visual suite

`apps/gallery` (Vite 8.3.8, port 4950) renders each specimen at `/<group>/<Component>` with every web state in a `gallery-preview-<State>` frame, light and dark via `data-theme`, with the gallery frame ported from social's `packages/features/src/dev/gallery`. `tests/visual` runs Playwright 1.65.1 with Chromium inside `mcr.microsoft.com/playwright:v1.65.1-noble` as `linux/amd64` through `playwright run-server` (port 4952), like social's `scripts/visual.ts`, with `maxDiffPixels: 0`. Names: `gallery-<group>-<Component>-<State>-<width>-<theme>.png`, widths 375 and 1280 for responsive specimens. The zh-Hans states are dropped (locale is Meowl's).

Parity evidence: after shooting the qntx/ui baselines, `tools/compare-baselines.ts` compares each with the same-named social PNG at the seed and writes a report (identical, differing pixel count, or no counterpart). Differences are expected only where the page frame or the API changes of §7.9 differ; each one is explained in the PR. The qntx/ui baselines are then the committed reference.

## 12. Consumer fixtures

`tests/consumer/run.ts` packs both packages with `bun pm pack` into a temp directory, copies each fixture to its own temp directory, installs the tarballs (never workspace links) with exact dependency pins, and runs:

| Fixture | Stack | Assertions |
| --- | --- | --- |
| a `vite` | Vite 8.3.8, `@vitejs/plugin-react` 6.3.0, `@tailwindcss/vite` 4.3.5, React 19.3.0 | `node_modules` contains no `react-native*`, `expo*`, `@expo/*`, `uniwind`; `vite build` succeeds; the built CSS contains a utility used only inside `@qntx/ui`; Playwright against `vite preview` (port 4951) finds the rendered `Button` and `TextField` and reads `--qntx-surface` and the button's computed background equal to the token value in light and dark |
| b `next` | Next.js 16.4.3 App Router, `@tailwindcss/postcss` 4.3.5 | `next build` succeeds; the root layout (server component) imports `@qntx/ui/web.css`; a page (server component) renders a client component that uses `Button` and `Text`; the prerendered HTML contains the button markup; the emitted CSS defines `--qntx-surface` |
| c `astro` | Astro 7.3.8, `@tailwindcss/vite` 4.3.5, only `@qntx/ui-tokens` installed | `astro build` succeeds; `@qntx/ui` and React absent; the page's CSS contains `--qntx-surface` and `.bg-surface` resolving to `var(--color-surface)` |
| d `expo` | Expo SDK 58 (`expo` 58.1.1, React Native 0.88.1, Uniwind 1.13.2 `withUniwindConfig`), all native peers | `tsc --noEmit` passes against the native declarations; `expo export --platform ios` then `--platform android` succeed (sequentially, one heavy job at a time); the bundles reference modules from `@qntx/ui/dist/native/` (including `context-menu.ios.js` in iOS and `context-menu.android.js` in Android) and none from `dist/web`; the Uniwind stylesheet in the bundle contains a utility used only inside `@qntx/ui` |

## 13. API stability

`tools/check-api.ts` (qntx/wallet's script, extended for nested conditions) runs API Extractor on every `types` path in the exports maps after `vp pack` and compares with committed reports: `packages/ui-tokens/api/{index,build}.api.md`, `packages/ui/api/{index.web,index.native,gallery,testing}.api.md`. An export added, removed or re-signed without regenerating the report fails the gate. It also requires `index.web.api.md` and `index.native.api.md` to be identical: the platforms share one `*.types.ts` contract per primitive, so any divergence is a bug. Re-baseline with `--update`.

`publint` 0.3.25 and `@arethetypeswrong/cli` 0.18.5 (`attw --pack . --profile esm-only`) run per package, as in qntx/wallet `check:pkg`. attw checks the `default` branch; the native branch is proven by the Expo fixture's typecheck.

## 14. Versioning and release

Lockstep: one version for both packages, bumped by `bumpp` 12.3.0 (`bump.config.ts` lists both manifests; `execute` syncs `@qntx/ui`'s exact dependency on `@qntx/ui-tokens`). Independent versions were rejected: `@qntx/ui` already pins the tokens exactly, so independent versions would only add a compatibility matrix.

Publishing (after Phase A): a `v*` tag runs qntx/workflows `publish-npm.yml` with npm trusted publishing (OIDC provenance). npm provenance requires a public repository, so publishing from qntx/ui needs the visibility decision from the owner; until then the packages can only be published with a token, without provenance.

Phase A release dry run: `bunx bumpp --dry-run` style preview of the next version and `bun pm pack --dry-run` per package, with `tools/check-pack.ts` comparing the file list to an expected list (`dist/**`, `LICENSE-MIT`, `LICENSE-APACHE`, `README.md`, `package.json`; no `src`, specimens, tests or maps outside `dist`). No publish.

## 15. Gates

`bun run check` runs, in order, each step logging to `.logs/<step>.log` and printing its exit code (`tools/gate.ts` captures `$?` into a variable before printing; the run fails at the end if any step failed):

1. `bunx vp cache clean`
2. `bun run lint`: `vp check` (oxfmt check, oxlint with `@qntx/oxlint` 2.0.0, type-aware), then `check-boundaries`, `check-classnames`, `gen-gallery --check`, `check-gallery`, `check-generated`, `check-versions`, `check-notices`, `check-secrets`
3. `bun run typecheck`: `tsc` for node (tools, scripts, configs), tokens, ui web, ui iOS, ui Android, gallery, visual tests
4. `bun run test`: tokens Vitest, ui Vitest web with coverage, ui Jest native with coverage, tools Bun tests
5. `bun run build`: `vp pack` in both packages
6. `bun run check:pkg`: `check-dist-deps`, `check-api`, `publint`, `attw`, `check-compiled-output`, `check-worklets`, `check-pack`
7. `bun run test:visual`: gallery build plus the Playwright suite in Docker
8. `bun run test:consumer`: fixtures a, b, c, d

Acceptance evidence in the PR: the list above with exit codes and log paths; the classification table (§16); the baseline comparison report (§11.1); fixture outputs; `bun pm pack --dry-run` file lists; the API reports.

## 16. Classification of `packages/ui`

Placement values: `ui` moves unchanged in behaviour; `ui (changed)` moves with the change in its reason; `social` stays in qntx/social (Phase B: `@meowl/social-ui`); `tokens` becomes part of `@qntx/ui-tokens`; `tooling` becomes repository tooling (gallery app, tests), not published code; `drop` is deleted. Specimens and tests travel with their module.

Totals for `src/` (248 modules, 683 files): ui 156, ui (changed) 35, social 37, tokens 3, tooling 16, drop 1.

### 16.1 Files outside `src/` (124 files)

| Path | Files | Placement | Reason |
| --- | --- | --- | --- |
| `tokens/tokens.ts` | 1 | tokens (split) | Core part becomes `packages/ui-tokens/src/core.ts`; Meowl roles (§6.2) become Meowl's extension in Phase B |
| `tokens/derive.ts` | 1 | tokens | `src/derive.ts` |
| `tokens/class-allowlist.ts` | 1 | tokens | `src/class-allowlist.ts`, exported from `./build` |
| `tokens/contrast.test.ts`, `generated-css.test.ts`, `native-css.test.ts`, `text-namespace.test.ts` | 4 | tokens | Ported tests (Meowl-role cases move to social with the extension) |
| `scripts/gen-tokens.ts` | 1 | tokens | Becomes the emitters plus `scripts/gen.ts` |
| `scripts/gen-grain.ts` | 1 | social | Grain for generated art |
| `icons/*.svg` | 86 | ui | Core glyphs; `zap-*`, `relay-line`, `x-logo-line` stay in social |
| `icons/LICENSES.md` | 1 | ui | Updated file list |
| `logos/btc.svg`, `logos/eth.svg` | 2 | ui | CC0 |
| `logos/usdc.svg`, `logos/base.svg` | 2 | social | §9.1 |
| `logos/LICENSES.md` | 1 | ui (changed) | BTC and ETH rows only; social keeps the full file |
| `vendor/solar-icons/*`, `vendor/cryptocurrency-icons/*` | 4 | ui | Become `THIRD_PARTY_NOTICES.md` sections |
| `vendor/base-brand-kit/*`, `vendor/usdc-logo/*` | 4 | social | §9.1 |
| `__mocks__/*.native.ts(x)` | 7 | ui | Published as `@qntx/ui/testing/*` |
| `package.json`, `tsconfig*.json` (4), `vitest.config.ts`, `jest.config.cjs`, `babel.config.cjs` | 8 | tooling | Rewritten for the qntx/ui workspace |

### 16.2 Modules under `src/`

| Module (`packages/ui/src/…`) | Files | Placement | Reason |
| --- | --- | --- | --- |
| `cn` | 2 | ui (changed) | Class merge for core token names; product token classes merge through the extension registry (§7.7). |
| `compiler-probe` | 2 | tooling | Test-runner probe; becomes the qntx/ui compiler probe in both runners. |
| `css` | 1 | ui | Ambient `*.css` module declaration for web files. |
| `index` | 1 | ui (changed) | Root barrel, minus every export classified `social`. |
| `theme` | 2 | ui (changed) | `resolveTheme` for `system | light | dark`; Meowl's `og` preference stays in social. |
| `art/__snapshots__/art.test.ts` | 1 | social | Snapshots of Meowl's generated art. |
| `art/art` | 1 | social | Tests of Meowl's generated art. |
| `art/generate` | 1 | social | Seeds art from `meowl/<variant>/v1` domains and a pubkey: encodes Meowl identity. |
| `art/grain` | 1 | social | Generated grain texture for the generated art. |
| `art/random` | 1 | social | PRNG for the generated art. |
| `components/address-text` | 6 | ui | Crypto-generic: middle-truncated chain address. |
| `components/address-text-model` | 1 | ui | Truncation model for AddressText. |
| `components/amount` | 4 | ui (changed) | Crypto-generic amount; `Amount hidden` label moves to the strings provider. |
| `components/asset-mark` | 4 | ui (changed) | Crypto-generic asset and network mark; `logo` takes logo data instead of a bundled name so third-party brand logos stay in the product (§9). |
| `components/avatar` | 2 | ui (changed) | Generic avatar; the pubkey `seed` art fallback becomes a `fallback` slot, alt text from strings provider. |
| `components/avatar-sizes` | 1 | ui | Avatar size classes. |
| `components/avatar-stack` | 2 | ui (changed) | Generic overlapping avatars; list and plural text from the strings provider and Intl. |
| `components/block-row` | 3 | social | Meowl home-block tile row (relay/feed blocks). |
| `components/block-tile` | 1 | social | Specimen of the Meowl home-block tile. |
| `components/block-tile-menu` | 3 | social | Edit menu of the Meowl home-block tile. |
| `components/button` | 3 | ui (changed) | Generic button; the `pill` and `pill-strong` variants use Meowl sign-in pill colours and move to social as `PillButton`. |
| `components/card-menu-rows` | 3 | social | Meowl's full-screen post card menu (display/page rows, Meowl typography). |
| `components/chip` | 2 | ui | Generic chip. |
| `components/chip-row` | 2 | ui | Generic single-select chip row. |
| `components/components` | 2 | ui (changed) | Shared component test suites; cases for social components move with them. |
| `components/confirm-dialog` | 2 | ui (changed) | Generic confirm dialog; `Cancel` from the strings provider. |
| `components/confirm-dialog-slot` | 3 | ui | Lazy boundary for ConfirmDialog. |
| `components/counter` | 2 | ui (changed) | Compact count; `@meowl/i18n` formatCount becomes Intl with the provider locale. |
| `components/divider` | 2 | ui | Generic divider. |
| `components/empty-state` | 2 | ui | Generic empty state. |
| `components/error-state` | 2 | ui (changed) | Generic error state; default texts from the strings provider. |
| `components/feed-panel` | 6 | social | Nostr feed picker panel. |
| `components/feed-panel-slot` | 3 | social | Lazy boundary for the feed panel. |
| `components/feed-title` | 6 | social | Nostr feed title control. |
| `components/generated-art` | 6 | social | Renders Meowl's pubkey-seeded art. |
| `components/glass-pill-button` | 5 | ui | Generic glass capsule button. |
| `components/glass-pill-drawn` | 1 | ui | Drawn fallback of the glass pill. |
| `components/icon-button` | 6 | ui (changed) | Generic icon button; `icon` accepts an `IconSource` (§8). |
| `components/icon-button-spec` | 2 | ui | Icon-button geometry from tokens. |
| `components/info-row` | 1 | ui | Specimen of InfoRow. |
| `components/info-section` | 2 | ui | Generic label/value section. |
| `components/network-mark` | 1 | ui | Specimen of NetworkMark (crypto-generic). |
| `components/notice-row` | 2 | ui | Generic notice row. |
| `components/numeric-keypad` | 4 | ui (changed) | Crypto-generic PIN/amount keypad; `Delete` from strings provider. |
| `components/progress-ring` | 2 | ui | Generic progress ring. |
| `components/qr-code` | 2 | ui | Crypto-generic QR code. |
| `components/relative-time` | 2 | ui (changed) | Relative time; `@meowl/i18n` formatters become Intl with provider locale and `now` string. |
| `components/segmented-control` | 4 | ui | Generic segmented control. |
| `components/settings-row` | 2 | ui | Generic settings row. |
| `components/settings-section` | 2 | ui | Generic settings section. |
| `components/settings-section-slice` | 1 | ui | Specimen of SettingsSectionSlice. |
| `components/settings-switch-row` | 2 | ui | Generic switch row. |
| `components/sheet-header` | 2 | ui (changed) | Generic sheet header; `Close` from strings provider. |
| `components/tab-motion` | 1 | ui | Tab pager motion constants. |
| `components/tab-page` | 1 | ui | Tab page context hook. |
| `components/tab-pager` | 5 | ui | Generic swipeable tab pager. |
| `components/tab-pager-header` | 1 | ui | Specimen of TabPagerHeader. |
| `components/top-bar` | 6 | ui | Generic collapsing top bar screen. |
| `components/top-bar-band` | 2 | ui | Top bar band math. |
| `components/top-bar-collapse` | 2 | ui | Top bar collapse math. |
| `components/top-bar-geometry` | 1 | ui | Top bar geometry hook. |
| `components/top-bar-row` | 1 | ui (changed) | Top bar row; `Back` from strings provider. |
| `components/top-bar-scroll` | 1 | ui | Top bar scroll contract hook. |
| `components/top-bar-slot` | 3 | ui | Top bar side slot. |
| `components/unread-dot` | 2 | ui | Generic unread dot. |
| `components/use-side-slot-width` | 1 | ui | Side slot measurement hook. |
| `emoji/chip-class` | 1 | social | Reaction/zap chip geometry. |
| `emoji/emoji` | 6 | social | Renders emoji through `@meowl/emoji`. |
| `emoji/emoji-alt` | 4 | social | Shortcode fallback of Meowl emoji. |
| `emoji/emoji-components` | 1 | social | Tests of Meowl emoji components. |
| `emoji/emoji-image` | 6 | social | Custom (NIP-30) emoji image. |
| `emoji/emoji-picker` | 3 | social | Emoji picker (`@meowl/emoji`, Lingui). |
| `emoji/emoji-picker-columns` | 1 | social | Emoji picker layout. |
| `emoji/gif-row-layout` | 2 | social | GIF row layout of the picker. |
| `emoji/playback` | 1 | social | Animated emoji playback (`@meowl/emoji`). |
| `emoji/reaction-bar` | 3 | social | Nostr quick reactions. |
| `emoji/reaction-bar-shell` | 3 | social | Reaction bar shell. |
| `emoji/reaction-chip` | 4 | social | Nostr reaction chip. |
| `emoji/still-frame` | 3 | social | Still frame for animated emoji. |
| `emoji/use-animated` | 1 | social | Animated emoji hook (`@meowl/emoji`). |
| `emoji/use-emoji-resolution` | 1 | social | Emoji resolution hook (`@meowl/emoji`). |
| `gallery/define-specimens` | 1 | ui (changed) | Specimen contract, published as `@qntx/ui/gallery`; Meowl `style`/legacy field dropped. |
| `gallery/fixtures/animated-emoji` | 3 | social | Animated emoji fixture. |
| `gallery/fixtures/assets` | 1 | tooling | Gallery fixture asset imports (apps/gallery). |
| `gallery/fixtures/dev-audio.m4a` | 1 | tooling | Gallery audio fixture. |
| `gallery/fixtures/dev-audio.webm` | 1 | tooling | Gallery audio fixture. |
| `gallery/fixtures/dev-emoji.gif` | 1 | social | Animated emoji fixture. |
| `gallery/fixtures/dev-photo-landscape` | 1 | tooling | Gallery photo fixture. |
| `gallery/fixtures/dev-photo-portrait` | 1 | tooling | Gallery photo fixture. |
| `gallery/fixtures/dev-photo-square` | 1 | tooling | Gallery photo fixture. |
| `gallery/fixtures/dev-video.mp4` | 1 | tooling | Gallery video fixture. |
| `gallery/fixtures/dev-video.webm` | 1 | tooling | Gallery video fixture. |
| `gallery/fixtures/emoji` | 1 | social | Emoji fixtures. |
| `gallery/fixtures/images` | 1 | tooling | Gallery image fixtures. |
| `gallery/fixtures/loopback` | 2 | tooling | Loopback media server for gallery fixtures. |
| `gallery/fixtures/media-sources` | 3 | tooling | Gallery media sources. |
| `gallery/fixtures/noop` | 1 | tooling | Gallery no-op handlers. |
| `gallery/fixtures/people` | 1 | tooling | Gallery people fixtures (names, avatars). |
| `gallery/fixtures/photo-sources` | 3 | tooling | Gallery photo sources. |
| `gallery/index` | 1 | ui (changed) | `@qntx/ui/gallery` entry: the specimen contract only. |
| `gallery/legacy-inventory` | 1 | drop | Meowl redesign-task tracking, not a design-system invariant. |
| `gallery/specimens` | 2 | tooling | Generated specimen index; regenerated by tools/gen-gallery.ts for apps/gallery. |
| `generated/asset-logos` | 1 | ui (changed) | Regenerated with BTC and ETH only (CC0); USDC and Base stay in social (§9). |
| `generated/icons` | 1 | ui (changed) | Regenerated without `zap`, `relay`, `x-logo` (§8). |
| `generated/native` | 1 | tokens | Becomes `@qntx/ui-tokens/uniwind.css`, regenerated from core tokens. |
| `generated/tokens` | 1 | tokens | Becomes the `@qntx/ui-tokens` module, regenerated from core tokens. |
| `generated/web` | 1 | tokens | Becomes `@qntx/ui-tokens/tailwind.css` + `variables.css`, regenerated from core tokens. |
| `gestures/pager-gesture-context` | 1 | ui | Pager gesture coordination. |
| `gestures/shell-gesture-blocker` | 3 | ui | Blocks shell gestures under a child gesture. |
| `gestures/shell-gesture-context` | 1 | ui | Shell gesture context. |
| `gestures/use-shell-gesture-blocker` | 3 | ui | Shell gesture blocker hook. |
| `hooks/token-color` | 3 | ui | Token class to platform colour. |
| `hooks/use-breakpoint` | 5 | ui | Breakpoint hook from tokens. |
| `hooks/use-debounced-value` | 2 | ui | Generic hook. |
| `hooks/use-exclusive-playback` | 3 | ui | One-player-at-a-time media hook. |
| `hooks/use-now` | 3 | ui | Shared clock hook. |
| `hooks/use-reduced-motion` | 3 | ui | Accessibility hook. |
| `hooks/use-reduced-transparency` | 3 | ui | Accessibility hook. |
| `hooks/use-screen-reader-enabled` | 3 | ui | Accessibility hook. |
| `hooks/use-system-dark` | 3 | ui | System theme hook. |
| `hooks/use-top-inset` | 3 | ui | Safe-area top inset hook. |
| `hooks/use-viewport` | 3 | ui | Viewport hook. |
| `media/aspect-cache` | 2 | ui | Media aspect cache. |
| `media/format-time` | 2 | ui | Media time format. |
| `media/item-visibility` | 1 | ui | List item visibility for media. |
| `media/playback` | 2 | ui | Playback coordinator. |
| `media/player-value` | 1 | ui | expo-video player value hook. |
| `media/size` | 1 | ui | Media size constants. |
| `media/source` | 1 | ui | Branded media and href types (structural, no app import). |
| `platform/floating-tab-bar-inset` | 3 | ui | Tab bar inset for lists (product-agnostic shell contract). |
| `platform/haptics` | 4 | ui | Haptics port. |
| `platform/leave-guard` | 2 | ui | Leave guard contract. |
| `platform/navigation` | 3 | ui | Navigation port contract (apps implement it). |
| `platform/open-app-settings` | 3 | ui | Opens OS app settings. |
| `platform/open-external-url` | 5 | ui | Opens an external URL. |
| `platform/open-lightning` | 5 | ui | Crypto-generic: opens a `lightning:` payment URI in a wallet app. |
| `platform/open-nostr-uri` | 3 | social | Opens `nostr:` URIs. |
| `platform/tab-bar-accessory` | 1 | ui | Product-agnostic tab bar accessory contract. |
| `platform/use-back-press` | 5 | ui | Hardware/browser back hook. |
| `primitives/action-sheet` | 4 | ui (changed) | Action sheet; `Cancel` from strings provider. |
| `primitives/action-sheet-slot` | 3 | ui | Lazy boundary for ActionSheet. |
| `primitives/alpha` | 1 | ui | Colour alpha helper. |
| `primitives/audio` | 5 | ui | Audio player primitive. |
| `primitives/audio-row` | 1 | ui (changed) | Audio controls row; labels from strings provider. |
| `primitives/blur-target` | 4 | ui | Blur sampling targets. |
| `primitives/blur-target-context` | 1 | ui | Blur target context. |
| `primitives/brand-mark` | 4 | social | Meowl brand mark. |
| `primitives/brand-mark-motion` | 1 | social | Meowl brand mark motion. |
| `primitives/card` | 5 | ui | Card primitive. |
| `primitives/checkbox` | 4 | ui | Checkbox. |
| `primitives/column-boundary` | 3 | ui | Popover collision boundary. |
| `primitives/context-menu` | 7 | ui | Context menu (web, iOS, Android). |
| `primitives/date-time-field` | 7 | ui (changed) | Date-time field; the Android file's `@meowl/i18n` formatter becomes Intl. |
| `primitives/date-time-field-android` | 1 | ui | Android date-time field test. |
| `primitives/dialog` | 6 | ui | Dialog. |
| `primitives/edge-fade` | 6 | ui | Edge fade. |
| `primitives/entrance` | 4 | ui | Entrance motion. |
| `primitives/entrance-motion` | 1 | ui | Entrance motion constants. |
| `primitives/feedback` | 2 | ui (changed) | Feedback primitive tests; Lingui setup replaced by the strings provider. |
| `primitives/field-decorations` | 1 | ui | Form field decorations. |
| `primitives/fields` | 2 | ui | Form field tests. |
| `primitives/form-controls` | 2 | ui | Form control tests. |
| `primitives/glass` | 4 | ui | Glass material. |
| `primitives/glass-surface` | 4 | ui | Glass surface. |
| `primitives/gradient-ring` | 4 | social | The zap ring (`zap` to `zapRing` gradient). |
| `primitives/growing-text-input` | 6 | ui | Auto-growing text input. |
| `primitives/hover-card` | 5 | ui | Hover card. |
| `primitives/icon` | 6 | ui (changed) | Icon; `name` accepts an `IconSource` (core name or product glyph). |
| `primitives/icon-names` | 1 | ui (changed) | Core icon names without `zap`, `relay`, `x-logo`. |
| `primitives/icon-spec` | 1 | ui | Icon contexts and optical scale. |
| `primitives/image` | 6 | ui | Image primitive. |
| `primitives/image-blur` | 1 | ui | Image blur context. |
| `primitives/image-viewer` | 6 | ui | Image viewer. |
| `primitives/image-viewer-impl` | 3 | ui (changed) | Image viewer implementation; labels from strings provider (`thread` aside label becomes a prop). |
| `primitives/inline-image` | 6 | ui | Inline image in text. |
| `primitives/inline-link` | 6 | ui | Inline link. |
| `primitives/interactive` | 2 | ui | Nested interactive ownership. |
| `primitives/keyboard-avoid` | 5 | ui | Keyboard avoidance. |
| `primitives/keyboard-sticky` | 4 | ui | Keyboard-sticky footer. |
| `primitives/line-chart` | 3 | ui | Line chart (prices). |
| `primitives/link` | 6 | ui | Link. |
| `primitives/link-nav` | 3 | ui | Link navigation handler. |
| `primitives/link-target` | 1 | ui | Link target classification. |
| `primitives/list` | 5 | ui | Virtualized list. |
| `primitives/list-anchor` | 2 | ui | List anchoring math. |
| `primitives/logo-shape` | 3 | ui (changed) | Draws logo data; takes data instead of a bundled name. |
| `primitives/media` | 2 | ui | Media primitive tests. |
| `primitives/menu` | 1 | ui (changed) | Menu item type; `icon` accepts an `IconSource`. |
| `primitives/menu-button` | 7 | ui | Menu button (web, iOS, Android). |
| `primitives/menu-items` | 2 | ui (changed) | Web menu items; labels from strings provider. |
| `primitives/menu-placement` | 2 | ui | Menu placement math. |
| `primitives/menu-styles` | 1 | ui | Menu styles. |
| `primitives/menu-swift-items` | 2 | ui | SwiftUI menu items. |
| `primitives/motion` | 1 | ui | Web motion keyframes, shipped inside `@qntx/ui/web.css`. |
| `primitives/overlay-portal` | 1 | ui | Overlay portal context. |
| `primitives/overlay-presence` | 3 | ui | Overlay presence. |
| `primitives/overlays` | 2 | ui | Overlay tests. |
| `primitives/press-ownership` | 2 | ui | Press ownership. |
| `primitives/pressable` | 5 | ui | Pressable. |
| `primitives/pressable-surface` | 6 | ui | Pressable surface. |
| `primitives/pressable-surface-context` | 1 | ui | Pressable surface context. |
| `primitives/progressive-blur` | 4 | ui | Progressive blur band. |
| `primitives/reorder-list` | 6 | ui (changed) | Reorder list; labels from strings provider. |
| `primitives/reveal` | 5 | ui | Reveal motion. |
| `primitives/root-theme-context` | 1 | ui | Root theme context. |
| `primitives/run-after-dismiss` | 3 | ui | Sheet dismissal sequencing. |
| `primitives/safe-area` | 5 | ui | Safe area. |
| `primitives/scoped-theme` | 3 | ui | Scoped theme. |
| `primitives/screen-focus` | 1 | ui | Screen focus context. |
| `primitives/screen-settled` | 2 | ui | Screen settled context. |
| `primitives/scroll-view` | 5 | ui | Scroll view. |
| `primitives/sf-symbols` | 1 | ui (changed) | SF Symbol map for core icons; product glyphs carry their own symbol. |
| `primitives/sheet` | 6 | ui | Sheet. |
| `primitives/sheet-scrollable` | 1 | ui | Sheet scrollable handle. |
| `primitives/sheet-title` | 2 | ui | Sheet title. |
| `primitives/sheet-title-style` | 1 | ui | Sheet title style. |
| `primitives/skeleton` | 4 | ui | Skeleton. |
| `primitives/slider` | 5 | ui | Slider. |
| `primitives/slider-math` | 2 | ui | Slider math. |
| `primitives/soft-edge-band` | 6 | ui | Soft edge band. |
| `primitives/spacer` | 3 | ui | Spacer. |
| `primitives/spinner` | 6 | ui (changed) | Spinner engine moves; its glyph is the Meowl brand mouth, see open decision D1 (§20). |
| `primitives/spinner-mouth` | 1 | social | Meowl brand mark geometry (cat mouth). |
| `primitives/spring-motion` | 1 | ui | Spring constants. |
| `primitives/squircle-view` | 6 | ui | Continuous-corner view. |
| `primitives/sticky` | 5 | ui | Sticky. |
| `primitives/stream-tap` | 5 | ui | Single/double tap layer for media stages. |
| `primitives/svg` | 5 | ui | SVG primitives. |
| `primitives/switch` | 4 | ui | Switch. |
| `primitives/tap-slop` | 1 | ui | Tap slop constant. |
| `primitives/text` | 6 | ui | Text. |
| `primitives/text-ancestor` | 1 | ui | Text nesting context. |
| `primitives/text-area` | 4 | ui | Text area. |
| `primitives/text-field` | 6 | ui | Text field. |
| `primitives/theme-sync` | 5 | ui | Theme, accent and text-size sync. |
| `primitives/toast` | 4 | ui | Toast API. |
| `primitives/toast-host` | 4 | ui | Toast host. |
| `primitives/tooltip` | 4 | ui | Tooltip. |
| `primitives/use-entered` | 1 | ui | Entered-state hook. |
| `primitives/video` | 5 | ui (changed) | Video; `Unmute` from strings provider. |
| `primitives/view` | 6 | ui | View (plus `view.css`, shipped inside `@qntx/ui/web.css`). |
| `primitives/zap-glyph` | 6 | social | Nostr zap glyph. |
| `scroll/grow-in-place` | 2 | ui | Grow-in-place scroll hook. |
| `scroll/scroll-chrome` | 3 | ui | Tab bar hide-on-scroll contract used by List and ScrollView. |
| `scroll/scroll-drag` | 1 | ui | Scroll drag state. |
| `scroll/scroll-to-top` | 1 | ui | Scroll-to-top controller. |
| `scroll/scroll-to-top-scope` | 1 | ui | Scroll-to-top scope. |
| `testing/brands` | 1 | ui | Test-only brand constructors (tests only, not published). |

## 17. Phase B: cutover plan for qntx/social

Preconditions: qntx/ui merged and both packages published (or installed from a tarball for the dry run); this RFC's Phase B owner assigned.

1. Freeze: announce that `packages/ui` changes in social stop at a named commit. Run `bun tools/seed-diff.ts --social <checkout> --from be3d35e3 --to <freeze>` in qntx/ui. It lists every social commit since the seed touching `packages/ui`, maps each changed path through the classification (§16, committed as `tools/seed-map.json`) to its qntx/ui path or to `social`, and writes a Markdown report with per-commit patches rewritten to qntx/ui paths. Port the `ui` hunks to qntx/ui in one PR (with tests and baselines), release, and repeat until the report is empty from the last ported commit to the freeze.
2. Meowl tokens: in social, `packages/social-ui/tokens/meowl.ts` = `extendTokens(core, { colors: { paper, like, likeTint, repost, repostTint, zap, zapRing, zapTint, chatDim, chatFill, walletCard*, pill* }, wide: { paper, chatFill }, typography: { menu-display, menu-page, chat, chat-emoji-*, article-* }, nativeTypography: { post, post-lg }, radii: { tile-ring, chat, menu }, sizes: { navExpanded, …, auth }, zIndex: { menuLayer } })` with values copied from the seed's `tokens.ts`; a script emits `social-ui/generated/{web,native}.css` and `meowl.gen.ts` with `scope: "extension"`; social's contrast test asserts `contrastViolations` is empty; `check-generated` registers the outputs.
3. Slim package: rename `packages/ui` to `packages/social-ui` (`@meowl/social-ui`), keeping only the modules classified `social` (emoji, reactions, feed panel/title, zap glyph, gradient ring, brand mark, spinner mouth if D1 picks option A, generated art and grain, block row/tile, card menu rows, `open-nostr-uri`, the `zap`/`relay`/`x-logo` glyphs, USDC/Base logos as `LogoData`, `PillButton`, the Meowl tokens). It depends on `@qntx/ui` and keeps the platform-split source model. Rejected: folding into `packages/features`, which would mix primitives with screens and break ADR-004's rule that features compose primitives from a UI package.
4. Codemod: a script maps each import of `@meowl/ui` by export name to `@qntx/ui` or `@meowl/social-ui` (from the two barrels) across features (856 sites), web (70), mobile (65), desktop (1), then applies §7.9 (Avatar `fallback`, `LogoData`, `PillButton`, glyph imports, `og` mapping, `--meowl-*` to `--qntx-*` in app CSS). `@meowl/ui/testing/*` becomes `@qntx/ui/testing/*` in `tools/jest/native.config.cjs`; `@meowl/ui/gallery` becomes `@qntx/ui/gallery`.
5. Apps: web `app.css` becomes `@import "@qntx/ui/web.css"; @import "@meowl/social-ui/web.css";` with `@source` for features and social-ui only; mobile `global.css` likewise with `native.css`. A `UiStringsProvider` at each app root gets Lingui-translated strings and the active locale.
6. Social tools: `check-boundaries` tags (`@qntx/ui` allowed where `@meowl/ui` was), `check-classnames` platform entries, `check-gallery`/`gen-gallery` for social-ui, `check-compiled-output` `FILES` (drop `packages/ui`), `gen-icons` for the three glyphs, `generated.ts`, `gen-licenses` (USDC/Base manifests move to social-ui), `check-versions` (exact `@qntx/ui` pin).
7. Gates social must pass: `bun run g:check` (static checks, typecheck, tests, web bundle), the web visual suite (`bun apps/web/scripts/visual.ts`) where every baseline diff is either zero or listed with its cause from §7.9, and `bun run e2e:native` on iOS and Android.

Local development loop (no publishing): in qntx/ui, `bun run dev` (`vp pack --watch` in both packages); in social, `bun link` both packages from the qntx/ui checkout. Vite follows the symlink; Metro needs the linked real path in `watchFolders`, which social's `metro.config.js` adds when `node_modules/@qntx/ui` resolves outside the repo. Before merging a social change that depends on unreleased qntx/ui work, install the `bun pm pack` tarballs instead of links, which is exactly what consumers get.

## 18. Adoption plan for other consumers

These repositories are not changed in Phase A.

- q (`qntx-labs/q`, Vite React, Tailwind 4.3.3): adopt `@qntx/ui/web.css` and the primitives (Text, View, Pressable, Button, Sheet, Dialog, Toast) first, since the pet scene itself is custom drawing; bump Tailwind to 4.3.5 to meet the peer floor.
- poker (`qntx-labs/poker`, Vite React, Tailwind 4.3.3, wagmi/viem): adopt the full library including the crypto-generic components (AddressText, Amount, AssetMark, NetworkMark, QrCode, NumericKeypad), which match its wallet and table flows; same Tailwind bump.
- bot (qntx/bot, Tauri desktop, React 19.3.1, no Tailwind): adopt `@qntx/ui-tokens/variables.css` first to align colours and type without a styling migration, then add Tailwind 4 and `@qntx/ui/web.css` to use components; Tauri's webview takes the web tree.
- docs.qntx.org (Next.js 16.4.3, fumadocs on Base UI, Tailwind 4.3.3): tokens only first, mapping fumadocs' CSS variables onto `--qntx-*` from `@qntx/ui-tokens/tailwind.css`; components later for interactive examples in client components.
- qntx.org (Astro 7.3.8, Tailwind 4.3.3, no React): tokens only, `@import "@qntx/ui-tokens/tailwind.css"` after `@import "tailwindcss"` (fixture c is this setup).

## 19. Rejected alternatives

- `ui-contract` + `ui-web` + `ui-native` packages: rejected by ADR-003/004; one prop contract per primitive is only cheap when both implementations sit side by side, and the dual compiled trees already give web-only consumers a DOM-only install.
- Shipping source (as `@meowl/ui` does): forces every consumer to configure `resolve.extensions`, the React Compiler and TypeScript `moduleSuffixes`; Metro would skip the compiler for `node_modules`.
- react-native-web for the web tree: rejected by ADR-004 (web semantics, bundle size).
- One bundled file per tree: defeats tree-shaking by module and, for native, Metro's platform resolution of `.ios`/`.android` files.
- `.mjs` for the native tree: depends on `mjs` being in the consumer's Metro `sourceExts`.
- Per-file native declarations: extensionless specifiers need consumer `moduleSuffixes`.
- A third icons package: §8.
- DTCG + Style Dictionary/Terrazzo: §6.1.
- Independent versions: §14.

## 20. Decisions needed

- D1 Spinner glyph (Meowl). `Spinner` draws the Meowl brand mark (`spinner-mouth.ts`: "The brand mark geometry: a two-hump cat mouth"), with a per-session variant. Decision 3 keeps the Meowl brand mark in social, and decision 8 forbids redesign. Option A (recommended): `@qntx/ui` `Spinner` keeps its API, sizes and timing with a neutral arc glyph; the mouth moves to social as the default loader Meowl renders where it renders `Spinner` today; `Button`'s loading state shows the neutral arc in every product, which is a visible change in Meowl's loading buttons. Option B: keep the mouth in `@qntx/ui` as the org spinner.
- D2 Product classes in the class merger (Meowl). Decision 4 allows one strings provider and "no other global configuration", but `cn` inside `@qntx/ui` components must know product token names (§7.7). Option A (recommended): the one provider becomes `UiProvider({ strings, locale, classes })`, where `classes` is the class-group registry `emitModule` generates for the product's extension, and components merge with `useCn()`; still one provider, typed, no module state. Option B: a module-level `extendClassMerge(registry)` called once at app start. Option C: no product awareness; Meowl avoids passing extension classes into `@qntx/ui` components (not enforceable, silent bugs).
- D3 Peer ranges (Meowl). The brief says "pin exactly the versions social uses". Exact peer pins (`react` 19.3.0) would conflict with q, poker, bot and docs on 19.3.1. Proposed: dependencies and dev dependencies pinned exactly; peers as `^19.3.0` for `react`/`react-dom`, `^4.3.5` for `tailwindcss`, and `~<seed version>` for native peers.
- D4 Commit hooks (Meowl). qntx/wallet uses vite-plus hooks (`vp config`, `.vite-hooks`, `staged`) with no lefthook; social uses lefthook 2.2.2. Proposed: vite-plus hooks, as the org's library convention, with no extra dependency.
- Owner: confirm relicensing the seed from AGPL-3.0-only to `MIT OR Apache-2.0` (§9.3).
- Owner: repository visibility. npm OIDC provenance through qntx/workflows requires a public repository (§14). The repository is prepared for that: no secrets (`check-secrets`), licences and notices complete, no Meowl-internal documents (design prose links to <https://github.com/qntx/handbook>, which is private, so public readers will not be able to open those links).

## 21. Risks

- Uniwind with classes from `node_modules`: supported per the Uniwind monorepo guide and used by published libraries (HeroUI Native), but not yet proven with an `@source` declared inside an imported package stylesheet. Fixture d decides; the fallback is one documented `@source` line in the consumer's entry.
- Worklets after precompilation: guarded by `check-worklets` (§7.3); runtime proof needs a device run, which is Phase B's `e2e:native`.
- Visual parity: the qntx/ui gallery frame is a port of social's; residual differences are reported by `compare-baselines` rather than hidden by re-baselining.
- TypeScript 7 declaration emit through tsdown is marked experimental by tsdown ("TypeScript 7.0 does not yet have a stable API"); the spike emitted correct declarations, and API Extractor plus attw would catch a regression.
- Time: the port covers about 190 modules with tests and specimens; layers land in the order of the brief so each layer is a working product.

## 22. References (accessed 2026-12-13)

- qntx/social at `be3d35e3`: `packages/ui`, `tools/check-*.ts`, `tools/gen-*.ts`, `tools/jest/native.config.cjs`, `tools/vitest/base.ts`, `apps/web/vite.config.ts`, `apps/web/babel-options.ts`, `apps/web/scripts/visual.ts`, `apps/mobile/metro.config.js`
- qntx/wallet `main`: `package.json`, `packages/*/package.json`, `vite.config.ts`, `bump.config.ts`, `scripts/check-api.ts`, `scripts/check-dist-deps.ts`, `.github/workflows/publish-npm.yml`
- qntx/handbook `architecture/decisions.mdx` (ADR-003, ADR-004, ADR-005, ADR-006)
- vite-plus 1.8.0 docs (`node_modules/vite-plus/docs/guide/pack.md`, `config/pack.md`) and tsdown 0.23.4 option types; <https://tsdown.dev/options/config-file>
- Metro configuration, `unstable_conditionNames` and `unstable_conditionsByPlatform`: <https://metrobundler.dev/docs/configuration/>
- React Native package exports: <https://reactnative.dev/blog/2023/06/21/package-exports-support>
- Uniwind monorepos and `@source`: <https://docs.uniwind.dev/monorepos>; FAQ and UI kits (HeroUI Native): <https://docs.uniwind.dev/faq>
- react-native-builder-bob ESM and platform files: <https://callstack.github.io/react-native-builder-bob/esm>
- Design Tokens Community Group 2025.10: <https://www.w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/>
- Circle brand kit: <https://www.circle.com/brand>; Base core identifiers: <https://base.org/brand/core-identifiers>; Ethereum terms: <https://ethereum.org/terms-of-use/>; cryptocurrency-icons: <https://github.com/spothq/cryptocurrency-icons>; Solar Icons: <https://github.com/480-Design/Solar-Icon-Set>
