# qntx/ui

The qntx design system: one token source and one React component library for every qntx front end
— web (Vite, Next.js, Tauri), React Native (Expo) and token-only sites (Astro).

| Package           | What it is                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@qntx/ui-tokens` | Typed design tokens, the Tailwind v4 and Uniwind stylesheets generated from them, and the generator products use to add their own tokens. No runtime dependencies. |
| `@qntx/ui`        | Universal React components: a DOM build for web bundlers and a React Native build for Metro, from one source, compiled with the React Compiler.                    |

## Tokens only (Astro, Next.js, any Tailwind v4 site)

```sh
bun add @qntx/ui-tokens tailwindcss
```

```css
@import "tailwindcss";
@import "@qntx/ui-tokens/tailwind.css";
```

Classes such as `bg-surface`, `text-ink`, `text-body` and `rounded-card` then resolve to the qntx
tokens in light (`:root`, `[data-theme="light"]`) and dark (`[data-theme="dark"]`). Typed values
are importable from JavaScript: `import { colors, breakpoints, motion } from "@qntx/ui-tokens"`.

A product adds its own roles with the generator in `@qntx/ui-tokens/build` (`extendTokens`,
`emitTailwindCss(tokens, "extension")`, `emitUniwindCss`, `emitModule`, `contrastViolations`) and
imports its generated stylesheet after the core one.

Design rules are written in <https://github.com/qntx/handbook>. The component catalogue is the
gallery (`apps/gallery`). The design of this repository is `docs/rfc/0001-design-system.md`.

## Licence

`MIT OR Apache-2.0`. Third-party material: `THIRD_PARTY_NOTICES.md`.
