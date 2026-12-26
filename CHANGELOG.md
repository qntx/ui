# Changelog

Both packages, `@qntx/ui-tokens` and `@qntx/ui`, share one version.

## [Unreleased]

- Button and its existing types are available from `@qntx/ui/button` on web and native.

- Breaking change to `@qntx/ui-tokens` and `@qntx/ui`: the built-in Meowl and QNTX themes,
  `BrandName`, brand props, `data-brand` and the `qntx-light`/`qntx-dark` Uniwind names are removed.
  The default is one neutral theme with `light` and `dark`; runtime colours are platform-first
  (`colors.web.light[role]`, `colors.native.dark[role]`) and radii are flat (`radii.card`).
- Products supply one complete build-time theme with `extendTokens(core, { theme, ...extra })` and
  pass the generated module to `UiProvider`/`ThemeSync`; see [Tokens](docs/tokens.mdx).
  `ThemeSync` validates the saved accent against that theme and an unknown accent uses its primary.

## [0.1.0] - 2026-12-21

- Initial design system, ported from `@meowl/ui` (qntx/social `be3d35e3`); see `docs/rfc/0001-design-system.md`.
- Add tag-triggered npm publishing for `@qntx/ui-tokens` and `@qntx/ui` with lockstep internal
  dependency synchronization.
