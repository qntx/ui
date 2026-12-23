# RFC 0004: emoji data, components and picker

- Status: accepted
- Author: QuantX
- Date: 2026-12-19
- Baseline: qntx/social `origin/main` `bd88b113663f9f5c1317d81c55515b7935742ffb` and qntx/ui `origin/main` `ba272338a71c2e00289b05e96837c74ca49fab1a`

The render primitives and the picker panel move into qntx/ui, the picker as an injection-style composition primitive with zero Lingui and zero nostr dependencies. Unicode data and the WebP assets become their own package so consumers can opt out of the asset weight. The nostr protocol layer never leaves social.

## 1. The three layers as they are today

Social has the emoji system in four places, not three. The owner's ground truth names three; the fourth is the render layer inside the thin product package, and it is the layer that moves to qntx/ui.

| Layer                        | Path                                            | Source files (no tests, specimens or generated files)                                                                                                                     | Depends on                                                                                          | Destination                                                           |
| ---------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Unicode data and assets      | `packages/emoji` (`@meowl/emoji`, private)      | 13 source files, 38 generated (`*.gen.ts`, 32 resolve shards), `data/emoji.json`, `data/manifest.json`, 1,574 WebP stills in `assets/160/` (4.85 MiB), 3 vendor manifests | nothing (no React, no React Native)                                                                 | **own package** (§3)                                                  |
| Render primitives and picker | `packages/ui/src/emoji` (`@meowl/social-ui`)    | 24                                                                                                                                                                        | `@qntx/ui`, `@meowl/emoji`, `expo-image`, `uniwind`, `@lingui/react` (picker and reaction bar only) | **qntx/ui** except the reaction views (§4)                            |
| Protocol domain              | `packages/core/src/emoji` (`@meowl/core/emoji`) | 11                                                                                                                                                                        | `@qntx/nostr/core`, session, relays, KV storage                                                     | **stays**, except three Unicode-only files that are not protocol (§5) |
| Product UI                   | `packages/features/src/emoji`                   | 28                                                                                                                                                                        | core, react, Lingui, social-ui                                                                      | **stays** (§6)                                                        |

Consumption of the render layer in social today (files outside `packages/ui/src/emoji` that name the export): `Emoji` 25, `EmojiText` 26 (features component), `CustomEmojiImage` 12, `EmojiPicker` 5, `ReactionChip` 5, `EmojiAlt` 4, `ReactionBar` 2, `EmojiImage` 1, `useEmojiResolution` 1.

## 2. Findings that shape the boundary

1. **The asset origin is hard-coded to Meowl's bucket.** `packages/emoji/src/resolution.ts` exports `EMOJI_CDN = "https://assets.meowl.xyz/emoji/1/"`; `resolve.ts` builds every still and animated URL from it; `tools/emoji-cdn.ts` uploads to the Cloudflare R2 bucket behind it with R2 credentials. A shared package cannot carry a product's origin. The origin becomes injected configuration (§3.3); the upload tool stays with the bucket owner (social).
2. **Web stills are served through a symlink.** `apps/web/public/emoji` is a git symlink to `../../../packages/emoji/assets`; `data.web.ts` returns `/emoji/160/<sha256>.webp`. From an npm package this becomes an explicit asset path the consumer serves (§3.3). Native stills are Metro `import`s in `bundled-native.gen.ts` (3,154 lines), which Metro resolves from `node_modules` unchanged.
3. **The catalog embeds two locales.** `EmojiEntry` has fixed `en` and `zh` fields (emojibase-data 18.0.0 `en` and `zh` compact files); `emojiLabel(entry, locale)` returns `zh` only for `"zh-Hans"`. Those are the two locales social ships; the package keeps them, keyed by locale tag, and the generator takes the locale list as input.
4. **`packages/core/src/emoji` is not all protocol.** `catalog.ts` (categories, labels, skin-tone variants), the Unicode half of `search.ts` (ranked search over labels and keywords) and the Unicode half of `only.ts` (`emojiOnlyText`, grapheme clustering of an emoji-only body) import only `@meowl/emoji`; none touches nostr, the session or storage. They are generic Unicode logic misplaced in the protocol package (§5).
5. **The picker is already data-driven.** `EmojiPicker` (`emoji-picker.tsx`, 508 lines) receives `sections`, `recent`, `results`, `sources`, `skinTone` and callbacks; it fetches nothing and knows no protocol. Its only product dependencies are five Lingui strings (`Recent`, `Search emoji`, `Skin tone`, `Emoji source`, `No emoji found`) and the `SkinTone` type from `@meowl/emoji`. Extraction is a conversion to qntx/ui's string injection and to the RFC 0002 §8 conventions, not a rewrite.
6. **Licences allow redistribution.** Fluent Emoji and Fluent Emoji Animated (Microsoft, MIT, pinned commits `1ffb34c` and `daa0365`) and emojibase-data 18.0.0 (MIT); notices go to the package's `THIRD_PARTY_NOTICES.md`.

