// @spec EMOJI-PICKER
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { mediaRowLayout, sanitizePickerSources } from "./emoji-picker-model";
import { EmojiAssetsProvider } from "./index";
import type { EmojiAssets } from "./index";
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

function mockGridPadding(paddingPx: string): ReturnType<typeof vi.spyOn> {
  const origGetComputedStyle = globalThis.getComputedStyle;
  return vi.spyOn(globalThis, "getComputedStyle").mockImplementation((el: Element) => {
    if (el instanceof HTMLElement && el.dataset["testid"] === "emoji-picker-grid") {
      return { paddingLeft: paddingPx, paddingRight: paddingPx } as CSSStyleDeclaration;
    }
    return origGetComputedStyle(el);
  });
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
    expect(
      screen.getByTestId("emoji-picker-section-animals").querySelectorAll("td").length,
    ).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("tab", { name: "Recents" }));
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

  it("resets endReachedHeightRef when activeSource key changes with identical scrollHeight", () => {
    const onEndReachedA = vi.fn();
    const onEndReachedB = vi.fn();
    const sourceA: EmojiPickerSource = {
      key: "page-a",
      label: "Page A",
      sections: [
        {
          key: "sec-a",
          title: "Section A",
          items: [{ kind: "glyph", key: "1f600", glyph: "😀", label: "grin" }],
        },
      ],
      onEndReached: onEndReachedA,
    };
    const sourceB: EmojiPickerSource = {
      key: "page-b",
      label: "Page B",
      sections: [
        {
          key: "sec-b",
          title: "Section B",
          items: [{ kind: "glyph", key: "1f525", glyph: "🔥", label: "fire" }],
        },
      ],
      onEndReached: onEndReachedB,
    };

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[sourceA, sourceB]} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const grid = screen.getByTestId("emoji-picker-grid");
    Object.defineProperty(grid, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(grid, "clientHeight", { value: 320, configurable: true });
    Object.defineProperty(grid, "scrollTop", { value: 650, writable: true, configurable: true });

    fireEvent.scroll(grid);
    expect(onEndReachedA).toHaveBeenCalledTimes(1);
    Object.defineProperty(grid, "scrollTop", { value: 660, writable: true, configurable: true });
    fireEvent.scroll(grid);
    expect(onEndReachedA).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("tab", { name: "Page B" }));
    Object.defineProperty(grid, "scrollTop", { value: 650, writable: true, configurable: true });
    fireEvent.scroll(grid);
    expect(onEndReachedB).toHaveBeenCalledTimes(1);
    Object.defineProperty(grid, "scrollTop", { value: 660, writable: true, configurable: true });
    fireEvent.scroll(grid);
    expect(onEndReachedB).toHaveBeenCalledTimes(1);
  });

  it("shows non-searchable source sections even when a search query is active", () => {
    const unicode = createUnicodeEmojiSource({ locale: "en", strings: LOCALIZED });
    const mediaOnly: EmojiPickerSource = {
      key: "media-only",
      label: "Media",
      sections: [
        {
          key: "favs",
          title: "Saved media",
          items: [
            {
              kind: "image",
              key: "m1",
              src: "https://cdn.example.test/m1.webp",
              label: "clip one",
              width: 300,
              height: 150,
            },
          ],
        },
      ],
    };

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[unicode, mediaOnly]} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Header>
            <EmojiPicker.Search />
          </EmojiPicker.Header>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const input = screen.getByRole("searchbox", { name: "Rechercher" });
    fireEvent.change(input, { target: { value: "fire" } });
    fireEvent.click(screen.getByRole("tab", { name: "Media" }));
    expect(screen.getByTestId("emoji-picker-section-favs").textContent).toContain("Saved media");
    expect(screen.getByRole("cell", { name: "clip one" })).toBeDefined();
  });

  it("computes justified mediaRowLayout geometry matching aspect ratios and clamping", () => {
    expect(mediaRowLayout([], 404)).toStrictEqual({ height: 80, widths: [], stacked: false });
    expect(mediaRowLayout([1, 3], 404)).toStrictEqual({
      height: 100,
      widths: [100, 300],
      stacked: false,
    });
    expect(mediaRowLayout([0.5, 0.5], 404).height).toBe(240);
    expect(mediaRowLayout([0.5, 0.5], 404).stacked).toBe(false);

    const widePair = mediaRowLayout([4, 4], 404);
    expect(widePair).toStrictEqual({ height: 80, widths: [200, 200], stacked: false });
    expect(widePair.widths[0]! + widePair.widths[1]! + 4).toBeLessThanOrEqual(404);

    const equalTwoToOne = mediaRowLayout([2, 2], 260);
    expect(equalTwoToOne).toStrictEqual({ height: 80, widths: [128, 128], stacked: false });
    expect(equalTwoToOne.widths[0]! + equalTwoToOne.widths[1]! + 4).toBeLessThanOrEqual(260);

    const unequal = mediaRowLayout([500 / 100, 100 / 100], 320);
    expect(unequal.height).toBe(80);
    expect(unequal.stacked).toBe(false);
    expect(unequal.widths[0]!).toBeGreaterThanOrEqual(48);
    expect(unequal.widths[1]!).toBeGreaterThanOrEqual(48);
    expect(unequal.widths[0]! + unequal.widths[1]! + 4).toBeLessThanOrEqual(320);

    const extreme = mediaRowLayout([1e308, 1], 320);
    expect(extreme.stacked).toBe(true);
    expect(extreme.height).toBe(80);
    expect(extreme.widths).toStrictEqual([320, 320]);
    expect(extreme.widths.every((w) => Number.isFinite(w))).toBe(true);
    expect(extreme.widths.every((w) => w <= 320)).toBe(true);

    const bothExtreme = mediaRowLayout([1e308, 1e308], 320);
    expect(bothExtreme.stacked).toBe(false);
    expect(bothExtreme.widths).toStrictEqual([158, 158]);
    expect(bothExtreme.widths[0]! + bothExtreme.widths[1]! + 4).toBeLessThanOrEqual(320);

    const steepUnequal = mediaRowLayout([10, 1], 320);
    expect(steepUnequal.stacked).toBe(true);
    expect(steepUnequal.height).toBe(80);
    expect(steepUnequal.widths).toStrictEqual([320, 320]);

    const tinyWidth = mediaRowLayout([1, 1], 4);
    expect(tinyWidth.stacked).toBe(true);
    expect(tinyWidth.widths).toStrictEqual([4, 4]);

    const wide = mediaRowLayout([16 / 9], 380);
    expect(wide.stacked).toBe(false);
    expect(wide.height).toBeCloseTo(380 / (16 / 9));
    expect(wide.widths[0]).toBeCloseTo(380);
    expect(mediaRowLayout([0.5], 380)).toStrictEqual({
      height: 240,
      widths: [120],
      stacked: false,
    });
    expect(mediaRowLayout([1], 100)).toStrictEqual({
      height: 100,
      widths: [100],
      stacked: false,
    });
    const hugeSingle = mediaRowLayout([1e308], 320).widths[0]!;
    expect(Number.isFinite(hugeSingle)).toBe(true);
    expect(hugeSingle).toBeLessThanOrEqual(320);
    const tinySingle = mediaRowLayout([1e-308], 320).widths[0]!;
    expect(Number.isFinite(tinySingle)).toBe(true);
    expect(tinySingle).toBeLessThanOrEqual(320);
    const narrowSingle = mediaRowLayout([2], 4).widths[0]!;
    expect(Number.isFinite(narrowSingle)).toBe(true);
    expect(narrowSingle).toBeLessThanOrEqual(4);
    expect(mediaRowLayout([Number.NaN, -2], 404)).toStrictEqual({
      height: 200,
      widths: [200, 200],
      stacked: false,
    });
  });

  it("fits unequal, extreme, and odd media items cleanly within the web grid", () => {
    const onSelect = vi.fn();
    const mediaSource: EmojiPickerSource = {
      key: "media-fit",
      label: "Media Fit",
      sections: [
        {
          key: "fit-sec",
          title: "Fit",
          layout: "media",
          items: [
            {
              kind: "image",
              key: "u1",
              src: "https://cdn.example.test/u1.webp",
              label: "u-wide",
              width: 500,
              height: 100,
            },
            {
              kind: "image",
              key: "u2",
              src: "https://cdn.example.test/u2.webp",
              label: "u-square",
              width: 100,
              height: 100,
            },
            {
              kind: "image",
              key: "e1",
              src: "https://cdn.example.test/e1.webp",
              label: "e-huge",
              width: 1e308,
              height: 1,
            },
            {
              kind: "image",
              key: "e2",
              src: "https://cdn.example.test/e2.webp",
              label: "e-unit",
              width: 1,
              height: 1,
            },
            {
              kind: "image",
              key: "odd",
              src: "https://cdn.example.test/odd.webp",
              label: "odd-last",
              width: 300,
              height: 100,
            },
          ],
        },
      ],
    };

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[mediaSource]} strings={LOCALIZED} onSelect={onSelect}>
          <EmojiPicker.Grid columns={8} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const rows = screen.getByTestId("emoji-picker-section-fit-sec").querySelectorAll("tr");
    expect(rows).toHaveLength(4);
    expect(rows[0]?.querySelectorAll("td")).toHaveLength(2);
    expect(rows[1]?.querySelectorAll("td")).toHaveLength(1);
    expect(rows[2]?.querySelectorAll("td")).toHaveLength(1);
    expect(rows[3]?.querySelectorAll("td")).toHaveLength(1);

    const uWide = screen.getByRole("cell", { name: "u-wide" });
    const uSquare = screen.getByRole("cell", { name: "u-square" });
    const wWide = Number(uWide.style.width.replace("px", ""));
    const wSquare = Number(uSquare.style.width.replace("px", ""));
    expect(Number.isFinite(wWide)).toBe(true);
    expect(Number.isFinite(wSquare)).toBe(true);
    expect(wWide + wSquare + 4).toBeLessThanOrEqual(320);

    const eHuge = screen.getByRole("cell", { name: "e-huge" });
    const eUnit = screen.getByRole("cell", { name: "e-unit" });
    expect(Number.isFinite(Number(eHuge.style.width.replace("px", "")))).toBe(true);
    expect(Number.isFinite(Number(eUnit.style.width.replace("px", "")))).toBe(true);
    expect(Number(eHuge.style.width.replace("px", ""))).toBeLessThanOrEqual(320);
    expect(Number(eUnit.style.width.replace("px", ""))).toBeLessThanOrEqual(320);

    const oddCell = screen.getByRole("cell", { name: "odd-last" });
    expect(Number.isFinite(Number(oddCell.style.width.replace("px", "")))).toBe(true);
    expect(Number(oddCell.style.width.replace("px", ""))).toBeLessThanOrEqual(320);

    for (const cell of [uWide, uSquare, eHuge, eUnit, oddCell]) {
      fireEvent.click(cell);
    }
    expect(onSelect).toHaveBeenCalledTimes(5);
  });

  it("navigates stacked media pairs vertically across resize transitions on web", () => {
    const callbacks: ResizeObserverCallback[] = [];
    class ControlledResizeObserver implements ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(callback);
      }
      observe(): void {
        // controlled manually by test
      }
      unobserve(): void {
        // controlled manually by test
      }
      disconnect(): void {
        // controlled manually by test
      }
    }
    vi.stubGlobal("ResizeObserver", ControlledResizeObserver);
    const styleSpy = mockGridPadding("0px");

    try {
      const mediaSource: EmojiPickerSource = {
        key: "stacked-nav",
        label: "Stacked",
        sections: [
          {
            key: "stack-sec",
            title: "Stack",
            layout: "media",
            items: [
              {
                kind: "image",
                key: "s1",
                src: "https://cdn.example.test/s1.webp",
                label: "item-0",
                width: 1000,
                height: 100,
              },
              {
                kind: "image",
                key: "s2",
                src: "https://cdn.example.test/s2.webp",
                label: "item-1",
                width: 100,
                height: 100,
              },
              {
                kind: "image",
                key: "s3",
                src: "https://cdn.example.test/s3.webp",
                label: "item-2",
                width: 300,
                height: 100,
              },
            ],
          },
        ],
        search: () => [],
      };

      render(
        <UiProvider strings={testStrings}>
          <EmojiPicker.Root sources={[mediaSource]} strings={LOCALIZED} onSelect={vi.fn()}>
            <EmojiPicker.Header>
              <EmojiPicker.Search />
            </EmojiPicker.Header>
            <EmojiPicker.Grid columns={8} />
          </EmojiPicker.Root>
        </UiProvider>,
      );

      const grid = screen.getByTestId("emoji-picker-grid");
      const input = screen.getByRole("searchbox", { name: "Rechercher" });
      let currentWidth = 320;
      Object.defineProperty(grid, "clientWidth", {
        get: () => currentWidth,
        configurable: true,
      });

      const triggerResize = (nextWidth: number): void => {
        currentWidth = nextWidth;
        act(() => {
          for (const cb of callbacks) {
            cb([], {} as ResizeObserver);
          }
        });
      };

      triggerResize(320);
      let rows = screen.getByTestId("emoji-picker-section-stack-sec").querySelectorAll("tr");
      expect(rows).toHaveLength(3);
      expect(rows[0]?.querySelectorAll("td")).toHaveLength(1);
      expect(rows[1]?.querySelectorAll("td")).toHaveLength(1);
      expect(rows[2]?.querySelectorAll("td")).toHaveLength(1);

      const c0 = screen.getByRole("cell", { name: "item-0" });
      const c1 = screen.getByRole("cell", { name: "item-1" });
      const c2 = screen.getByRole("cell", { name: "item-2" });

      c0.focus();
      fireEvent.keyDown(c0, { key: "ArrowDown" });
      expect(document.activeElement).toBe(c1);
      fireEvent.keyDown(c1, { key: "ArrowDown" });
      expect(document.activeElement).toBe(c2);
      fireEvent.keyDown(c2, { key: "ArrowUp" });
      expect(document.activeElement).toBe(c1);
      fireEvent.keyDown(c1, { key: "ArrowUp" });
      expect(document.activeElement).toBe(c0);
      fireEvent.keyDown(c0, { key: "ArrowUp" });
      expect(document.activeElement).toBe(input);

      c0.focus();
      fireEvent.keyDown(c0, { key: "ArrowRight" });
      expect(document.activeElement).toBe(c1);
      fireEvent.keyDown(c1, { key: "ArrowRight" });
      expect(document.activeElement).toBe(c2);

      triggerResize(600);
      rows = screen.getByTestId("emoji-picker-section-stack-sec").querySelectorAll("tr");
      expect(rows).toHaveLength(2);
      expect(rows[0]?.querySelectorAll("td")).toHaveLength(2);
      expect(rows[1]?.querySelectorAll("td")).toHaveLength(1);

      const p0 = screen.getByRole("cell", { name: "item-0" });
      const p1 = screen.getByRole("cell", { name: "item-1" });
      const p2 = screen.getByRole("cell", { name: "item-2" });
      p0.focus();
      fireEvent.keyDown(p0, { key: "ArrowDown" });
      expect(document.activeElement).toBe(p2);
      p0.focus();
      fireEvent.keyDown(p0, { key: "ArrowRight" });
      expect(document.activeElement).toBe(p1);
      fireEvent.keyDown(p1, { key: "ArrowUp" });
      expect(document.activeElement).toBe(input);

      triggerResize(320);
      rows = screen.getByTestId("emoji-picker-section-stack-sec").querySelectorAll("tr");
      expect(rows).toHaveLength(3);
      const s0 = screen.getByRole("cell", { name: "item-0" });
      const s1 = screen.getByRole("cell", { name: "item-1" });
      s0.focus();
      fireEvent.keyDown(s0, { key: "ArrowDown" });
      expect(document.activeElement).toBe(s1);
    } finally {
      styleSpy.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("preserves grid focus across media stacking reflows without stealing search focus", () => {
    const callbacks: ResizeObserverCallback[] = [];
    class ControlledResizeObserver implements ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(callback);
      }
      observe(): void {
        // controlled manually by test
      }
      unobserve(): void {
        // controlled manually by test
      }
      disconnect(): void {
        // controlled manually by test
      }
    }
    vi.stubGlobal("ResizeObserver", ControlledResizeObserver);
    const styleSpy = mockGridPadding("0px");

    try {
      const mediaSource: EmojiPickerSource = {
        key: "reflow-focus",
        label: "Reflow",
        sections: [
          {
            key: "rf-sec",
            title: "Reflow",
            layout: "media",
            items: [
              {
                kind: "image",
                key: "r1",
                src: "https://cdn.example.test/r1.webp",
                label: "item-0",
                width: 1000,
                height: 100,
              },
              {
                kind: "image",
                key: "r2",
                src: "https://cdn.example.test/r2.webp",
                label: "item-1",
                width: 100,
                height: 100,
              },
              {
                kind: "image",
                key: "r3",
                src: "https://cdn.example.test/r3.webp",
                label: "item-2",
                width: 300,
                height: 100,
              },
            ],
          },
        ],
        search: () => [],
      };

      render(
        <UiProvider strings={testStrings}>
          <EmojiPicker.Root sources={[mediaSource]} strings={LOCALIZED} onSelect={vi.fn()}>
            <EmojiPicker.Header>
              <EmojiPicker.Search />
            </EmojiPicker.Header>
            <EmojiPicker.Grid columns={8} />
          </EmojiPicker.Root>
        </UiProvider>,
      );

      const grid = screen.getByTestId("emoji-picker-grid");
      const input = screen.getByRole("searchbox", { name: "Rechercher" });
      let currentWidth = 320;
      Object.defineProperty(grid, "clientWidth", {
        get: () => currentWidth,
        configurable: true,
      });

      const triggerResize = (nextWidth: number): void => {
        currentWidth = nextWidth;
        act(() => {
          for (const cb of callbacks) {
            cb([], {} as ResizeObserver);
          }
        });
      };

      triggerResize(320);
      screen.getByRole("cell", { name: "item-1" }).focus();
      expect(document.activeElement).toBe(screen.getByRole("cell", { name: "item-1" }));

      triggerResize(600);
      const widenedItem1 = screen.getByRole("cell", { name: "item-1" });
      expect(document.activeElement).toBe(widenedItem1);
      fireEvent.keyDown(widenedItem1, { key: "ArrowLeft" });
      expect(document.activeElement).toBe(screen.getByRole("cell", { name: "item-0" }));

      widenedItem1.focus();
      triggerResize(320);
      const narrowedItem1 = screen.getByRole("cell", { name: "item-1" });
      expect(document.activeElement).toBe(narrowedItem1);
      fireEvent.keyDown(narrowedItem1, { key: "ArrowDown" });
      expect(document.activeElement).toBe(screen.getByRole("cell", { name: "item-2" }));

      input.focus();
      triggerResize(600);
      expect(document.activeElement).toBe(input);
      triggerResize(320);
      expect(document.activeElement).toBe(input);
    } finally {
      styleSpy.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("measures computed horizontal padding and uses pixel media gaps on web", () => {
    const callbacks: ResizeObserverCallback[] = [];
    class ControlledResizeObserver implements ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(callback);
      }
      observe(): void {
        // controlled manually by test
      }
      unobserve(): void {
        // controlled manually by test
      }
      disconnect(): void {
        // controlled manually by test
      }
    }
    vi.stubGlobal("ResizeObserver", ControlledResizeObserver);
    const styleSpy = mockGridPadding("32px");

    try {
      const mediaSource: EmojiPickerSource = {
        key: "padded-media",
        label: "Padded",
        sections: [
          {
            key: "pad-sec",
            title: "Pad",
            layout: "media",
            items: [
              {
                kind: "image",
                key: "a1",
                src: "https://cdn.example.test/a1.webp",
                label: "sq-1",
                width: 100,
                height: 100,
              },
              {
                kind: "image",
                key: "a2",
                src: "https://cdn.example.test/a2.webp",
                label: "sq-2",
                width: 100,
                height: 100,
              },
            ],
          },
        ],
      };

      render(
        <UiProvider strings={testStrings}>
          <EmojiPicker.Root sources={[mediaSource]} strings={LOCALIZED} onSelect={vi.fn()}>
            <EmojiPicker.Grid columns={8} className="px-8" />
          </EmojiPicker.Root>
        </UiProvider>,
      );

      const grid = screen.getByTestId("emoji-picker-grid");
      Object.defineProperty(grid, "clientWidth", { value: 344, configurable: true });
      act(() => {
        for (const cb of callbacks) {
          cb([], {} as ResizeObserver);
        }
      });

      const cell1 = screen.getByRole("cell", { name: "sq-1" });
      const cell2 = screen.getByRole("cell", { name: "sq-2" });
      expect(cell1.style.width).toBe("138px");
      expect(cell2.style.width).toBe("138px");
      const row = screen.getByTestId("emoji-picker-section-pad-sec").querySelector("tr")!;
      expect(row.style.gap).toBe("4px");
    } finally {
      styleSpy.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("preserves empty actionable pack headers without an empty grid while keeping ordinary empty sources", () => {
    const onEdit = vi.fn();
    const onRemove = vi.fn();
    const packsSource: EmojiPickerSource = {
      key: "packs",
      label: "Packs",
      sections: [
        {
          key: "empty-edit-pack",
          title: "Saved Empty",
          layout: "pack",
          action: { label: "Edit", testID: "empty-edit", onPress: onEdit },
          items: [],
        },
        {
          key: "empty-remove-pack",
          title: "Locked Empty",
          layout: "pack",
          action: {
            label: "Remove",
            testID: "empty-remove",
            disabled: true,
            onPress: onRemove,
          },
          items: [],
        },
        {
          key: "no-action-empty",
          title: "Drop Me",
          layout: "pack",
          items: [],
        },
      ],
    };
    const emptySource: EmojiPickerSource = {
      key: "ordinary-empty",
      label: "Empty",
      sections: [],
      empty: { title: "Nothing here", description: "Add items" },
    };

    const sanitized = sanitizePickerSources([packsSource]);
    expect(sanitized[0]?.sections.map((section) => section.key)).toStrictEqual([
      "empty-edit-pack",
      "empty-remove-pack",
    ]);

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root
          sources={[packsSource, emptySource]}
          strings={LOCALIZED}
          onSelect={vi.fn()}
        >
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={8} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const editSection = screen.getByTestId("emoji-picker-section-empty-edit-pack");
    expect(editSection.textContent).toContain("Saved Empty");
    expect(editSection.querySelector('table[role="grid"]')).toBeNull();
    fireEvent.click(screen.getByTestId("empty-edit"));
    expect(onEdit).toHaveBeenCalledTimes(1);

    const removeSection = screen.getByTestId("emoji-picker-section-empty-remove-pack");
    expect(removeSection.textContent).toContain("Locked Empty");
    expect(removeSection.querySelector('table[role="grid"]')).toBeNull();
    fireEvent.click(screen.getByTestId("empty-remove"));
    expect(onRemove).not.toHaveBeenCalled();

    expect(screen.queryByTestId("emoji-picker-section-no-action-empty")).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Empty" }));
    expect(screen.getByText("Nothing here")).toBeDefined();
  });

  it("consumes each ArrowDown focus ticket once across query updates and pagination", () => {
    const unicode = createUnicodeEmojiSource({ locale: "en", strings: LOCALIZED });
    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[unicode]} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Header>
            <EmojiPicker.Search />
          </EmojiPicker.Header>
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const input = screen.getByRole("searchbox", { name: "Rechercher" });
    input.focus();
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const firstCell = screen.getByTestId("emoji-picker-grid").querySelectorAll("td")[0]!;
    expect(document.activeElement).toBe(firstCell);

    fireEvent.keyDown(firstCell, { key: "ArrowUp" });
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: "fire" } });
    expect(document.activeElement).toBe(input);

    const pagedItems = (count: number): EmojiPickerSource => ({
      key: "paged",
      label: "Paged",
      sections: [
        {
          key: "p",
          title: "Items",
          items: Array.from({ length: count }, (_, idx) => ({
            kind: "glyph" as const,
            key: `k-${idx}`,
            glyph: "😀",
            label: `item-${idx}`,
          })),
        },
      ],
    });
    const paged = render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[pagedItems(2)]} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Header>
            <EmojiPicker.Search />
          </EmojiPicker.Header>
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );
    const pagedInput = paged.getByRole("searchbox", { name: "Rechercher" });
    pagedInput.focus();
    fireEvent.keyDown(pagedInput, { key: "ArrowDown" });
    const cell0 = paged.getByRole("cell", { name: "item-0" });
    fireEvent.keyDown(cell0, { key: "ArrowRight" });
    const cell1 = paged.getByRole("cell", { name: "item-1" });
    expect(document.activeElement).toBe(cell1);

    paged.rerender(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[pagedItems(4)]} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Header>
            <EmojiPicker.Search />
          </EmojiPicker.Header>
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );
    expect(document.activeElement).toBe(paged.getByRole("cell", { name: "item-1" }));
    paged.unmount();
  });

  it("renders pack layout, media justified rows, section metadata/action, loading, and source empty state", () => {
    const onEdit = vi.fn();
    const onDisabled = vi.fn();
    const packSource: EmojiPickerSource = {
      key: "packs",
      label: "Packs",
      loading: true,
      search: () => [
        { kind: "image", key: "o1", src: "https://cdn.example.test/o1.webp", label: ":o1:" },
      ],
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

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root
          sources={[packSource, mediaSource, emptySource]}
          strings={LOCALIZED}
          onSelect={vi.fn()}
        >
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={8} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const p1 = screen.getByTestId("emoji-picker-section-p1");
    expect(p1.textContent).toContain("Custom");
    expect(p1.textContent).toContain("2 items");
    expect(p1.querySelector("tr")?.style.gridTemplateColumns).toBe("repeat(4, minmax(0, 1fr))");
    fireEvent.click(screen.getByTestId("edit-owls"));
    expect(onEdit).toHaveBeenCalledTimes(1);

    const disabledAction = screen.getByTestId("rm-friends");
    fireEvent.click(disabledAction);
    expect(onDisabled).not.toHaveBeenCalled();

    expect(screen.getByTestId("emoji-picker-loading")).toBeDefined();

    const searchRender = render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[packSource]} strings={LOCALIZED} query="o1" onSelect={vi.fn()}>
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );
    expect(screen.queryAllByTestId("emoji-picker-loading")).toHaveLength(1);
    searchRender.unmount();

    fireEvent.click(screen.getByRole("tab", { name: "GIFs" }));
    const mediaCell1 = screen.getByRole("cell", { name: "wide gif" });
    const mediaCell2 = screen.getByRole("cell", { name: "square gif" });
    expect(mediaCell1.style.width).not.toBe("");
    expect(mediaCell1.style.height).toBe(mediaCell2.style.height);
    expect(Number(mediaCell1.style.width.replace("px", ""))).toBeGreaterThan(
      Number(mediaCell2.style.width.replace("px", "")),
    );

    fireEvent.click(screen.getByRole("tab", { name: "Empty" }));
    expect(screen.getByText("No GIFs yet")).toBeDefined();
    expect(screen.getByText("Save one to see it here")).toBeDefined();
  });

  it("sanitizes malformed layout, action, kicker, subtitle, and empty fields safely", () => {
    const hostile = [
      {
        key: "bad-source",
        label: "Bad",
        loading: "yes",
        empty: { title: "   ", description: 42 },
        sections: [
          {
            key: "s1",
            title: "Safe",
            layout: "bogus",
            kicker: 123,
            subtitle: "  ",
            action: { label: "Broken", onPress: "nope" },
            items: [{ kind: "glyph", key: "1f600", glyph: "😀", label: "grin" }],
          },
          {
            key: "s2",
            title: "NoLabelAction",
            action: { label: "", onPress: vi.fn() },
            items: [{ kind: "glyph", key: "1f525", glyph: "🔥", label: "fire" }],
          },
        ],
      } as unknown as EmojiPickerSource,
    ];
    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={hostile} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );
    expect(screen.queryByTestId("emoji-picker-loading")).toBeNull();
    expect(screen.queryByRole("button", { name: "Broken" })).toBeNull();
    const s1 = screen.getByTestId("emoji-picker-section-s1");
    expect(s1.querySelector("tr")?.style.gridTemplateColumns).toBe("repeat(4, minmax(0, 1fr))");
  });

  it("windows the full Unicode catalog on cold open and updates the window on category jump and scroll", async () => {
    const onSelect = vi.fn();
    const onEndReached = vi.fn();
    const stillSpy = vi.fn((sha256: string) => `/emoji/160/${sha256}.webp`);
    const assets: EmojiAssets = {
      still: stillSpy,
      animated: () => undefined,
    };
    const baseUnicode = createUnicodeEmojiSource({ locale: "en", strings: LOCALIZED });
    const totalCatalogItems = baseUnicode.sections.reduce(
      (sum, section) => sum + section.items.length,
      0,
    );
    expect(totalCatalogItems).toBeGreaterThanOrEqual(1800);

    const unicode: EmojiPickerSource = {
      ...baseUnicode,
      onEndReached,
    };

    render(
      <UiProvider strings={testStrings}>
        <EmojiAssetsProvider value={assets}>
          <EmojiPicker.Root sources={[unicode]} strings={LOCALIZED} onSelect={onSelect}>
            <EmojiPicker.Header>
              <EmojiPicker.Search />
            </EmojiPicker.Header>
            <EmojiPicker.Tabs />
            <EmojiPicker.Grid columns={8} />
          </EmojiPicker.Root>
        </EmojiAssetsProvider>
      </UiProvider>,
    );

    const grid = screen.getByTestId("emoji-picker-grid");
    const initialCells = screen.getAllByRole("cell");
    expect(initialCells.length).toBeGreaterThan(0);
    expect(initialCells.length).toBeLessThan(120);
    await waitFor(() => {
      const imgs = grid.querySelectorAll("img").length;
      expect(imgs).toBeGreaterThan(0);
      expect(imgs).toBeLessThan(120);
    });
    expect(stillSpy.mock.calls.length).toBeGreaterThan(0);
    expect(stillSpy.mock.calls.length).toBeLessThan(120);
    expect(screen.getByTestId("emoji-picker-section-animals").querySelectorAll("td")).toHaveLength(
      0,
    );
    expect(screen.getByTestId("emoji-picker-section-animals").querySelectorAll("img")).toHaveLength(
      0,
    );
    expect(screen.getByTestId("emoji-picker-section-flags").querySelectorAll("td")).toHaveLength(0);
    expect(screen.getByTestId("emoji-picker-section-flags").querySelectorAll("img")).toHaveLength(
      0,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Animaux" }));
    const animalsCells = screen.getByTestId("emoji-picker-section-animals").querySelectorAll("td");
    expect(animalsCells.length).toBeGreaterThan(0);
    expect(screen.getByTestId("emoji-picker-section-smileys").querySelectorAll("td")).toHaveLength(
      0,
    );
    expect(screen.getAllByRole("cell").length).toBeLessThan(160);
    expect([...animalsCells].some((cell) => cell.tabIndex === 0)).toBe(true);

    fireEvent.click(animalsCells[0]!);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({
        kind: "glyph",
        label: animalsCells[0]!.getAttribute("aria-label"),
      }),
    );

    const spacerHeight = [...grid.querySelectorAll<HTMLElement>('div[aria-hidden="true"]')].reduce(
      (sum, el) => sum + Number(el.style.height.replace("px", "")),
      0,
    );
    expect(spacerHeight).toBeGreaterThan(1000);
    Object.defineProperty(grid, "scrollHeight", { value: spacerHeight, configurable: true });
    Object.defineProperty(grid, "clientHeight", { value: 320, configurable: true });
    Object.defineProperty(grid, "scrollTop", { value: 2400, writable: true, configurable: true });
    fireEvent.scroll(grid);
    expect(screen.getByTestId("emoji-picker-section-smileys").querySelectorAll("td")).toHaveLength(
      0,
    );
    expect(screen.getAllByRole("cell").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("cell").length).toBeLessThan(160);

    Object.defineProperty(grid, "scrollTop", {
      value: Math.max(0, spacerHeight - 320),
      writable: true,
      configurable: true,
    });
    fireEvent.scroll(grid);
    expect(onEndReached).toHaveBeenCalledTimes(1);
  });

  it("supports Home, End, and ArrowDown from search across virtualized Unicode rows", () => {
    const unicode = createUnicodeEmojiSource({ locale: "en", strings: LOCALIZED });
    const allItems = unicode.sections.flatMap((section) => section.items);
    const firstItem = allItems[0]!;
    const lastItem = allItems.at(-1)!;

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[unicode]} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Header>
            <EmojiPicker.Search />
          </EmojiPicker.Header>
          <EmojiPicker.Tabs />
          <EmojiPicker.Grid columns={8} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const firstCell = screen.getByRole("cell", { name: firstItem.label });
    firstCell.focus();
    fireEvent.keyDown(firstCell, { key: "End" });
    const endCell = screen.getByRole("cell", { name: lastItem.label });
    expect(document.activeElement).toBe(endCell);

    fireEvent.keyDown(endCell, { key: "Home" });
    const homeCell = screen.getByRole("cell", { name: firstItem.label });
    expect(document.activeElement).toBe(homeCell);

    fireEvent.click(screen.getByRole("tab", { name: "Animaux" }));
    expect(screen.getByTestId("emoji-picker-section-smileys").querySelectorAll("td")).toHaveLength(
      0,
    );
    const input = screen.getByRole("searchbox", { name: "Rechercher" });
    input.focus();
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("cell", { name: firstItem.label }));
  });

  it("gates onEndReached on entry and item-count growth rather than fluctuating scrollHeight", () => {
    const onEndReached = vi.fn();
    const makeSource = (count: number): EmojiPickerSource => ({
      key: "paged-growth",
      label: "Paged",
      sections: [
        {
          key: "p",
          title: "Items",
          items: Array.from({ length: count }, (_, idx) => ({
            kind: "glyph" as const,
            key: `item-${idx}`,
            glyph: "😀",
            label: `item-${idx}`,
          })),
        },
      ],
      onEndReached,
    });

    const { rerender } = render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[makeSource(16)]} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const grid = screen.getByTestId("emoji-picker-grid");
    Object.defineProperty(grid, "clientHeight", { value: 320, configurable: true });
    let currentHeight = 1000;
    Object.defineProperty(grid, "scrollHeight", {
      get: () => currentHeight,
      configurable: true,
    });
    Object.defineProperty(grid, "scrollTop", { value: 650, writable: true, configurable: true });

    fireEvent.scroll(grid);
    expect(onEndReached).toHaveBeenCalledTimes(1);

    // Simulated scrollHeight jitter without new items must NOT re-trigger pagination.
    currentHeight = 1048;
    fireEvent.scroll(grid);
    currentHeight = 992;
    fireEvent.scroll(grid);
    expect(onEndReached).toHaveBeenCalledTimes(1);

    // Scrolling up and back down with no new items must still not duplicate the page load.
    Object.defineProperty(grid, "scrollTop", { value: 0, writable: true, configurable: true });
    fireEvent.scroll(grid);
    Object.defineProperty(grid, "scrollTop", { value: 650, writable: true, configurable: true });
    fireEvent.scroll(grid);
    expect(onEndReached).toHaveBeenCalledTimes(1);

    // Once item count actually grows, entering the end zone triggers the next page once.
    rerender(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[makeSource(24)]} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Grid columns={4} />
        </EmojiPicker.Root>
      </UiProvider>,
    );
    fireEvent.scroll(grid);
    expect(onEndReached).toHaveBeenCalledTimes(2);
  });

  it("handles section key 'constructor' without collapsing spacer height or breaking End", () => {
    const source = makeAlternatingMediaSource("ctor-src", "constructor", 90);

    render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root sources={[source]} strings={LOCALIZED} onSelect={vi.fn()}>
          <EmojiPicker.Grid columns={8} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const grid = screen.getByTestId("emoji-picker-grid");
    const spacerHeight = [...grid.querySelectorAll<HTMLElement>('div[aria-hidden="true"]')].reduce(
      (sum, el) => sum + Number(el.style.height.replace("px", "")),
      0,
    );
    expect(Number.isFinite(spacerHeight)).toBe(true);
    expect(spacerHeight).toBeGreaterThan(1000);

    const firstCell = screen.getByRole("cell", { name: "item-0" });
    firstCell.focus();
    fireEvent.keyDown(firstCell, { key: "End" });
    expect(document.activeElement).toBe(screen.getByRole("cell", { name: "item-89" }));
  });

  it("does not jump back to evicted item-0 when pagination appends items under same keys", () => {
    const { rerender } = render(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root
          sources={[makeAlternatingMediaSource("media", "media-sec", 90)]}
          strings={LOCALIZED}
          onSelect={vi.fn()}
        >
          <EmojiPicker.Grid columns={8} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    const firstCell = screen.getByRole("cell", { name: "item-0" });
    firstCell.focus();

    const grid = screen.getByTestId("emoji-picker-grid");
    Object.defineProperty(grid, "clientHeight", { value: 320, configurable: true });
    Object.defineProperty(grid, "scrollHeight", { value: 7600, configurable: true });
    Object.defineProperty(grid, "scrollTop", { value: 7280, writable: true, configurable: true });
    fireEvent.scroll(grid);

    expect(screen.queryByRole("cell", { name: "item-0" })).toBeNull();
    expect(screen.getByRole("cell", { name: "item-89" })).toBeDefined();

    rerender(
      <UiProvider strings={testStrings}>
        <EmojiPicker.Root
          sources={[makeAlternatingMediaSource("media", "media-sec", 100)]}
          strings={LOCALIZED}
          onSelect={vi.fn()}
        >
          <EmojiPicker.Grid columns={8} />
        </EmojiPicker.Root>
      </UiProvider>,
    );

    expect(grid.scrollTop).toBe(7280);
    expect(screen.queryByRole("cell", { name: "item-0" })).toBeNull();
    expect(screen.getByRole("cell", { name: "item-89" })).toBeDefined();
  });

  it("adapts rendered columns downward when measured scaled minWidth exceeds track width", () => {
    const unicode = createUnicodeEmojiSource({ locale: "en", strings: LOCALIZED });
    const restore = mockScaledGridMetrics(320);
    try {
      render(
        <UiProvider strings={testStrings}>
          <EmojiPicker.Root sources={[unicode]} strings={LOCALIZED} onSelect={vi.fn()}>
            <EmojiPicker.Grid columns={8} />
          </EmojiPicker.Root>
        </UiProvider>,
      );

      const firstRow = screen.getByTestId("emoji-picker-grid").querySelector("tr");
      expect(firstRow?.style.gridTemplateColumns).toBe("repeat(4, minmax(0, 1fr))");
    } finally {
      restore();
    }
  });

  it("does not snap scrollTop back to focused item-0 when ResizeObserver fires after scrolling away", () => {
    const callbacks: ResizeObserverCallback[] = [];
    class ControlledResizeObserver implements ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(callback);
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal("ResizeObserver", ControlledResizeObserver);
    const restore = mockDynamicGridWidth(320);
    try {
      render(
        <UiProvider strings={testStrings}>
          <EmojiPicker.Root
            sources={[makeAlternatingMediaSource("media", "media-sec", 90)]}
            strings={LOCALIZED}
            onSelect={vi.fn()}
          >
            <EmojiPicker.Grid columns={8} />
          </EmojiPicker.Root>
        </UiProvider>,
      );

      const grid = screen.getByTestId("emoji-picker-grid");
      const firstCell = screen.getByRole("cell", { name: "item-0" });
      firstCell.focus();

      // Simulate scrolling far away before the async scroll event has unmounted item-0.
      Object.defineProperty(grid, "scrollTop", { value: 7280, writable: true, configurable: true });
      restore.setWidth(600);
      act(() => {
        for (const cb of callbacks) {
          cb([], {} as ResizeObserver);
        }
      });

      expect(grid.scrollTop).toBe(7280);
    } finally {
      restore.cleanup();
      vi.unstubAllGlobals();
    }
  });
});

