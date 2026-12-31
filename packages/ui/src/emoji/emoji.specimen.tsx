import type { ReactElement } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { View } from "../primitives/view";
import { Emoji } from "./emoji";
import { EmojiAlt } from "./emoji-alt";
import { EmojiAssetsProvider } from "./emoji-assets";
import { EmojiImage } from "./emoji-image";
import { EmojiText } from "./emoji-text";

// Inline data URI keeps gallery visual tests offline and deterministic.
const SPARK_SVG =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PGNpcmNsZSBjeD0iMTYiIGN5PSIxNiIgcj0iMTQiIGZpbGw9IiM1QjVCNjYiLz48Y2lyY2xlIGN4PSIxMSIgY3k9IjEzIiByPSIyLjUiIGZpbGw9IiNGRkZGRkYiLz48Y2lyY2xlIGN4PSIyMSIgY3k9IjEzIiByPSIyLjUiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMTAgMjBDMTMgMjQgMTkgMjQgMjIgMjAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLXdpZHRoPSIyLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==";

const offlineAssets = {
  still: () => SPARK_SVG,
  animated: () => undefined,
};

function UnicodeAndFallback(): ReactElement {
  return (
    <View className="flex-row flex-wrap items-center gap-4">
      <Emoji glyph="😀" size="md" alt="Grinning face" />
      <Emoji glyph="😀" size="xl" alt="Grinning face large" />
      <EmojiAssetsProvider value={offlineAssets}>
        <Emoji glyph="😀" size="lg" alt="Resolved emoji" />
      </EmojiAssetsProvider>
      <EmojiText
        parts={[
          { type: "text", text: "Inline " },
          { type: "glyph", glyph: "🔥", alt: "Fire" },
          { type: "text", text: " " },
          { type: "image", src: SPARK_SVG, alt: ":spark:" },
        ]}
      />
    </View>
  );
}

function CustomAndAlt(): ReactElement {
  return (
    <View className="flex-row flex-wrap items-center gap-4">
      <EmojiImage src={SPARK_SVG} alt=":spark:" size="lg" />
      <EmojiImage src={undefined} alt=":missing:" size="md" />
      <EmojiAlt alt=":shortcode:" size="md" />
    </View>
  );
}

export const specimens = defineSpecimens({
  group: "content",
  component: "Emoji",
  platforms: ["web", "ios", "android"],
  states: {
    UnicodeAndFallback,
    CustomAndAlt,
  },
});
