import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { typography } from "@qntx/ui-tokens";
import { Emoji, EmojiAssetsProvider } from "@qntx/ui/emoji";
import type { EmojiAssets } from "@qntx/ui/emoji";
import { createUnicodeEmojiSource, EmojiPicker } from "@qntx/ui/emoji-picker";
import type { EmojiPickerSource, EmojiPickerStrings } from "@qntx/ui/emoji-picker";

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

const MEDIA_SVG_WIDE =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAwIiBoZWlnaHQ9IjEwMCI+PHJlY3Qgd2lkdGg9IjEwMDAiIGhlaWdodD0iMTAwIiBmaWxsPSIjM2I4MmY2Ii8+PC9zdmc+";
const MEDIA_SVG_SQUARE =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iIzEwYjk4MSIvPjwvc3ZnPg==";

type HarnessWindow = typeof globalThis & {
  __setEmojiHarnessWidth?: (width: number) => void;
  __appendEmojiHarnessItems?: (count: number) => void;
  __unmountEmojiHarness?: () => void;
  __unmountFirstSibling?: () => void;
  __unmountSecondSibling?: () => void;
};

function PacksBeforeSmileysCase({ wrap }: { readonly wrap: boolean }): ReactElement {
  const unicode = createUnicodeEmojiSource({ locale: "en", strings: STRINGS });
  const smileys = unicode.sections.find((section) => section.key === "smileys");
  const packCount = wrap ? 6 : 18;
  const packSections = Array.from({ length: packCount }, (_, i) => ({
    key: `pack-${i}`,
    title: `Saved pack ${i}`,
    kicker: wrap
      ? `Long wrapping kicker line for saved pack ${i} that spans multiple rows at 400px width`
      : "Saved pack",
    subtitle: "0 items",
    layout: "pack" as const,
    action: {
      label: "Edit",
      testID: `pack-edit-${i}`,
      onPress: () => undefined,
    },
    items: [],
  }));
  const source: EmojiPickerSource = {
    key: "packs-smileys",
    label: "Emoji",
    sections: [...packSections, ...(smileys === undefined ? [] : [smileys])],
  };
  return (
    <div style={{ width: 424 }}>
      <EmojiPicker.Root sources={[source]} strings={STRINGS} onSelect={() => undefined}>
        <EmojiPicker.Tabs />
        <EmojiPicker.Grid columns={8} />
      </EmojiPicker.Root>
    </div>
  );
}

function MediaResizeCase({
  initialWidth,
  sectionKey,
}: {
  readonly initialWidth: number;
  readonly sectionKey: string;
}): ReactElement {
  const [width, setWidth] = useState(initialWidth);
  const [itemCount, setItemCount] = useState(90);

  useEffect(() => {
    const win: HarnessWindow = globalThis;
    win.__setEmojiHarnessWidth = (nextWidth: number) => {
      setWidth(nextWidth);
    };
    win.__appendEmojiHarnessItems = (count: number) => {
      setItemCount((prev) => prev + count);
    };
    return () => {
      delete win.__setEmojiHarnessWidth;
      delete win.__appendEmojiHarnessItems;
    };
  }, []);

  const items = Array.from({ length: itemCount }, (_, i) => {
    const wide = i % 2 === 0;
    return {
      kind: "image" as const,
      key: `m-${i}`,
      src: wide ? MEDIA_SVG_WIDE : MEDIA_SVG_SQUARE,
      label: `item-${i}`,
      width: wide ? 1000 : 100,
      height: 100,
    };
  });
  const source: EmojiPickerSource = {
    key: "media",
    label: "Media",
    sections: [
      {
        key: sectionKey,
        title: "Media",
        layout: "media",
        items,
      },
    ],
    search: () => [],
  };

  return (
    <div style={{ width }}>
      <EmojiPicker.Root sources={[source]} strings={STRINGS} onSelect={() => undefined}>
        <EmojiPicker.Header>
          <EmojiPicker.Search />
        </EmojiPicker.Header>
        <EmojiPicker.Grid columns={8} className="px-0" />
      </EmojiPicker.Root>
    </div>
  );
}

