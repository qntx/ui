// @spec EMOJI-PICKER
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";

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
});
