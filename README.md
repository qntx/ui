# qntx/ui

The qntx design system: one token source and one React component library for every qntx front end
— web (Vite, Next.js, Tauri), React Native (Expo) and token-only sites (Astro).

| Package           | What it is                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@qntx/ui-tokens` | Typed design tokens, the Tailwind v4 and Uniwind stylesheets generated from them, and the generator products use to add their own tokens. No runtime dependencies. |
| `@qntx/ui`        | Universal React components: a DOM build for web bundlers and a React Native build for Metro, from one source, compiled with the React Compiler.                    |

## Web apps: Vite and Tauri

Install the library and Tailwind v4. `react` and `react-dom` 19.3.0 or compatible are peer
dependencies of the app itself.

```sh
bun add @qntx/ui @qntx/ui-tokens tailwindcss
bun add -D @tailwindcss/vite
```

Use the Tailwind Vite plugin and import the package stylesheet after `tailwindcss` — exactly two
imports, with no consumer-written `@source`:

```css
@import "tailwindcss";
@import "@qntx/ui/web.css";
```

```tsx
import { useState } from "react";

import { Button, TextField, UiProvider, View } from "@qntx/ui";

export function App() {
  const [value, setValue] = useState("");
  return (
    <UiProvider>
      <View className="gap-4 p-6">
        <Button label="Continue" variant="secondary" />
        <TextField value={value} onChangeText={setValue} label="Name" />
      </View>
    </UiProvider>
  );
}
```

The same component and stylesheet form applies to a Tauri app built on Vite. The browser build
has no React Native, Expo or Uniwind install requirement.

## Next.js App Router

Install the PostCSS integration:

```sh
bun add @qntx/ui @qntx/ui-tokens tailwindcss @tailwindcss/postcss postcss
```

```js
// postcss.config.mjs
export default {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};
```

The root layout is a server component and imports the global stylesheet, again with
`tailwindcss` first:

```css
/* app/globals.css */
@import "tailwindcss";
@import "@qntx/ui/web.css";
```

```jsx
// app/layout.jsx
import "./globals.css";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

Server components can import components directly from `@qntx/ui`; no consumer-written client
wrapper is needed. The published web modules carry their own `"use client"` boundary, while pure
exports remain callable on the server:

```jsx
// app/page.jsx
import { Button, formatCount, Text } from "@qntx/ui";

export default function Page() {
  const count = formatCount(123_456, "en");
  return (
    <main>
      <Button label="Next consumer button" variant="secondary" />
      <Text>Rendered by the qntx Text component</Text>
      <p>Formatted count: {count}</p>
    </main>
  );
}
```

Props crossing the server/client boundary still follow React Server Component serialization
rules; pass event handlers from client components as usual.

## Expo / React Native

In an Expo SDK 58 app, install the library and every native peer in one command:

```sh
npx expo install @qntx/ui @qntx/ui-tokens @expo/ui @lodev09/react-native-true-sheet @react-native-masked-view/masked-view expo-audio expo-blur expo-glass-effect expo-haptics expo-image expo-linear-gradient expo-video expo-web-browser react-native-gesture-handler react-native-keyboard-controller react-native-reanimated react-native-safe-area-context react-native-screens react-native-svg react-native-worklets react-native-zoom-toolkit tailwindcss uniwind
```

Configure Metro for Uniwind:

```js
// metro.config.cjs
const { getDefaultConfig } = require("expo/metro-config");
const { withUniwindConfig } = require("uniwind/metro");

const config = getDefaultConfig(__dirname);

module.exports = withUniwindConfig(config, {
  cssEntryFile: "./global.css",
  dtsFile: "./uniwind-types.d.ts",
});
```

The Uniwind entry has exactly three imports:

```css
/* global.css */
@import "tailwindcss";
@import "uniwind";
@import "@qntx/ui/native.css";
```

Import `global.css` once as the first import of the app entry (usually `index.ts`). `tsconfig.json`
extends `expo/tsconfig.base`; with TypeScript 7, add a `css.d.ts` containing `declare module "*.css";`
to type that side-effect import. Components use the same root barrel as web; Metro's
`react-native` condition resolves the native tree and platform files such as
`context-menu.ios.js` and `context-menu.android.js`:

```tsx
import { Button, Sheet, Text, UiProvider, View } from "@qntx/ui";

export function App() {
  return (
    <UiProvider>
      <View className="flex-1 items-center justify-center gap-4 p-6">
        <Text>Expo app</Text>
        <Button label="Continue" onPress={() => undefined} />
      </View>
    </UiProvider>
  );
}
```

### Jest with jest-expo

This is the exact configuration shape proven by the packed-tarball Expo fixture. The `.mjs`
transform entry is required because `@qntx/ui-tokens` publishes native ESM.

```js
// jest.config.cjs
const jestPreset = require("jest-expo/jest-preset");

const [babelJestPath, babelOptions] = jestPreset.transform[String.raw`\.[jt]sx?$`];

/** @type {import("jest").Config} */
module.exports = {
  preset: "jest-expo",
  transform: {
    ...jestPreset.transform,
    [String.raw`\.mjs$`]: [babelJestPath, babelOptions],
  },
  setupFiles: ["react-native-gesture-handler/jestSetup"],
  transformIgnorePatterns: [
    "/node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|uniwind|@qntx/ui|react-native-.*|@lodev09/react-native-true-sheet|@react-native-masked-view/.*))",
  ],
  moduleNameMapper: {
    "^@lodev09/react-native-true-sheet$": "@lodev09/react-native-true-sheet/mock",
    "^react-native-keyboard-controller$": "react-native-keyboard-controller/jest",
    "^react-native-safe-area-context$": "react-native-safe-area-context/jest/mock",
    "^react-native-worklets$": "react-native-worklets/lib/module/mock.js",
    "^expo-audio$": require.resolve("@qntx/ui/testing/expo-media"),
    "^expo-video$": require.resolve("@qntx/ui/testing/expo-media"),
    "^@expo/ui/swift-ui$": require.resolve("@qntx/ui/testing/expo-ui-swift"),
    "^@expo/ui/swift-ui/modifiers$": require.resolve("@qntx/ui/testing/expo-ui-swift-modifiers"),
    "^@expo/ui/jetpack-compose$": require.resolve("@qntx/ui/testing/expo-ui-jetpack"),
    "^@react-native-masked-view/masked-view$": require.resolve("@qntx/ui/testing/masked-view"),
    "^react-native-screens/experimental$": require.resolve("@qntx/ui/testing/react-native-screens"),
    "^uniwind$": require.resolve("@qntx/ui/testing/uniwind"),
  },
};
```

## UiProvider

Every component works without a provider. Add one at the app root to supply translated strings,
the locale used by dates/lists/counts, a product token-class registry generated by
`@qntx/ui-tokens/build`, or a product spinner glyph:

```tsx
import { UiProvider } from "@qntx/ui";

import { classes } from "./generated/product-tokens";
import { ProductSpinner } from "./ProductSpinner";

export function Root({ children }: { children: React.ReactNode }) {
  return (
    <UiProvider
      strings={{ close: "Close", retry: "Try again" }}
      locale="en"
      classes={classes}
      spinner={ProductSpinner}
    >
      {children}
    </UiProvider>
  );
}
```

Missing string keys keep their English defaults; without `classes` only the core token classes
participate in class merging; without `spinner` the neutral qntx arc is used.

## Tokens only (Astro, Next.js, any Tailwind v4 site)

```sh
bun add @qntx/ui-tokens tailwindcss
```

For Astro, use the Tailwind Vite plugin:

```js
// astro.config.mjs
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
  },
});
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