function mockDynamicGridWidth(initialWidth: number): {
  readonly setWidth: (width: number) => void;
  readonly cleanup: () => void;
} {
  let currentWidth = initialWidth;
  const origClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  Object.defineProperty(HTMLDivElement.prototype, "clientWidth", {
    configurable: true,
    get() {
      return (this as HTMLElement).dataset["testid"] === "emoji-picker-grid" ? currentWidth : 0;
    },
  });
  return {
    setWidth: (width: number) => {
      currentWidth = width;
    },
    cleanup: () => {
      if (origClientWidth === undefined) {
        Reflect.deleteProperty(HTMLDivElement.prototype, "clientWidth");
      } else {
        Object.defineProperty(HTMLDivElement.prototype, "clientWidth", origClientWidth);
      }
    },
  };
}

function makeAlternatingMediaSource(
  sourceKey: string,
  sectionKey: string,
  count: number,
): EmojiPickerSource {
  return {
    key: sourceKey,
    label: "Media",
    sections: [
      {
        key: sectionKey,
        title: "Media",
        layout: "media",
        items: Array.from({ length: count }, (_, i) => ({
          kind: "image" as const,
          key: `m-${i}`,
          src: "https://cdn.example.test/m.webp",
          label: `item-${i}`,
          width: i % 2 === 0 ? 1000 : 100,
          height: 100,
        })),
      },
    ],
  };
}

