// @spec EMOJI-PICKER
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { FlatList } from "react-native";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { createUnicodeEmojiSource, EmojiPicker } from "./picker";
import type { EmojiPickerItem, EmojiPickerSource, EmojiPickerStrings, SkinTone } from "./picker";

const LOCALIZED: EmojiPickerStrings = {
  searchLabel: "Rechercher",
  searchPlaceholder: "Trouver un symbole",
  clearSearch: "Effacer",
  recent: "Recents",
  categoriesLabel: "Categories",
  sourceTabsLabel: "Sources",
  skinToneLabel: "Teinte",
  resultsLabel: "Resultats",
  emptyTitle: "Aucun resultat",
  emptyDescription: "Essayez un autre mot",
  categories: {
    smileys: "Sourires",
    people: "Personnes",
    animals: "Animaux",
    food: "Nourriture",
    travel: "Voyage",
    activities: "Activites",
    objects: "Objets",
    symbols: "Symboles",
    flags: "Drapeaux",
  },
  skinTones: {
    default: "Defaut",
    "1f3fb": "Claire",
    "1f3fc": "Moyenne claire",
    "1f3fd": "Moyenne",
    "1f3fe": "Moyenne foncee",
    "1f3ff": "Foncee",
  },
};

const CUSTOM_SOURCE: EmojiPickerSource = {
  key: "pack",
  label: "Pack",
  sections: [
    {
      key: "pack-main",
      title: "Stickers",
      items: [
        {
          kind: "image",
          key: "spark",
          src: "https://cdn.example.test/spark.webp",
          label: ":spark:",
        },
        {
          kind: "image",
          key: "spark",
          src: "https://cdn.example.test/spark-dup.webp",
          label: ":spark-dup:",
        },
        {
          kind: "image",
          key: "bad",
          src: ["java", "script:alert(1)"].join(""),
          label: ":bad:",
        },
      ],
    },
  ],
};

function hasImageUri(node: unknown, uri: string): boolean {
  if (typeof node !== "object" || node === null) {
    return false;
  }
  const props: unknown = Reflect.get(node, "props");
  if (typeof props === "object" && props !== null) {
    const src: unknown = Reflect.get(props, "source");
    const candidates = Array.isArray(src) ? src : [src];
    for (const candidate of candidates) {
      if (
        typeof candidate === "object" &&
        candidate !== null &&
        Reflect.get(candidate, "uri") === uri
      ) {
        return true;
      }
    }
  }
  const children: unknown = Reflect.get(node, "children");
  return Array.isArray(children) && children.some((child) => hasImageUri(child, uri));
}

function Harness({
  onSelect,
  onLongPressItem,
}: {
  onSelect: (item: EmojiPickerItem) => void;
  onLongPressItem?: (item: EmojiPickerItem) => void;
}) {
  const [tone, setTone] = useState<SkinTone | undefined>(undefined);
  const unicode = createUnicodeEmojiSource({
    locale: "en",
    skinTone: tone,
    recent: ["1f44d", "1f44d", "1f525"],
    maxRecent: 2,
    strings: LOCALIZED,
  });
  return (
    <UiProvider strings={testStrings}>
      <EmojiPicker.Root
        sources={[unicode, CUSTOM_SOURCE]}
        strings={LOCALIZED}
        skinTone={tone}
        onSkinToneChange={setTone}
        onSelect={onSelect}
        onLongPressItem={onLongPressItem}
      >
        <EmojiPicker.Header>
          <EmojiPicker.Search />
          <EmojiPicker.SkinTone />
        </EmojiPicker.Header>
        <EmojiPicker.Tabs />
        <EmojiPicker.Grid columns={4} />
      </EmojiPicker.Root>
    </UiProvider>
  );
}

