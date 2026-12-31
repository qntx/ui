# Changelog

Both packages, `@qntx/ui-tokens` and `@qntx/ui`, share one version.

## [Unreleased]

## [0.2.0-next.3] - 2027-01-01

- Split per-accent solid fills (`accent.solid` / `--qntx-accent-solid`, verified `>= 4.5:1`
  against `accent.contrast`) from foreground text and icons (`accent.fg` / `--qntx-accent-fg`,
  verified `>= 4.5:1` against narrow web, wide web, and native `bg.surface`) across web CSS,
  native Uniwind CSS, and JS exports (`resolveAccentTokens`), with OKLCH `deriveAccentFg`
  auto-derivation and structured `{ solid, fg?, contrast? }` accent specs.
- Make `Card`, `SettingsSection`, and `SettingsSectionSlice` borderless by default per RFC 0008
  while preserving internal row dividers, `prefers-contrast: more` edges, and an opt-in
  `outlined` prop.

## [0.2.0-next.2] - 2027-01-01

- Add `@qntx/ui/emoji` (`Emoji`, `EmojiImage`, `EmojiAlt`, `EmojiText`, `EmojiAssetsProvider`,
  `useEmojiAssets`, `useEmojiResolution`) and `@qntx/ui/emoji-picker` (`EmojiPicker`,
  `createUnicodeEmojiSource`) as dedicated subpaths backed by optional peer `@qntx/ui-emoji`,
  keeping the root `@qntx/ui` barrel isolated and `@qntx/ui-emoji` React-free with zero runtime
  dependencies.

## [0.2.0-next.1] - 2026-12-31

- **Breaking:** Remove wallet views, coin logos, `uqr`, and `openLightning` from `@qntx/ui`:
  `AddressText`, `Amount`, `AssetMark`, `NetworkMark`, `NumericKeypad`, `QrCode`, `openLightning`,
  `LogoData`, and `assetLogos`. Remove `amountHidden`, `decimalPoint`, and `delete` from
  `UiStrings`. Remove `defaultStrings` and require a complete `strings: UiStrings` prop on
  `UiProvider`; `useUiStrings()` now throws when called outside `UiProvider`.
- Supply net bottom clearance with `ScrollInset` and register outer scrollers through
  `ScrollRegistrationContext`. On native, use `ScrollDefaultsContext` for header offsets and drag
  handlers and `GestureBoundary` for competing pan and pager gestures. Lists and scroll views no
  longer infer tab-bar clearance or drive shell chrome. Overlays isolate these inputs. Cancelled
  scrubs no longer commit. See [Configuration](docs/configuration.mdx#scroll-clearance-and-gestures).

## [0.2.0-next.0] - 2026-12-28

- Button and its existing types are available from `@qntx/ui/button` on web and native.
- **Breaking:** `@qntx/ui-tokens` and `@qntx/ui` now default to one neutral theme with `light` and
  `dark` appearances. Read colours by platform and role: replace `colors.light.base` with
  `colors.web.light["bg.canvas"]` or `colors.native.light["bg.canvas"]`. Radii stay flat (`radii.card`).
- On native, pass `useTokenColor` a built-in colour class such as `"bg-base"` instead of an
  arbitrary string. Read custom roles from the generated module's `colors.native` table.
- For a product theme, call `extendTokens(core, { theme, ...extra })` with a complete theme at build
  time. Move top-level `accents` and `shadows` into `theme`. Use `emitModule(tokens, "extension")`
  to include `classes`. Regenerate both stylesheets in `"extension"` mode and import each after its
  platform's core sheet. Pass the module's `classes` to `UiProvider` and the module itself to
  `ThemeSync` as `tokens`. See [Tokens](docs/tokens.mdx).
- `@qntx/ui-tokens` no longer exports `classes` or `ClassRegistry`. Import the type from
  `@qntx/ui-tokens/build`. Replace runtime imports of `shadows` with `core.theme.shadows` at build
  time and read `cornerShapeK`, `fontWeights`, `iconButton`, `nativeTypography`, `textScales` and
  `zIndex` from `core`.
- Remove imports of `classRegistry`, `contrastRatio`, `deriveContrast`, `resolveThemeColors`,
  `ResolvedColors` and `textColorCollisions` from `@qntx/ui-tokens/build`.
- The default theme no longer includes `green`, `blue` or `graphite`. Define saved accent choices
  in `theme.accents`; `ThemeSync` uses the theme's primary for missing or unknown choices.
- If you used the unreleased Meowl and QNTX themes, remove `BrandName`, brand props and `data-brand`.
  Replace the Uniwind names `qntx-light` and `qntx-dark` with `light` and `dark`.

## [0.1.0] - 2026-12-21

- Initial design system, ported from `@meowl/ui` (qntx/social `be3d35e3`); see `docs/rfc/0001-design-system.md`.
- Add tag-triggered npm publishing for `@qntx/ui-tokens` and `@qntx/ui` with lockstep internal
  dependency synchronization.