## 3. The Unicode data package

### 3.1 Name and shape

Package `@qntx/ui-emoji`. React-free, React-Native-free, zero runtime dependencies, published in lockstep with the other qntx/ui packages. `@qntx/ui` lists it as an **optional peer** used only by the `@qntx/ui/emoji` and `@qntx/ui/emoji-picker` entry points, which are **not** re-exported from the root barrel. A consumer that never imports those entry points installs and bundles nothing from it. This is the same mechanism D3 verified for native peers (`peerDependenciesMeta` optional) and the same reason RFC 0002 §6 splits icons.

### 3.2 Extraction inventory (file and symbol level)

From `packages/emoji` (move whole; the package is already generic apart from §2.1):

| Source                                                                                    | Symbols                                                                                            | Change on the way                                                           |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `src/sequence.ts`                                                                         | `codePointsOf`, `normalizeSequence`, `skinToneOf`, `withSkinTone`, `glyphOf`, `SkinTone`           | none                                                                        |
| `src/ranges.ts`, `src/known.ts`, `src/known.gen.ts`, `src/qualified.gen.ts`               | `decodeRanges`, `inRanges`, `rangeSet`, `emojiGlyph`                                               | none                                                                        |
| `src/resolution.ts`                                                                       | `EmojiResolution`, `EmojiArt`, `EmojiAsset`, `EmojiStill`, `EMOJI_CDN`                             | `EMOJI_CDN` deleted; `EmojiAsset` carries `sha256` (and `bytes`), not `url` |
| `src/resolve.ts`, `src/shards/*.gen.ts`, `src/shard-*.gen.ts`, `src/shards-native.gen.ts` | `emojiLookup`, `resolveInShard`, `createEmojiResolver`, `ResolveShard`, `EmojiLookup`              | URL construction removed (§3.3)                                             |
| `src/data.types.ts`, `src/data.web.ts`, `src/data.native.ts`, `src/bundled-native.gen.ts` | `emojiResolution`, `loadEmojiResolution`, `subscribeEmojiResolutions`, `bundledEmoji`, `EmojiData` | web `bundledEmoji` returns the asset key, not a `/emoji/160/...` path       |
| `src/playback.ts`                                                                         | `createEmojiPlayback`                                                                              | none                                                                        |
| `src/catalog.ts`, `data/emoji.json`, `data/manifest.json`                                 | `EMOJI_CATALOG`, `EmojiEntry`                                                                      | `en`/`zh` fields become `labels: Record<EmojiLocale, …>`                    |
| `assets/160/*.webp` (1,574)                                                               | —                                                                                                  | exported as `@qntx/ui-emoji/assets/160/*`                                   |
| `vendor/*/vendored.json`                                                                  | pins                                                                                               | move with the generator                                                     |
| social `tools/gen-emoji.ts` (+ test)                                                      | the asset pipeline                                                                                 | moves to qntx/ui `tools/`; `--check` joins `bun run check`                  |

From `packages/core/src/emoji` (Unicode-only halves, §5):

