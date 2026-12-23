# Changelog

Both packages, `@qntx/ui-tokens` and `@qntx/ui`, share one version.

## [Unreleased]

- Breaking change to `@qntx/ui-tokens` and its generator. Select Meowl or QNTX with
  `colors[brand][theme][role]` and `radii[brand]`. Use semantic roles in contrast pairs.
  Accents and shadows belong to brands. Class metadata, breakpoints and icon geometry are
  private to `@qntx/ui`. See [Tokens](docs/tokens.mdx) for the new API and utility names.
- Register `qntx-light` and `qntx-dark` in Expo Metro. Meowl remains the default.

## [0.1.0] - 2026-12-21

- Initial design system, ported from `@meowl/ui` (qntx/social `be3d35e3`); see `docs/rfc/0001-design-system.md`.
- Add tag-triggered npm publishing for `@qntx/ui-tokens` and `@qntx/ui` with lockstep internal
  dependency synchronization.
