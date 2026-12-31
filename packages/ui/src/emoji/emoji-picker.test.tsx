// @spec EMOJI-PICKER
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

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
          key: "bad-url",
          src: ["java", "script:alert(1)"].join(""),
          label: ":bad:",
        },
        {
          kind: "image",
          key: "",
          src: "https://cdn.example.test/empty-key.webp",
          label: ":nokey:",
        },
        {
          kind: "image",
          key: "bad-dim",
          src: "https://cdn.example.test/bad-dim.webp",
          label: ":baddim:",
          width: -1,
        },
      ],
    },
  ],
};

function PickerHarness({
  onSelect,
  recent = ["1f44d", "1f44d", "1f525", "not-a-real-key"],
  maxRecent = 2,
  emptyState,
  includeCustom = true,
}: {
  onSelect: (item: EmojiPickerItem) => void;
  recent?: ReadonlyArray<string>;
  maxRecent?: number;
  emptyState?: React.ReactNode;
  includeCustom?: boolean;
}) {
  const [tone, setTone] = useState<SkinTone | undefined>(undefined);
  const unicode = createUnicodeEmojiSource({
    locale: "en",
    skinTone: tone,
    recent,
    maxRecent,
    strings: LOCALIZED,
  });
  const sources = includeCustom ? [unicode, CUSTOM_SOURCE, CUSTOM_SOURCE] : [unicode];
  return (
    <UiProvider strings={testStrings}>
      <EmojiPicker.Root
        sources={sources}
        strings={LOCALIZED}
        skinTone={tone}
        onSkinToneChange={setTone}
        onSelect={onSelect}
      >
        <EmojiPicker.Header>
          <EmojiPicker.Search />
          <EmojiPicker.SkinTone />
        </EmojiPicker.Header>
        <EmojiPicker.Tabs />
        <EmojiPicker.Grid columns={4} emptyState={emptyState} />
      </EmojiPicker.Root>
    </UiProvider>
  );
}

describe("EmojiPicker (web)", () => {
  it("searches_and_selects_emoji", () => {
    const onSelect = vi.fn();
    render(<PickerHarness onSelect={onSelect} />);

    // Only caller-supplied localized copy is rendered.
    const input = screen.getByRole("searchbox", { name: "Rechercher" });
    expect(input.getAttribute("placeholder")).toBe("Trouver un symbole");
    expect(screen.queryByText("Recent")).toBeNull();
    expect(screen.getByTestId("emoji-picker-section-recent").textContent).toContain("Recents");

    // Instant search + Enter selects first match without losing search focus.
    input.focus();
    fireEvent.change(input, { target: { value: "thumbs" } });
    expect(document.activeElement).toBe(input);
    expect(screen.getByTestId("emoji-picker-result-count").textContent).toMatch(/^\d+$/);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(input);
    const firstSelected = onSelect.mock.calls[0]?.[0] as EmojiPickerItem;
    expect(firstSelected.kind).toBe("glyph");
    expect(firstSelected.label.toLowerCase()).toContain("thumbs");

    // ArrowDown enters grid roving focus; ArrowRight and Enter select next cell.
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const focusedCell = document.activeElement as HTMLElement;
    expect(screen.getAllByRole("cell")).toContain(focusedCell);
    expect(focusedCell.tabIndex).toBe(0);

    fireEvent.keyDown(focusedCell, { key: "ArrowRight" });
    const nextCell = document.activeElement as HTMLElement;
    expect(nextCell).not.toBe(focusedCell);
    fireEvent.keyDown(nextCell, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("navigates categories, toggles skin tones, and bounds recents", () => {
    const onSelect = vi.fn();
    render(
      <PickerHarness
        onSelect={onSelect}
        recent={["1f44d", "1f44d", "1f525", "1f600", "unknown"]}
        maxRecent={2}
      />,
    );

    const recentSection = screen.getByTestId("emoji-picker-section-recent");
    expect(recentSection.querySelectorAll("td")).toHaveLength(2);

    const animalsTab = screen.getByRole("tab", { name: "Animaux" });
    fireEvent.click(animalsTab);
    expect(animalsTab.getAttribute("aria-selected")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Teinte" }));
    fireEvent.click(screen.getByRole("radio", { name: "Foncee" }));
    const thumbs = recentSection.querySelector("td");
    expect(thumbs?.textContent).toContain("👍🏿");
  });

  it("keeps search capsule focused on zero matches and renders caller emptyState", () => {
    const onSelect = vi.fn();
    render(
      <PickerHarness
        onSelect={onSelect}
        emptyState={<div data-testid="custom-empty">Rien trouve</div>}
      />,
    );

    const input = screen.getByRole("searchbox", { name: "Rechercher" });
    input.focus();
    fireEvent.change(input, { target: { value: "zzzz-no-such-emoji" } });
    expect(document.activeElement).toBe(input);
    expect((input as HTMLInputElement).value).toBe("zzzz-no-such-emoji");
    expect(screen.getByTestId("custom-empty").textContent).toBe("Rien trouve");
  });

  it("switches to custom pack tab, deduplicates entries, and rejects malformed items", () => {
    const onSelect = vi.fn();
    render(<PickerHarness onSelect={onSelect} />);

    const sourceTabs = screen.getByRole("tablist", { name: "Sources" });
    expect(sourceTabs.querySelectorAll('[role="tab"]')).toHaveLength(2);

    fireEvent.click(screen.getByRole("tab", { name: "Pack" }));
    const cells = screen.getAllByRole("cell");
    expect(cells).toHaveLength(1);
    expect(cells[0]?.getAttribute("aria-label")).toBe(":spark:");

    fireEvent.click(cells[0]!);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "image",
        key: "spark",
        src: "https://cdn.example.test/spark.webp",
      }),
    );
  });

  it("requires localized strings prop at compile time", () => {
    const bad = () => (
      // @ts-expect-error -- strings is required; zero embedded English copy is allowed.
      <EmojiPicker.Root sources={[]} onSelect={() => undefined}>
        <EmojiPicker.Grid />
      </EmojiPicker.Root>
    );
    expect(bad).toBeTypeOf("function");
  });
});
