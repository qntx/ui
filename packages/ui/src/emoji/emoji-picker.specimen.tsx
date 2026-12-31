import type { ReactElement } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { EmojiPicker } from "./emoji-picker";
import type { EmojiPickerSource, EmojiPickerStrings } from "./emoji-picker.types";

const STRINGS: EmojiPickerStrings = {
  searchLabel: "Search emoji",
  searchPlaceholder: "Search emoji",
  clearSearch: "Clear",
  recent: "Recent",
  categoriesLabel: "Categories",
  sourceTabsLabel: "Sources",
  skinToneLabel: "Skin tone",
  resultsLabel: "Results",
  emptyTitle: "No matches",
  emptyDescription: "Try a different keyword",
  categories: {
    smileys: "Smileys",
    people: "People",
    animals: "Animals",
    food: "Food",
    travel: "Travel",
    activities: "Activities",
    objects: "Objects",
    symbols: "Symbols",
    flags: "Flags",
  },
  skinTones: {
    default: "Default",
    "1f3fb": "Light",
    "1f3fc": "Medium-light",
    "1f3fd": "Medium",
    "1f3fe": "Medium-dark",
    "1f3ff": "Dark",
  },
};

const SPARK_SVG =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PGNpcmNsZSBjeD0iMTYiIGN5PSIxNiIgcj0iMTQiIGZpbGw9IiM1QjVCNjYiLz48Y2lyY2xlIGN4PSIxMSIgY3k9IjEzIiByPSIyLjUiIGZpbGw9IiNGRkZGRkYiLz48Y2lyY2xlIGN4PSIyMSIgY3k9IjEzIiByPSIyLjUiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMTAgMjBDMTMgMjQgMTkgMjQgMjIgMjAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLXdpZHRoPSIyLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==";

const UNICODE_SAMPLE: EmojiPickerSource = {
  key: "unicode",
  label: "Unicode",
  skinTones: true,
  sections: [
    {
      key: "recent",
      title: "Recent",
      icon: { glyph: "😀" },
      items: [
        { kind: "glyph", key: "1f600", glyph: "😀", label: "Grinning face" },
        { kind: "glyph", key: "1f44d", glyph: "👍", label: "Thumbs up" },
        { kind: "glyph", key: "1f525", glyph: "🔥", label: "Fire" },
        { kind: "glyph", key: "2728", glyph: "✨", label: "Sparkles" },
      ],
    },
    {
      key: "smileys",
      title: "Smileys",
      icon: { glyph: "😊" },
      items: [
        { kind: "glyph", key: "1f60a", glyph: "😊", label: "Smiling face" },
        { kind: "glyph", key: "1f602", glyph: "😂", label: "Tears of joy" },
        { kind: "glyph", key: "1f60d", glyph: "😍", label: "Heart eyes" },
        { kind: "glyph", key: "1f914", glyph: "🤔", label: "Thinking face" },
      ],
    },
  ],
  search(query) {
    const q = query.trim().toLowerCase();
    return UNICODE_SAMPLE.sections
      .flatMap((section) => section.items)
      .filter((item) => item.label.toLowerCase().includes(q));
  },
};

const CUSTOM_SAMPLE: EmojiPickerSource = {
  key: "custom",
  label: "Custom",
  sections: [
    {
      key: "pack",
      title: "Pack",
      items: [{ kind: "image", key: "spark", src: SPARK_SVG, label: ":spark:" }],
    },
  ],
};

function Categories(): ReactElement {
  return (
    <EmojiPicker.Root
      sources={[UNICODE_SAMPLE, CUSTOM_SAMPLE]}
      strings={STRINGS}
      onSelect={() => undefined}
    >
      <EmojiPicker.Header>
        <EmojiPicker.Search />
        <EmojiPicker.SkinTone />
      </EmojiPicker.Header>
      <EmojiPicker.Tabs />
      <EmojiPicker.Grid columns={4} />
    </EmojiPicker.Root>
  );
}

function SearchResults(): ReactElement {
  return (
    <EmojiPicker.Root
      sources={[UNICODE_SAMPLE]}
      strings={STRINGS}
      query="face"
      onSelect={() => undefined}
    >
      <EmojiPicker.Header>
        <EmojiPicker.Search />
      </EmojiPicker.Header>
      <EmojiPicker.Grid columns={4} />
    </EmojiPicker.Root>
  );
}

function EmptySearch(): ReactElement {
  return (
    <EmojiPicker.Root
      sources={[UNICODE_SAMPLE]}
      strings={STRINGS}
      query="zzzz"
      onSelect={() => undefined}
    >
      <EmojiPicker.Header>
        <EmojiPicker.Search />
      </EmojiPicker.Header>
      <EmojiPicker.Grid columns={4} />
    </EmojiPicker.Root>
  );
}

export const specimens = defineSpecimens({
  group: "content",
  component: "EmojiPicker",
  platforms: ["web", "ios", "android"],
  states: {
    Categories,
    SearchResults,
    EmptySearch,
  },
});
