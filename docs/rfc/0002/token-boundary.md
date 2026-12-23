# RFC 0002, appendix E: the `@qntx/ui-tokens` boundary

- Status: accepted
- Author: QuantX
- Date: 2026-12-19
- Baseline: qntx/social `origin/main` `bd88b113663f9f5c1317d81c55515b7935742ffb` and qntx/ui `origin/main` `ba272338a71c2e00289b05e96837c74ca49fab1a` (after #16)

This appendix records ruling D4: the token boundary follows the measured reality, not the RFC's narrower framing; ui-tokens exports what consumers actually import. It was re-measured on social `origin/main` `05bd71fad` (2026-12-19 15:44 +0800); the output was identical to `bd88b11` line for line, so every table below holds at that commit. Method: `git grep` and `git show` only, with no checkout touched.

## E.1 What the old frame said and why it is replaced

RFC 0001 §7.9 and its migration table (line 368: "`fontScale`, `motion`, `sizes` re-exported from `@meowl/ui` → imported from `@qntx/ui-tokens`") described the token boundary as three values. RFC 0002 §6 describes the package by its contents ("typed token source … outputs") and never states which of them a consumer may import. The cutover plan (§3.1, measured on social `a184d449` before the cutover) found the real surface was wider. This appendix replaces both statements with one rule and one measured list.

Rule: **the public surface of `@qntx/ui-tokens` is the set of names a consumer imports, measured, plus the extension API products need to add their own tokens, plus the CSS contract. Nothing else is exported. A new export enters only with a named consumer.**

## E.2 Measured consumption (outside the library)

Every import of `@qntx/ui-tokens` in social (45 files). "Members" lists the property paths read at the sites.

| Specifier | Name                                              | Sites (files) | Areas                              | Members read                                                                         | Why the consumer needs a value and not a class                                                                                                                                                              |
| --------- | ------------------------------------------------- | ------------- | ---------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.`       | `fontScale`                                       | 15 (15)       | features 8, social-ui 7            | `chrome`, `display`, `content`                                                       | Dynamic Type caps passed to `maxFontSizeMultiplier` on native `Text`/`TextInput`                                                                                                                            |
| `.`       | `motion`                                          | 7 (7)         | features 6, mobile 1               | `duration.base`, `spring.soft`, `spring.snappy.{stiffness,damping}`                  | Reanimated `withTiming`/`withSpring` parameters                                                                                                                                                             |
| `.`       | `colors`                                          | 5 (5)         | web 4, desktop 1                   | `colors[theme].{surface,line,ink}`, `colors[theme].base`, `colors.{light,dark}.card` | Paint before CSS exists: `apps/web/boot-tokens.ts` (index.html boot rules), `apps/web/vite.config.ts`, the Electron main process `BrowserWindow.backgroundColor` (`apps/desktop/src/main/index.ts:148,263`) |
| `.`       | `radii`                                           | 4 (4)         | web e2e 2, features 1, social-ui 1 | `sheet` ×3, `xl`, `card`                                                             | Native APIs that take numbers (true-sheet `cornerRadius`), e2e computed-style assertions                                                                                                                    |
| `.`       | `sizes`                                           | 4 (4)         | features                           | `header`, `nativeHeader`, `tab`                                                      | Scroll offsets and list insets computed in JS                                                                                                                                                               |
| `.`       | `typography`                                      | 4 (4)         | features 3, social-ui test 1       | whole map (dev text-scale specimen), `body.lineHeight`                               | Collapsed-height math (`collapsible-body.tsx:27`), a specimen listing every role                                                                                                                            |
| `.`       | `themeNames`                                      | 2 (2)         | web                                | iteration                                                                            | Emitting one boot rule per theme                                                                                                                                                                            |
| `.`       | `cornerRadiusFactor`                              | 1 (1)         | web e2e                            | value                                                                                | Asserting the continuous-corner radius in `settings.spec.ts`                                                                                                                                                |
| `./build` | `core`, `extendTokens`                            | 1 each        | social-ui `tokens/meowl.ts`        | —                                                                                    | The Meowl extension (`colors`, `wide`, `typography`, `nativeTypography`, `radii`, `sizes`, `zIndex` keys)                                                                                                   |
| `./build` | `emitTailwindCss`, `emitUniwindCss`, `emitModule` | 1 each        | social-ui `scripts/gen-tokens.ts`  | —                                                                                    | Generating the extension CSS and class registry                                                                                                                                                             |
| `./build` | `classPolicy`                                     | 1             | `tools/class-policy.ts`            | —                                                                                    | The product class check                                                                                                                                                                                     |

CSS contract used by hand-written social code: `--qntx-base`, `--qntx-accent` (web app CSS), `--qntx-text-scale` and the 20 extension variables `--qntx-<extension key>` in the generated social-ui stylesheet. The utility class names (`bg-surface`, `text-ink`, `rounded-card` …) are the largest surface and are already enforced name by name through `classPolicy`; they are public API by the same rule.

Difference from the D4 wording (measured on `a184d449`, before the cutover): `nativeTypography` has **no** direct value import at `bd88b11`; it is used only as a key of the extension schema (`extendTokens(core, { nativeTypography: … })`), so it belongs to the extension API, not to the value exports. `fontScale`, `motion` and `sizes` (the old frame) are confirmed and stay.

Consumers other than social: qntx/ui's own fixtures import `colors` and `@qntx/ui-tokens/tailwind.css` (`tests/consumer`), `docs/tokens.mdx` shows `breakpoints`, `colors`, `motion`; qntx.org, docs.qntx.org and wallet import nothing from `@qntx/ui*` (git grep on each `origin/main`, 0 files).

## E.3 Exported today but consumed by nobody outside the library

| Export                                                                                                     | Only user                                  | v2 disposition                                                                         |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------- |
| `accents`                                                                                                  | `packages/ui` (ThemeSync)                  | Internal; replaced by the brand dimension. Products pick a brand, not an accent table. |
| `breakpoints`                                                                                              | `packages/ui` (`useBreakpoint`), docs page | Internal; consumers use `useBreakpoint` and the `sm:`… variants.                       |
| `classes`, `ClassRegistry`                                                                                 | `packages/ui`                              | Internal; a product passes its own registry from `emitModule`.                         |
| `iconButton`                                                                                               | `packages/ui`                              | Internal; becomes component tokens (`h-icon-button-md` …).                             |
| `shadows`, `zIndex`, `textScales`, `fontWeights`, `cornerShapeK`                                           | nobody                                     | Internal (CSS variables and utilities only).                                           |
| `nativeTypography` (value)                                                                                 | nobody                                     | Internal value; the extension key stays (E.2).                                         |
| `./build`: `contrastRatio`, `deriveContrast`, `resolveThemeColors`, `textColorCollisions`, `classRegistry` | `packages/ui` or nobody                    | Internal to the generator, except `contrastViolations` (E.5).                          |

## E.4 The v2 boundary

The three tiers of D1 map to three different exposures. Primitive scales are an authoring input, never a consumer surface; roles are the consumer vocabulary; component tokens are exposed as utilities and, where a measured consumer needs a number, as values.

| Tier                                             | CSS variables (`--qntx-*`, D8)                         | Utilities                                           | Typed value export                                        | Example                                  |
| ------------------------------------------------ | ------------------------------------------------------ | --------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------- |
| Primitive scales (`mono.1`…`mono.12`, `red.9` …) | emitted for the role layer only, not documented as API | none (the class check rejects them, D1)             | none                                                      | —                                        |
| Semantic roles (typed `ColorRole` union)         | public                                                 | public (`bg-canvas`, `text-ink`)                    | `colors[brand][theme][role]`                              | boot paint, Electron window background   |
| Component and pattern tokens                     | public                                                 | public (`h-control-md`, `rounded-surface`)          | only the measured groups: `radii`, `sizes`                | true-sheet corner radius, scroll offsets |
| Foundation values (not colour)                   | public where CSS needs them                            | public (`text-body`, motion utilities per RFC 0003) | `typography`, `fontScale`, `motion`, `cornerRadiusFactor` | Reanimated springs, Dynamic Type caps    |
| Dimension names                                  | —                                                      | —                                                   | `themeNames`, `brandNames`, `densityNames`                | one boot rule per theme × brand          |

Value exports of `@qntx/ui-tokens` (`.`) in v2, complete: `themeNames`, `brandNames`, `densityNames`, `colors`, `radii`, `sizes`, `typography`, `fontScale`, `motion`, `cornerRadiusFactor`, and the types `ThemeName`, `BrandName`, `DensityName`, `ColorRole`. Shapes change with v2 (brand becomes a key level: `colors.qntx.light['bg.surface']`); names do not. The CSS exports stay `./tailwind.css` and `./uniwind.css`.

Extension API (`./build`), complete: `core`, `extendTokens` (schema keys `colors`, `wide`, `typography`, `nativeTypography`, `radii`, `sizes`, `zIndex`, plus the v2 `brand` entry point that declares a brand from a neutral hue, an accent hue and radius and material settings), `emitTailwindCss`, `emitUniwindCss`, `emitModule`, `classPolicy`, `contrastViolations`, and the schema types.

`brandNames` and `densityNames` are the only names added without a measured site: they are the v2 replacements of `themeNames`' role for the two new dimensions, and the boot script cannot emit per-brand rules without them. They enter with their consumer (social's boot script) in the tokens wave.

## E.5 Findings the boundary exposes

1. Social has no contrast gate over its extension. RFC 0001 §17 step 2 required "social's contrast test asserts `contrastViolations` is empty"; at `bd88b11` no social file imports `contrastViolations` (git grep: 0). The tokens wave adds the test in social and keeps `contrastViolations` public for it.
2. `@qntx/ui-tokens` has 18 value exports; 8 have an outside consumer. Ten exports become internal in v2 (E.3); no compatibility re-export (AGENTS.md).
3. Two non-CSS consumers read colours before any stylesheet loads (web boot, Electron main). Any brand or theme change must keep `colors` resolvable in plain JS; this is why `colors` stays a value export even though components use roles only through classes.

## E.6 Gates that keep the boundary true

- The API Extractor report `packages/ui-tokens/api/index.api.md` is the boundary. A pull request that adds a value export names its consumer (repository, file) in the pull request body; review rejects an export without one.
- A test in qntx/ui lists the value exports and fails when the list differs from E.4 (the list is data in the test, so a change is one reviewed diff).
- Social's `check-boundaries` rejects deep imports (`@qntx/ui-tokens/dist/*`, `@qntx/ui-tokens/src/*`); the class check (`classPolicy`) rejects primitive-scale utilities and arbitrary values.
- The measurement script is re-run at the end of each rebuild wave; a value export with zero consumers for two waves is removed.

## E.7 Text for the RFC amendment

Replace in RFC 0002 §6, row `@qntx/ui-tokens`, column Contents: "Typed token source (scales, roles, component tokens, dimensions) and generator; public surface per appendix E: role colours, radii, sizes, typography, font scale, motion and dimension names as typed values, the extension API, `tailwind.css`, `uniwind.css`, DTCG export".

Add to RFC 0002 §13 Replaced: "the RFC 0001 §7.9 token boundary (`fontScale`, `motion`, `sizes`) by the measured boundary of appendix E".