describe("EmojiPicker (native)", () => {
  it("searches, selects, long-presses, and handles zero-match state without resetting query", async () => {
    const onSelect = jest.fn();
    const onLongPress = jest.fn();
    await render(<Harness onSelect={onSelect} onLongPressItem={onLongPress} />);

    const input = screen.getByLabelText("Rechercher");
    await fireEvent.changeText(input, "thumbs up");
    await fireEvent(input, "submitEditing");
    expect(onSelect).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(input, "zzzz-no-such-emoji");
    expect(input.props["value"]).toBe("zzzz-no-such-emoji");
    expect(screen.getByText("Aucun resultat")).toBeDefined();

    await fireEvent.press(screen.getByLabelText("Effacer"));
    expect(input.props["value"]).toBe("");

    await fireEvent.press(screen.getByLabelText("Pack"));
    const cell = screen.getByLabelText(":spark:");
    await fireEvent.press(cell);
    expect(onSelect).toHaveBeenCalledTimes(2);
    await fireEvent(cell, "longPress", {
      nativeEvent: { pageX: 10, pageY: 20 },
    });
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  it("scrolls the FlatList when pressing and re-pressing a category tab", async () => {
    const scrollToIndexSpy = jest
      .spyOn(FlatList.prototype, "scrollToIndex")
      .mockReturnValue(undefined);
    const scrollToOffsetSpy = jest
      .spyOn(FlatList.prototype, "scrollToOffset")
      .mockReturnValue(undefined);
    try {
      const unicode = createUnicodeEmojiSource({ locale: "en", strings: LOCALIZED });
      await render(
        <UiProvider strings={testStrings}>
          <EmojiPicker.Root sources={[unicode]} strings={LOCALIZED} onSelect={jest.fn()}>
            <EmojiPicker.Tabs />
            <EmojiPicker.Grid columns={4} />
          </EmojiPicker.Root>
        </UiProvider>,
      );

      const list = screen.getByTestId("emoji-picker-grid");
      const data = list.props["data"] as ReadonlyArray<{ key: string }>;
      const animalsIndex = data.findIndex((row) => row.key === "h:animals");
      expect(animalsIndex).toBeGreaterThan(0);

      const animalsTab = screen.getByLabelText("Animaux");
      await fireEvent.press(animalsTab);
      expect(scrollToIndexSpy).toHaveBeenCalledTimes(1);
      expect(scrollToIndexSpy).toHaveBeenLastCalledWith({ index: animalsIndex, animated: false });

      await fireEvent.press(animalsTab);
      expect(scrollToIndexSpy).toHaveBeenCalledTimes(2);
      expect(scrollToIndexSpy).toHaveBeenLastCalledWith({ index: animalsIndex, animated: false });

      const onScrollToIndexFailed = list.props["onScrollToIndexFailed"] as
        | ((info: {
            index: number;
            highestMeasuredFrameIndex: number;
            averageItemLength: number;
          }) => void)
        | undefined;
      expect(onScrollToIndexFailed).toBeDefined();
      onScrollToIndexFailed?.({ index: 5, highestMeasuredFrameIndex: 2, averageItemLength: 48 });
      expect(scrollToOffsetSpy).toHaveBeenCalledWith({ offset: 240, animated: false });
    } finally {
      scrollToIndexSpy.mockRestore();
      scrollToOffsetSpy.mockRestore();
    }
  });

  it("applies uncontrolled skinTone to grid cells and onSelect payloads", async () => {
    const onSelect = jest.fn();
    const unicode = createUnicodeEmojiSource({
      locale: "en",
      recent: ["1f44d"],
      strings: LOCALIZED,
    });
    await render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[unicode]} strings={LOCALIZED} onSelect={onSelect}>
          <EmojiPicker.Header>
            <EmojiPicker.Search />
            <EmojiPicker.SkinTone />
          </EmojiPicker.Header>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    await fireEvent.press(screen.getByLabelText("Teinte"));
    await fireEvent.press(screen.getByLabelText("Foncee"));
    await fireEvent.press(screen.getByLabelText("thumbs up"));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "glyph", key: "1f44d-1f3ff", glyph: "👍🏿" }),
    );
  });

  it("renders custom pack image section icons and rejects malformed boundary entries", async () => {
    const hostileUrl = ["java", "script:alert(1)"].join("");
    const untrustedSources = [
      {
        key: "icons",
        label: "Icons",
        sections: [
          {
            key: "s1",
            title: "First",
            icon: { src: "https://cdn.example.test/pack.webp", alt: ":pack:" },
            items: [
              {
                kind: "image",
                key: "kept",
                src: "https://cdn.example.test/kept.webp",
                label: ":kept:",
              },
              {
                kind: "image",
                key: "bad-still",
                src: "https://cdn.example.test/valid.webp",
                stillSrc: hostileUrl,
                label: ":bad-still:",
              },
            ],
          },
          {
            key: "s2",
            title: "Second",
            icon: null,
            items: [
              {
                kind: "image",
                key: "ok2",
                src: "https://cdn.example.test/ok2.webp",
                label: ":ok2:",
              },
            ],
          },
          { key: "missing-items", title: "Empty", items: undefined },
        ],
      },
    ] as unknown as ReadonlyArray<EmojiPickerSource>;

    await render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={untrustedSources} strings={LOCALIZED} onSelect={jest.fn()}>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const firstTab = screen.getByLabelText("First");
    expect(hasImageUri(firstTab, "https://cdn.example.test/pack.webp")).toBe(true);
    expect(screen.queryByLabelText(":kept:")).not.toBeNull();
    expect(screen.queryByLabelText(":bad-still:")).toBeNull();
    expect(screen.getByLabelText("Second")).toBeDefined();
  });
});