function overrideStyle(
  base: CSSStyleDeclaration,
  overrides: Record<string, string>,
): CSSStyleDeclaration {
  return new Proxy(base, {
    get(target, prop, receiver) {
      if (typeof prop === "string" && prop in overrides) {
        return overrides[prop];
      }
      return Reflect.get(target, prop, receiver) as unknown;
    },
  });
}

function mockScaledGridMetrics(gridClientWidth: number): () => void {
  const origGetComputedStyle = globalThis.getComputedStyle.bind(globalThis);
  const styleSpy = vi.spyOn(globalThis, "getComputedStyle").mockImplementation((el, pseudo) => {
    const base = origGetComputedStyle(el, pseudo);
    if (el instanceof HTMLDivElement && el.dataset["testid"] === "emoji-picker-grid") {
      return overrideStyle(base, {
        paddingTop: "0px",
        paddingLeft: "18px",
        paddingRight: "18px",
      });
    }
    if (el instanceof HTMLTableCellElement) {
      return overrideStyle(base, { minWidth: "66px" });
    }
    if (el instanceof HTMLTableRowElement) {
      return overrideStyle(base, { columnGap: "6px", rowGap: "6px" });
    }
    if (el instanceof HTMLTableSectionElement) {
      return overrideStyle(base, { rowGap: "6px" });
    }
    return base;
  });
  const origClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  Object.defineProperty(HTMLDivElement.prototype, "clientWidth", {
    configurable: true,
    get() {
      return (this as HTMLElement).dataset["testid"] === "emoji-picker-grid" ? gridClientWidth : 0;
    },
  });
  return () => {
    styleSpy.mockRestore();
    if (origClientWidth === undefined) {
      Reflect.deleteProperty(HTMLDivElement.prototype, "clientWidth");
    } else {
      Object.defineProperty(HTMLDivElement.prototype, "clientWidth", origClientWidth);
    }
  };
}