function ScaledEndCase({ width }: { readonly width: number }): ReactElement {
  const [endCount, setEndCount] = useState(0);

  useEffect(() => {
    const html = document.documentElement;
    const prevFontSize = html.style.fontSize;
    const prevScale = html.style.getPropertyValue("--qntx-text-scale");
    const prevTextVars = Object.keys(typography).flatMap((name) => [
      [`--text-${name}`, html.style.getPropertyValue(`--text-${name}`)] as const,
      [
        `--text-${name}--line-height`,
        html.style.getPropertyValue(`--text-${name}--line-height`),
      ] as const,
    ]);
    html.style.fontSize = "24px";
    html.style.setProperty("--qntx-text-scale", "1.25");
    for (const [name, entry] of Object.entries(typography)) {
      html.style.setProperty(`--text-${name}`, `${entry.size * 1.25}px`);
      html.style.setProperty(`--text-${name}--line-height`, `${entry.lineHeight * 1.25}px`);
    }
    return () => {
      html.style.fontSize = prevFontSize;
      if (prevScale === "") {
        html.style.removeProperty("--qntx-text-scale");
      } else {
        html.style.setProperty("--qntx-text-scale", prevScale);
      }
      for (const [name, value] of prevTextVars) {
        if (value === "") {
          html.style.removeProperty(name);
        } else {
          html.style.setProperty(name, value);
        }
      }
    };
  }, []);

  const unicode = createUnicodeEmojiSource({ locale: "en", strings: STRINGS });
  const source: EmojiPickerSource = {
    ...unicode,
    onEndReached: () => {
      setEndCount((count) => count + 1);
    },
  };

  return (
    <div style={{ width }}>
      <span data-testid="end-reached-count">{endCount}</span>
      <EmojiPicker.Root sources={[source]} strings={STRINGS} onSelect={() => undefined}>
        <EmojiPicker.Grid columns={8} />
      </EmojiPicker.Root>
    </div>
  );
}

function WebpReplayCase({
  glyph,
  stillUrl,
  animUrl,
}: {
  readonly glyph: string;
  readonly stillUrl: string;
  readonly animUrl: string;
}): ReactElement {
  const [mounted, setMounted] = useState(true);
  useEffect(() => {
    const win: HarnessWindow = globalThis;
    win.__unmountEmojiHarness = () => {
      setMounted(false);
    };
    return () => {
      delete win.__unmountEmojiHarness;
    };
  }, []);
  const assets: EmojiAssets = {
    still: () => stillUrl,
    animated: () => animUrl,
  };
  return (
    <EmojiAssetsProvider value={assets}>
      <div className="p-4">
        {mounted ? (
          <Emoji glyph={glyph} size="2xl" animate alt={glyph} testID="replay-webp" />
        ) : null}
      </div>
    </EmojiAssetsProvider>
  );
}

function WebpSiblingsCase({
  stillUrl,
  animUrl,
}: {
  readonly stillUrl: string;
  readonly animUrl: string;
}): ReactElement {
  const [showFirst, setShowFirst] = useState(true);
  const [showSecond, setShowSecond] = useState(true);
  useEffect(() => {
    const win: HarnessWindow = globalThis;
    win.__unmountFirstSibling = () => {
      setShowFirst(false);
    };
    win.__unmountSecondSibling = () => {
      setShowSecond(false);
    };
    return () => {
      delete win.__unmountFirstSibling;
      delete win.__unmountSecondSibling;
    };
  }, []);
  const assets: EmojiAssets = {
    still: () => stillUrl,
    animated: () => animUrl,
  };
  return (
    <EmojiAssetsProvider value={assets}>
      <div data-testid="sibling-row" className="flex gap-4 p-4">
        {showFirst ? <Emoji glyph="😀" size="2xl" animate alt="😀" testID="sibling-1" /> : null}
        {showSecond ? <Emoji glyph="😀" size="2xl" animate alt="😀" testID="sibling-2" /> : null}
      </div>
    </EmojiAssetsProvider>
  );
}

export function EmojiHarness({ search }: { readonly search: string }): ReactElement {
  const params = new URLSearchParams(search);
  const testCase = params.get("case");
  if (testCase === "packs-before-smileys") {
    return <PacksBeforeSmileysCase wrap={params.get("wrap") === "1"} />;
  }
  if (testCase === "media-resize") {
    const rawWidth = Number(params.get("width") ?? "320");
    return (
      <MediaResizeCase
        initialWidth={Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : 320}
        sectionKey={params.get("sectionKey") ?? "media-sec"}
      />
    );
  }
  if (testCase === "scaled-end") {
    const rawWidth = Number(params.get("width") ?? "424");
    return <ScaledEndCase width={Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : 424} />;
  }
  if (testCase === "webp-replay") {
    return (
      <WebpReplayCase
        glyph={params.get("glyph") === "heart" ? "🫀" : "😀"}
        stillUrl={params.get("stillUrl") ?? "/__test/emoji/still.webp"}
        animUrl={params.get("animUrl") ?? "/__test/emoji/anim.webp"}
      />
    );
  }
  if (testCase === "webp-siblings") {
    return (
      <WebpSiblingsCase
        stillUrl={params.get("stillUrl") ?? "/__test/emoji/still.webp"}
        animUrl={params.get("animUrl") ?? "/__test/emoji/anim.webp"}
      />
    );
  }
  return <div data-testid="emoji-harness-unknown">Unknown case</div>;
}

export default EmojiHarness;
