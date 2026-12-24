# Changelog

Both packages, `@qntx/ui-tokens` and `@qntx/ui`, share one version.

## [Unreleased]

- Button and its existing types are available from `@qntx/ui/button` on web and native.

- Breaking change to `@qntx/ui-tokens` and its generator. Select Meowl or QNTX with
  `colors[brand][theme][role]` and `radii[brand]`. Use semantic roles in contrast pairs.
  Accents and shadows belong to brands. Class metadata, breakpoints and icon geometry are
  private to `@qntx/ui`. See [Tokens](docs/tokens.mdx) for the new API and utility names.
- Register `qntx-light` and `qntx-dark` in Expo Metro. Meowl remains the default.
- Add `brand` to `ThemeSync` and `ScopedTheme`. Root themes default to Meowl, scopes inherit the
  nearest brand, web document metadata follows the resolved pair, and native uses the registered
  Uniwind pair for QNTX.
- Emit metric-adjusted Inter and Geist Mono fallback faces in the web token stylesheet. The gallery
  bundles the Latin variable QNTX faces and accepts `?brand=meowl` or `?brand=qntx`.

## [0.1.0] - 2026-12-21

- Initial design system, ported from `@meowl/ui` (qntx/social `be3d35e3`); see `docs/rfc/0001-design-system.md`.
- Add tag-triggered npm publishing for `@qntx/ui-tokens` and `@qntx/ui` with lockstep internal
  dependency synchronization.
