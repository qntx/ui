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

  it("scrolls again when re-selecting the already active category tab", () => {
    const onSelect = vi.fn();
    render(<PickerHarness onSelect={onSelect} />);

    const animalsSection = screen.getByTestId("emoji-picker-section-animals");
    const scrollSpy = vi.fn();
    animalsSection.scrollIntoView = scrollSpy;

    const animalsTab = screen.getByRole("tab", { name: "Animaux" });
    fireEvent.click(animalsTab);
    fireEvent.click(animalsTab);
    expect(scrollSpy).toHaveBeenCalledTimes(2);
  });

  it("applies uncontrolled skinTone to grid cells, search results, and onSelect payloads", () => {
    const onSelect = vi.fn();
    const unicode = createUnicodeEmojiSource({
      locale: "en",
      recent: ["1f44d"],
      strings: LOCALIZED,
    });
    render(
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

    fireEvent.click(screen.getByRole("button", { name: "Teinte" }));
    fireEvent.click(screen.getByRole("radio", { name: "Foncee" }));

    const recentSection = screen.getByTestId("emoji-picker-section-recent");
    const thumbs = recentSection.querySelector("td");
    expect(thumbs?.textContent).toContain("👍🏿");
    fireEvent.click(thumbs!);
    expect(onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: "glyph", key: "1f44d-1f3ff", glyph: "👍🏿" }),
    );

    const input = screen.getByRole("searchbox", { name: "Rechercher" });
    fireEvent.change(input, { target: { value: "thumbs up" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: "glyph", key: "1f44d-1f3ff", glyph: "👍🏿" }),
    );

    fireEvent.change(input, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Teinte" }));
    fireEvent.click(screen.getByRole("radio", { name: "Defaut" }));
    const resetThumbs = screen.getByTestId("emoji-picker-section-recent").querySelector("td");
    expect(resetThumbs?.textContent).toContain("👍");
    fireEvent.click(resetThumbs!);
    expect(onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: "glyph", key: "1f44d", glyph: "👍" }),
    );
  });

  it("keeps controlled skinTone, source, and query synchronized with caller props", () => {
    const onSelect = vi.fn();
    const onToneRefused = vi.fn();
    const onSourceRefused = vi.fn();
    const onQueryRefused = vi.fn();
    const unicode = createUnicodeEmojiSource({
      locale: "en",
      recent: ["1f44d"],
      strings: LOCALIZED,
    });

    function ControlledReset() {
      const [tone, setTone] = useState<SkinTone | undefined>(undefined);
      return (
        <UiProvider strings={testStrings}>
          <button
            type="button"
            onClick={() => {
              setTone(undefined);
            }}
          >
            Reset tone
          </button>
          <EmojiPicker.Root
            sources={[unicode, CUSTOM_SOURCE]}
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
            <EmojiPicker.Grid columns={4} />
          </EmojiPicker.Root>
        </UiProvider>
      );
    }

    const { unmount } = render(<ControlledReset />);
    fireEvent.click(screen.getByRole("button", { name: "Teinte" }));
    fireEvent.click(screen.getByRole("radio", { name: "Foncee" }));
    expect(screen.getByRole("button", { name: "Teinte" }).textContent).toBe("👋🏿");

    fireEvent.click(screen.getByRole("button", { name: "Reset tone" }));
    expect(screen.getByRole("button", { name: "Teinte" }).textContent).toBe("👋");
    expect(screen.getByTestId("emoji-picker-section-recent").querySelector("td")?.textContent).toBe(
      "👍",
    );
    unmount();

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root
          sources={[unicode, CUSTOM_SOURCE]}
          strings={LOCALIZED}
          skinTone={undefined}
          onSkinToneChange={onToneRefused}
          source="unicode"
          onSourceChange={onSourceRefused}
          query=""
          onQueryChange={onQueryRefused}
          onSelect={onSelect}
        >
          <EmojiPicker.Header>
            <EmojiPicker.Search />
            <EmojiPicker.SkinTone />
          </EmojiPicker.Header>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Teinte" }));
    fireEvent.click(screen.getByRole("radio", { name: "Foncee" }));
    expect(onToneRefused).toHaveBeenCalledWith("1f3ff");
    expect(screen.getByRole("button", { name: "Teinte" }).textContent).toBe("👋");

    fireEvent.click(screen.getByRole("tab", { name: "Pack" }));
    expect(onSourceRefused).toHaveBeenCalledWith("pack");
    expect(screen.getByTestId("emoji-picker-section-recent")).toBeDefined();

    const input = screen.getByRole<HTMLInputElement>("searchbox", { name: "Rechercher" });
    fireEvent.change(input, { target: { value: "fire" } });
    expect(onQueryRefused).toHaveBeenCalledWith("fire");
    expect(input.value).toBe("");
  });

  it("renders custom pack image section icons and rejects malformed boundary entries", () => {
    const onSelect = vi.fn();
    const hostileUrl = ["java", "script:alert(1)"].join("");
    const packWithIcons: EmojiPickerSource = {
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
              key: "good",
              src: "https://cdn.example.test/good.webp",
              label: ":good:",
            },
          ],
        },
        {
          key: "s2",
          title: "Second",
          icon: { src: hostileUrl, alt: ":bad:" },
          items: [
            {
              kind: "image",
              key: "good-2",
              src: "https://cdn.example.test/good2.webp",
              label: ":good2:",
            },
          ],
        },
      ],
    };

    const { unmount } = render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[packWithIcons]} strings={LOCALIZED} onSelect={onSelect}>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const firstTab = screen.getByRole("tab", { name: "First" });
    const firstImg = firstTab.querySelector("img");
    expect(firstImg?.getAttribute("src")).toBe("https://cdn.example.test/pack.webp");
    expect(firstTab.textContent).not.toContain("First");

    const secondTab = screen.getByRole("tab", { name: "Second" });
    expect(secondTab.querySelector("img")).toBeNull();
    expect(secondTab.textContent).toContain("Second");
    unmount();

    const untrustedSources = [
      null,
      { key: "no-sections", label: "Broken", sections: undefined },
      {
        key: "partial",
        label: "Partial",
        sections: [
          {
            key: "null-icon",
            title: "Safe",
            icon: null,
            items: [
              {
                kind: "image",
                key: "kept",
                src: "https://cdn.example.test/kept.webp",
                label: ":kept:",
              },
              {
                kind: "image",
                key: "hostile-still",
                src: "https://cdn.example.test/valid.webp",
                stillSrc: hostileUrl,
                label: ":hostile-still:",
              },
              {
                kind: "image",
                key: "numeric-still",
                src: "https://cdn.example.test/valid.webp",
                stillSrc: 123,
                label: ":numeric-still:",
              },
              {
                kind: "image",
                key: "string-width",
                src: "https://cdn.example.test/valid.webp",
                width: "100",
                label: ":string-width:",
              },
              {
                kind: "image",
                key: "nan-height",
                src: "https://cdn.example.test/valid.webp",
                height: Number.NaN,
                label: ":nan-height:",
              },
            ],
          },
          { key: "missing-items", title: "Empty", items: undefined },
        ],
      },
    ] as unknown as ReadonlyArray<EmojiPickerSource>;

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={untrustedSources} strings={LOCALIZED} onSelect={onSelect}>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const cells = screen.getAllByRole("cell");
    expect(cells).toHaveLength(1);
    expect(cells[0]?.getAttribute("aria-label")).toBe(":kept:");
  });

  it("uses fixed column grid tracks and 2D ArrowUp/ArrowDown across partial rows", () => {
    const onSelect = vi.fn();
    const unicode = createUnicodeEmojiSource({
      locale: "en",
      recent: ["1f44d", "1f525"],
      maxRecent: 2,
      strings: LOCALIZED,
    });
    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[unicode]} strings={LOCALIZED} onSelect={onSelect}>
          <EmojiPicker.Header>
            <EmojiPicker.Search />
          </EmojiPicker.Header>
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const recentSection = screen.getByTestId("emoji-picker-section-recent");
    const recentRow = recentSection.querySelector("tr");
    expect(recentRow?.style.gridTemplateColumns).toBe("repeat(4, minmax(0, 1fr))");

    const cells = screen.getAllByRole("cell");
    const input = screen.getByRole("searchbox", { name: "Rechercher" });

    // Row 0 has indices 0, 1 (partial row in Recent); row 1 starts at index 2 (Smileys).
    cells[0]!.focus();
    fireEvent.keyDown(cells[0]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(cells[2]);

    cells[1]!.focus();
    fireEvent.keyDown(cells[1]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(cells[3]);

    fireEvent.keyDown(cells[3]!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(cells[1]);

    // From column 3 of row 1 (index 5), ArrowUp clamps to last cell of partial row 0 (index 1).
    cells[5]!.focus();
    fireEvent.keyDown(cells[5]!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(cells[1]);

    cells[0]!.focus();
    fireEvent.keyDown(cells[0]!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(input);
  });

  it("suppresses native search cancel button, wires contextmenu and onEndReached, and guards NaN", () => {
    const onSelect = vi.fn();
    const onLongPressItem = vi.fn();
    const onEndReached = vi.fn();
    const fortyKeys = Array.from(
      { length: 40 },
      (_, i) =>
        createUnicodeEmojiSource({ locale: "en", strings: LOCALIZED }).sections[0]!.items[i]!.key,
    );
    const unicode = createUnicodeEmojiSource({
      locale: "en",
      recent: fortyKeys,
      maxRecent: Number.NaN,
      strings: LOCALIZED,
    });
    const pagedSource: EmojiPickerSource = {
      ...unicode,
      onEndReached,
    };

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root
          sources={[pagedSource]}
          strings={LOCALIZED}
          onSelect={onSelect}
          onLongPressItem={onLongPressItem}
        >
          <EmojiPicker.Header>
            <EmojiPicker.Search />
          </EmojiPicker.Header>
          <EmojiPicker.Grid columns={Number.NaN} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const input = screen.getByRole("searchbox", { name: "Rechercher" });
    expect(input.className).toContain("[&::-webkit-search-cancel-button]:appearance-none");

    const recentSection = screen.getByTestId("emoji-picker-section-recent");
    expect(recentSection.querySelectorAll("td")).toHaveLength(32);
    expect(recentSection.querySelector("tr")?.style.gridTemplateColumns).toBe(
      "repeat(8, minmax(0, 1fr))",
    );

    const firstCell = screen.getAllByRole("cell")[0]!;
    fireEvent.contextMenu(firstCell);
    expect(onLongPressItem).toHaveBeenCalledTimes(1);

    const grid = screen.getByTestId("emoji-picker-grid");
    Object.defineProperty(grid, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(grid, "clientHeight", { value: 320, configurable: true });
    Object.defineProperty(grid, "scrollTop", { value: 650, writable: true, configurable: true });
    fireEvent.scroll(grid);
    expect(onEndReached).toHaveBeenCalledTimes(1);

    Object.defineProperty(grid, "scrollTop", { value: 660, writable: true, configurable: true });
    fireEvent.scroll(grid);
    expect(onEndReached).toHaveBeenCalledTimes(1);
  });
});
