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

function findGridRow(node: {
  parent: { props?: Record<string, unknown>; children?: unknown[]; parent?: unknown } | null;
}): {
  children: ReadonlyArray<{ props?: Record<string, unknown> }>;
} {
  let cursor: { props?: Record<string, unknown>; children?: unknown[]; parent?: unknown } | null =
    node.parent;
  while (cursor !== null) {
    if (cursor.props?.["className"] === "flex-row gap-1 pb-1") {
      return {
        children: (cursor.children ?? []) as ReadonlyArray<{ props?: Record<string, unknown> }>,
      };
    }
    cursor = (cursor.parent ?? null) as typeof cursor;
  }
  throw new Error("Could not find grid row container");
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

  it("pads partial rows with hidden spacers, adds Android hitSlop=2, and guards NaN columns", async () => {
    const partialSource: EmojiPickerSource = {
      key: "partial",
      label: "Partial",
      skinTones: true,
      sections: [
        {
          key: "three",
          title: "Three",
          items: [
            { kind: "glyph", key: "1f600", glyph: "😀", label: "grin" },
            { kind: "glyph", key: "1f44d", glyph: "👍", label: "thumbs" },
            { kind: "glyph", key: "1f525", glyph: "🔥", label: "fire" },
          ],
        },
        {
          key: "one",
          title: "One",
          items: [{ kind: "glyph", key: "2728", glyph: "✨", label: "sparkle" }],
        },
      ],
    };
    const otherSource: EmojiPickerSource = {
      key: "other",
      label: "Other",
      sections: [
        {
          key: "s",
          title: "S",
          items: [{ kind: "glyph", key: "1f60a", glyph: "😊", label: "blush" }],
        },
      ],
    };

    const { rerender } = await render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root
          sources={[partialSource, otherSource]}
          strings={LOCALIZED}
          onSelect={jest.fn()}
        >
          <EmojiPicker.Header>
            <EmojiPicker.SkinTone />
          </EmojiPicker.Header>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const grin = screen.getByLabelText("grin");
    const threeRow = findGridRow(grin);
    expect(threeRow.children).toHaveLength(4);
    const threeSpacer = threeRow.children.at(-1);
    expect(threeSpacer?.props?.["importantForAccessibility"]).toBe("no-hide-descendants");
    expect(threeSpacer?.props?.["accessibilityElementsHidden"]).toBe(true);

    const sparkle = screen.getByLabelText("sparkle");
    const oneRow = findGridRow(sparkle);
    expect(oneRow.children).toHaveLength(4);

    // 44dp controls carry hitSlop=2 for >= 48dp Android touch targets.
    expect(screen.getByLabelText("Partial").props["hitSlop"]).toBe(2);
    expect(screen.getByLabelText("Three").props["hitSlop"]).toBe(2);
    const toneToggle = screen.getByLabelText("Teinte");
    expect(toneToggle.props["hitSlop"]).toBe(2);
    await fireEvent.press(toneToggle);
    expect(screen.getByLabelText("Foncee").props["hitSlop"]).toBe(2);

    await rerender(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[partialSource]} strings={LOCALIZED} onSelect={jest.fn()}>
          <EmojiPicker.Grid columns={Number.NaN} />
        </EmojiPicker.Root>
      </UiProvider>,
    );
    expect(findGridRow(screen.getByLabelText("grin")).children).toHaveLength(6);
  });

  it("shows non-searchable source sections with active query and renders pack, media, metadata, action, loading, and empty states", async () => {
    const onEdit = jest.fn();
    const onDisabled = jest.fn();
    const unicode = createUnicodeEmojiSource({ locale: "en", strings: LOCALIZED });
    const packSource: EmojiPickerSource = {
      key: "packs",
      label: "Packs",
      loading: true,
      sections: [
        {
          key: "p1",
          title: "Owls",
          kicker: "Custom",
          subtitle: "2 items",
          layout: "pack",
          action: { label: "Edit", testID: "edit-owls", onPress: onEdit },
          items: [
            {
              kind: "image",
              key: "o1",
              src: "https://cdn.example.test/o1.webp",
              label: ":o1:",
            },
            {
              kind: "image",
              key: "o2",
              src: "https://cdn.example.test/o2.webp",
              label: ":o2:",
            },
          ],
        },
        {
          key: "p2",
          title: "Friends",
          layout: "pack",
          action: { label: "Remove", testID: "rm-friends", disabled: true, onPress: onDisabled },
          items: [
            {
              kind: "image",
              key: "f1",
              src: "https://cdn.example.test/f1.webp",
              label: ":f1:",
            },
          ],
        },
      ],
    };
    const mediaSource: EmojiPickerSource = {
      key: "media",
      label: "GIFs",
      sections: [
        {
          key: "m-sec",
          title: "Saved",
          layout: "media",
          items: [
            {
              kind: "image",
              key: "g1",
              src: "https://cdn.example.test/g1.webp",
              label: "wide gif",
              width: 300,
              height: 100,
            },
            {
              kind: "image",
              key: "g2",
              src: "https://cdn.example.test/g2.webp",
              label: "square gif",
              width: 100,
              height: 100,
            },
          ],
        },
      ],
    };
    const emptySource: EmojiPickerSource = {
      key: "empty",
      label: "Empty",
      sections: [],
      empty: { title: "No GIFs yet", description: "Save one to see it here" },
    };

    await render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root
          sources={[unicode, packSource, mediaSource, emptySource]}
          strings={LOCALIZED}
          onSelect={jest.fn()}
        >
          <EmojiPicker.Header>
            <EmojiPicker.Search />
          </EmojiPicker.Header>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={6} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const search = screen.getByLabelText("Rechercher");
    await fireEvent.changeText(search, "fire");

    await fireEvent.press(screen.getByLabelText("Packs"));
    expect(screen.getByText("Custom")).toBeDefined();
    expect(screen.getByText("2 items")).toBeDefined();
    expect(screen.getAllByText("Owls").length).toBeGreaterThanOrEqual(2);
    expect(findGridRow(screen.getByLabelText(":o1:")).children).toHaveLength(4);
    await fireEvent.press(screen.getByTestId("edit-owls"));
    expect(onEdit).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId("rm-friends"));
    expect(onDisabled).not.toHaveBeenCalled();
    expect(screen.getByTestId("emoji-picker-loading")).toBeDefined();

    await fireEvent.press(screen.getByLabelText("GIFs"));
    const grid = screen.getByTestId("emoji-picker-grid");
    await fireEvent(grid, "layout", { nativeEvent: { layout: { width: 428, height: 320 } } });
    expect(screen.getByLabelText("wide gif")).toBeDefined();
    expect(screen.getByLabelText("square gif")).toBeDefined();
    const mediaRow = findGridRow(screen.getByLabelText("wide gif"));
    expect(mediaRow.children).toHaveLength(2);
    const [firstMedia, secondMedia] = mediaRow.children;
    expect(firstMedia?.props?.["style"]).toStrictEqual({ width: 300, height: 100 });
    expect(secondMedia?.props?.["style"]).toStrictEqual({ width: 100, height: 100 });

    await fireEvent.press(screen.getByLabelText("Empty"));
    expect(screen.getByText("No GIFs yet")).toBeDefined();
    expect(screen.getByText("Save one to see it here")).toBeDefined();
  });
});