| Source                   | Symbols that move                                                                                                        | Symbols that stay                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `catalog.ts` (102 lines) | `emojiEntry`, `emojiCategories`, `baseEmojiKey`, `emojiLabel`, `tonedEmoji`, `EmojiCategory`, `PICKER_MAX_EMOJI_VERSION` | —                                                                                    |
| `search.ts` (80)         | the ranked Unicode search, as `searchUnicodeEmoji(query, { limit, locales })`                                            | `CustomEmojiSource` and the custom half of `searchEmoji` (a 10-line wrapper in core) |
| `normalize.ts` (4)       | `normalize`, exported as `normalizeQuery` (core's custom search imports it from the package)                             | —                                                                                    |
| `only.ts` (126)          | `emojiOnlyText` and its cluster helpers                                                                                  | `emojiOnly(content, emojis)` over `ContentNode` and `CustomEmoji`                    |

Stays in social and is not part of the package: `tools/emoji-cdn.ts` (+ test; R2 upload, CORS, verification of Meowl's bucket), `apps/web/public/emoji` (replaced, §7).

### 3.3 Asset location as injected configuration

Resolutions are content-addressed (`<sha256>.webp`), so the package needs no origin. The renderer asks one injected function for a URL:

```ts
// @qntx/ui/emoji
export type EmojiAssets = {
  /** URL of a 160 px still, or undefined to fall back to the system glyph. */
  readonly still: (sha256: string) => string | undefined;
  /** URL of a 160 px animated WebP, or undefined to stay on the still. */
  readonly animated: (sha256: string) => string | undefined;
};
// set once at the root, like strings and classes today
<UiProvider emojiAssets={{ still: (s) => `/emoji/160/${s}.webp`, animated: (s) => `${CDN}${s}.webp` }} />
```

Defaults when no `emojiAssets` is given: native uses the bundled still (Metro asset id from the package) and no animation; web renders the system glyph (text), so a consumer that has not set up asset serving gets correct, accessible output and no broken image. Meowl passes its same-origin still path and `https://assets.meowl.xyz/emoji/1/`. Each product hosts its own copy of the art; a shared QuantX origin is considered when a second product ships animated emoji.

## 4. Render primitives and the picker in qntx/ui

### 4.1 Inventory (from `packages/ui/src/emoji`, social)

| Moves to `@qntx/ui/emoji`                                                                                                                                                                                                             | Lines        | Notes                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `emoji.web.tsx`, `emoji.native.tsx`, `emoji.types.ts`                                                                                                                                                                                 | 142, 120, 17 | Glyph → Fluent art with animated, still, system fallback; depends on the data package                                         |
| `emoji-image.web.tsx`, `emoji-image.native.tsx`, `emoji-image.types.ts`                                                                                                                                                               | 101, 71, 25  | Image emoji (custom/pack art) with animated, still and broken (`onError` → `EmojiAlt`) states; `onOpen` affordance            |
| `emoji-alt.web.tsx`, `emoji-alt.native.tsx`, `emoji-alt.types.ts`                                                                                                                                                                     | 22, 22, 7    | The `:shortcode:` text drawn when art cannot render                                                                           |
| `still-frame.web.ts`, `still-frame.native.ts`, `still-frame.types.ts`                                                                                                                                                                 | 68, 20, 16   | First-frame freeze under Reduce Motion                                                                                        |
| `use-animated.ts`, `playback.ts`                                                                                                                                                                                                      | 63, 4        | Playback slot pool (cap 6) keyed by `ItemVisibilityContext`                                                                   |
| `use-emoji-resolution.ts`                                                                                                                                                                                                             | 30           | `useSyncExternalStore` over the data package                                                                                  |
| new `EmojiText` (from features `emoji-text.tsx`, 49 lines, generic half)                                                                                                                                                              | —            | Inline runs of text, glyphs and images (§4.3)                                                                                 |
| specimens `emoji`, `emoji-image`, `emoji-alt`; tests `emoji.{web,native}.test`, `emoji-image.{web,native}.test`, `emoji-components.native.test`; gallery fixtures `emoji.ts`, `animated-emoji.{web,native,types}.ts`, `dev-emoji.gif` | —            | Move with the components; social's `gallery-content-Emoji*`, `EmojiImage-*`, `EmojiAlt-*` baselines move to the qntx/ui suite |

| Moves to `@qntx/ui/emoji-picker`                         | Lines    | Notes                                                                                                       |
| -------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| `emoji-picker.tsx`                                       | 508      | Converted to compound parts and UiStrings (§4.4)                                                            |
| `emoji-picker-columns.ts`, `gif-row-layout.ts` (+ test)  | 4, 26    | Grid columns by width; justified media rows (`layout: "gif"` renamed `"media"`: nothing GIF-specific in it) |
| `emoji-picker.specimen.tsx`, `emoji-picker.web.test.tsx` | 135, 317 | Fixture data stays protocol-free                                                                            |

Stays in social (`@meowl/social-ui`): `reaction-bar.tsx` (+ `reaction-bar-shell.*`), `reaction-chip.tsx`, `chip-class.ts` and their specimens and tests. They are reaction views of a social product (strings `Quick reactions`, `More reactions`), built on the moved primitives. Wave W6 looks at them again as pattern candidates.

### 4.2 Conventions applied on the way (RFC 0002 §8)

- `data-slot` (`emoji`, `emoji-image`, `emoji-alt`, `emoji-text`, `emoji-picker-*`) and state attributes on both trees: `data-animated`, `data-still`, `data-broken`, `data-loading`; `className` on every part; recipes in `emoji.styles.ts` and `emoji-picker.styles.ts`.
- Sizes from component tokens instead of numbers: `size: "inline" | "sm" | "md" | "lg" | "xl" | "2xl"`. `inline` sizes the art to the line height of the surrounding text role (the inline metric); the others map to `--size-emoji-*` tokens that cover the values social uses today (picker action art 28, picker cell art 48, jumbo group 48, jumbo single 64; the full list is measured in the wave). Density changes them with the other component tokens.
- Accessibility: `alt` is required on `EmojiImage` and on `Emoji` when it stands for content (a union type: decorative uses pass `decorative`), so copy over the art yields the characters on web (`img alt`) and VoiceOver and TalkBack read the glyph or shortcode on native (`accessibilityLabel`). Decorative cells (picker, reaction hosts) set `accessibilityElementsHidden` / `aria-hidden` and the host labels the action, as today.
- Motion: animated art plays only when `animate` is set, Reduce Motion is off, the item is visible, and a slot is free; otherwise the still (RFC 0003 Reduce Motion path). Unchanged behaviour, now a documented rule with specimens.

### 4.3 `EmojiText`

Protocol-free: it receives already-tokenized parts; the tokenizer stays with the protocol (social's `emojifyText` applies NIP-30 shortcode rules to a map built from event tags).

```ts
export type EmojiTextPart =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "glyph"; readonly glyph: string }
  | { readonly type: "image"; readonly src: MediaSource; readonly alt: string };

export type EmojiTextProps = TextProps & {
  readonly parts: ReadonlyArray<EmojiTextPart>;
  readonly animate?: boolean;
};
```

Images render inline at `size="inline"` with their `alt` as text alternative; `numberOfLines`, `dir="auto"` and the text role come from `Text`. Social's `EmojiText` becomes `parts = emojifyText(text, emojis)` plus its media policy (remote auto-load gate) and stays in features.

### 4.4 The picker: injection-style composition primitive

Requirements from the ruling, as type-level facts: the entry point imports nothing from `@lingui/*`, `@qntx/nostr*` or `@meowl/*` (checked by the dependency check, §8); all copy arrives through `UiStrings`; all data arrives through sources.

Strings join `UiStrings` (the D1 keypad mechanism already in `packages/ui/src/provider/strings.ts`), English defaults, overridden by the product with its translations:

```ts
emojiSearch: "Search emoji", emojiRecent: "Recent", emojiSkinTone: "Skin tone",
emojiSource: "Emoji source", emojiNoResults: "No emoji found",
emojiCategories: { smileys: "Smileys & emotion", people: "People & body", animals: "Animals & nature",
  food: "Food & drink", travel: "Travel & places", activities: "Activities", objects: "Objects",
  symbols: "Symbols", flags: "Flags" },
```

Data-source interface:

```ts
export type EmojiPickerItem =
  | { readonly kind: "glyph"; readonly key: string; readonly glyph: string; readonly label: string }
  | {
      readonly kind: "image";
      readonly key: string;
      readonly src: MediaSource;
      readonly label: string;
      readonly width?: number;
      readonly height?: number;
    };

export type EmojiPickerSection = {
  readonly key: string;
  readonly title: string;
  readonly icon: { readonly glyph: string } | { readonly src: MediaSource };
  readonly items: ReadonlyArray<EmojiPickerItem>;
  readonly layout?: "emoji" | "pack" | "media";
  readonly kicker?: string;
  readonly subtitle?: string;
  readonly action?: {
    readonly label: string;
    readonly onPress: () => void;
    readonly disabled?: boolean;
  };
};

/** One tab of the picker. The picker renders; the source owns data, paging and search. */
export type EmojiPickerSource = {
  readonly key: string;
  readonly label: string;
  readonly sections: ReadonlyArray<EmojiPickerSection>;
  /** Synchronous search over this source; absent = the search field is hidden for this tab. */
  readonly search?: (query: string) => ReadonlyArray<EmojiPickerItem>;
  /** Show the skin-tone control on this tab (Unicode sources). */
  readonly skinTones?: boolean;
  readonly loading?: boolean;
  readonly empty?: { readonly title: string; readonly body?: string };
  /** Called near the end of the grid; sources that page (packs, media) load more. */
  readonly onEndReached?: () => void;
};
```

Compound parts (names follow Base UI's vocabulary; web on Base UI Tabs and Input, native on qntx/ui views):

```tsx
<EmojiPicker.Root
  sources={sources}
  source={tab}
  onSourceChange={setTab}
  skinTone={tone}
  onSkinToneChange={setTone}
  onSelect={(item) => insert(item)}
  onLongPressItem={toggleFavourite}
  animate={animate}
>
  <EmojiPicker.Header>
    <EmojiPicker.Search /> {/* rendered only when the active source has search */}
    <EmojiPicker.SkinTone /> {/* rendered only when the active source sets skinTones */}
  </EmojiPicker.Header>
  <EmojiPicker.Tabs /> {/* rendered only with more than one source */}
  {accessory} {/* any node, e.g. the pack editor entry */}
  <EmojiPicker.Grid /> {/* virtualized; results replace sections while a query is set */}
</EmojiPicker.Root>
```

The Unicode source is provided by qntx/ui so every consumer gets a working picker without protocol code; persistence is not:

```ts
// @qntx/ui/emoji-picker
export function useUnicodeEmojiSource(options: {
  readonly locale: string; // picks catalog labels (en, zh-Hans)
  readonly skinTone: SkinTone | undefined;
  readonly recent: ReadonlyArray<string>; // glyph keys, most recent first; the product stores them
}): EmojiPickerSource;
```

It builds the `Recent` section and the nine category sections from `emojiCategories()` with titles from `UiStrings`, applies `tonedEmoji`, and implements `search` with `searchUnicodeEmoji`. Recent and skin-tone storage stay in the product (social: account-scoped `KeyValueStore` in core `recent.ts`, `prefs.ts`).

Social after extraction (features `picker.tsx`, unchanged responsibility): `sources = [unicode, ...customPackSources, gifSource]`, where `unicode = useUnicodeEmojiSource(...)`, the pack sources are built from `myEmoji`/`emojiPack` (NIP-30/NIP-51 kinds 10030 and 30030), the GIF source from `GifFavoritesStore` and uploads, and the mixed search of today ("MixedSearch" specimen) is a source whose `search` concatenates `unicode.search(q)` and the custom-emoji search.

## 5. Protocol layer: what never leaves

Never extracted (stays in `packages/core/src/emoji`): `custom.ts` (`EMOJI_LIST_KIND` 10030, `EMOJI_SET_KIND` 30030, `EMOJI_PACK_LIMITS`, `CustomEmoji`, `EmojiPack`, `emojiTags`, `emojiMap`, `emojiTag`, `usedEmojiTags`, `emojiPack`, `emojiPackRefs`, `myEmoji`, `customEmojiSource`, `emojifyText`, `setEmojiPackListed`, `setFavoriteEmoji`, `isShortcode`, `setAddress`), `pack.ts` (validation, `saveEmojiPack`, `ensureEmojiPackListed`, `deleteEmojiPack`), `discover.ts` (relay fetching: `fetchAuthorPacks`, `fetchPopularPackAddresses`, `fetchPacksByAddress`, `rankPopularPacks`, `moveEmojiPack`), `gif.ts` (kinds 30078 and 1063, favourites sync, uploads), `recent.ts` and `prefs.ts` (account storage, custom emoji usage), the custom half of `search.ts` and `only.ts`, and `index.ts`.

Moving out of `core` (finding §2.4): `catalog.ts` whole, the Unicode halves of `search.ts` and `only.ts`, `normalize.ts`. They contain no protocol; leaving them in social would force every other consumer of the picker to re-implement Unicode categories and search.

## 6. Product UI: what stays in features

Everything in `packages/features/src/emoji` stays: `picker.tsx` (the product composition of sources, uploads, sign errors), `quick-bar*` and `quick-bar-overlay`, `copy-layer*`, `emoji-detail-sheet*` and `-slot*`, `pack-card`, `pack-editor*`, `pack-manage-sheet*`, `pack-route`, `custom-emoji.tsx` and `custom-emoji-image.tsx` (adapters that add the remote-media policy, failover sources and media author context around `EmojiImage`), `emoji-only.tsx` (jumbo layout with the detail sheet and copy layer, built on `Emoji`), `emoji-text.tsx` (tokenizer + policy around `EmojiText`), and the hooks `use-emoji-animate`, `use-emoji-detail`, `use-emoji-list`, `use-emoji-prefs`.

## 7. Social adoption of the extraction

One pull request per extraction step, each deleting the replaced code (no aliases):

- E1: `packages/emoji` is deleted; `@meowl/emoji` imports become `@qntx/ui-emoji`; `packages/ui/src/emoji/{emoji,emoji-image,emoji-alt,still-frame,use-animated,playback,use-emoji-resolution}*` are deleted and imports point to `@qntx/ui/emoji`; core's `catalog.ts` and the Unicode halves are deleted and re-imported; `apps/web/public/emoji` symlink is replaced by a build step that copies `@qntx/ui-emoji/assets/160` into `public/emoji/160` (a 10-line Vite plugin in `apps/web`, the same place as `boot-tokens.ts`); `UiProvider` receives `emojiAssets` with Meowl's origin; `tools/emoji-cdn.ts` reads the manifest from the package. Acceptance: social `g:check` green; composed baselines that contain emoji (`NoteCard-CustomEmoji`, `MessageBubble-Emoji*`, `ChatComposer-EmojiPanelOpen`, `PollNote-LongLabelsEmoji`, `ArticleFeedCard-CustomEmojiTitle`) pixel-identical on web; native smoke on iOS and Android shows animated and still emoji and the broken-image fallback.
- E2: `packages/ui/src/emoji/emoji-picker*`, `emoji-picker-columns.ts`, `gif-row-layout*` are deleted; features `picker.tsx` builds `sources` and passes Lingui strings through `UiProvider strings`. Acceptance: the 10 `EmojiPicker-*` social baselines are reproduced by the qntx/ui specimens (pixel-identical in the Meowl brand); the 5 `EmojiPickerContent-*` baselines (the features composition, which stays in social) and social's other composed baselines stay pixel-identical; picker tests (`picker.{web,native}.test.tsx`) pass unchanged in behaviour.

The data package can be adopted before the components, as its own step E0: qntx/social replaces `@meowl/emoji` and the moved Unicode files with `@qntx/ui-emoji`, and keeps its render layer until E1.

## 8. Gates that hold the boundary

- Dependency check in qntx/ui: files under `packages/ui/src/emoji*` and `packages/ui-emoji/src` may import only `react`, `react-native`, `expo-image`, `uniwind`, `@base-ui/react`, `@qntx/ui` internals and `@qntx/ui-emoji`; `@lingui/*`, `@qntx/nostr*`, `@meowl/*` and any network client fail the gate.
- `@qntx/ui-emoji` has zero runtime dependencies and no `react` import (checked like `@qntx/ui-tokens` today).
- The root barrel of `@qntx/ui` must not export from the emoji entry points (a test asserts that a Vite build of `import { Button } from "@qntx/ui"` contains no emoji shard and no `@qntx/ui-emoji` module).
- `gen-emoji.ts --check` verifies data, manifest, assets and generated modules offline in `bun run check`.
- Social's `check-boundaries` forbids `@meowl/core/emoji` imports in the moved files' replacements and forbids deep imports into `@qntx/ui-emoji/src`.

## 9. Decisions

- **Package names.** The package family uses the `ui-` prefix: `@qntx/ui-tokens`, `@qntx/ui-icons`, `@qntx/ui-emoji`, `@qntx/ui-crypto`, `@qntx/ui-patterns`.
- **Asset origin for non-Meowl products.** Each product hosts its own copy of the art; a shared QuantX origin is considered when a second product ships animated emoji.
- **Unicode files inside `packages/core/src/emoji`.** `catalog.ts`, the Unicode halves of `search.ts` and `only.ts`, and `normalize.ts` move to the data package. They hold no protocol.
- **Reaction views.** `ReactionBar` and `ReactionChip` stay in qntx/social; wave W6 looks at them again.
