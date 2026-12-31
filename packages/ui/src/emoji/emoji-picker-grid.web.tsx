import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { EmptyState } from "../components/empty-state";
import { useCn } from "../provider/ui-hooks";
import { Emoji } from "./emoji";
import { EmojiImage } from "./emoji-image";
import { useEmojiPickerContext } from "./emoji-picker-context";
import type { EmojiPickerGridProps } from "./emoji-picker-grid.types";
import { chunkItems, nextGridIndex, normalizeColumns } from "./emoji-picker-model";
import type { EmojiPickerItem, EmojiPickerSection } from "./emoji-picker.types";

type IndexedItem = { readonly item: EmojiPickerItem; readonly index: number };
type IndexedSection = {
  readonly key: string;
  readonly title: string;
  readonly count: number;
  readonly rows: ReadonlyArray<ReadonlyArray<IndexedItem>>;
};

function buildIndexedSections(
  sections: ReadonlyArray<EmojiPickerSection>,
  cols: number,
): { readonly sections: IndexedSection[]; readonly total: number } {
  let cursor = 0;
  const indexed: IndexedSection[] = [];
  for (const section of sections) {
    const items: IndexedItem[] = [];
    for (const item of section.items) {
      items.push({ item, index: cursor });
      cursor += 1;
    }
    indexed.push({
      key: section.key,
      title: section.title,
      count: section.items.length,
      rows: chunkItems(items, cols),
    });
  }
  return { sections: indexed, total: cursor };
}

/** Scrollable web emoji grid with tabular counts, concentric highlights, and roving focus. */
export function EmojiPickerGrid({
  columns = 8,
  emptyState,
  className,
  testID,
}: EmojiPickerGridProps): ReactElement {
  const cn = useCn();
  const {
    activeSource,
    activeCategory,
    categoryScrollTicket,
    query,
    results,
    selectItem,
    longPressItem,
    animate,
    strings,
    gridFocusTicket,
    requestSearchFocus,
  } = useEmojiPickerContext();
  const [focusedIndex, setFocusedIndex] = useState(0);
  const cellRefs = useRef(new Map<number, HTMLTableCellElement>());
  const sectionRefs = useRef(new Map<string, HTMLElement>());
  const endReachedHeightRef = useRef(-1);
  const cols = normalizeColumns(columns, 8);
  const searching = query.trim() !== "";

  const sections: ReadonlyArray<EmojiPickerSection> = searching
    ? results.length > 0
      ? [{ key: "results", title: strings.resultsLabel, items: results }]
      : []
    : (activeSource?.sections ?? []);

  const { sections: indexedSections, total: totalItems } = buildIndexedSections(sections, cols);
  const rowLengths = indexedSections.flatMap((section) => section.rows.map((row) => row.length));
  const activeFocused = totalItems === 0 ? 0 : Math.min(focusedIndex, totalItems - 1);

  useEffect(() => {
    if (gridFocusTicket > 0 && totalItems > 0) {
      cellRefs.current.get(0)?.focus();
    }
  }, [gridFocusTicket, totalItems]);

  useEffect(() => {
    if (categoryScrollTicket === 0 || searching || activeCategory === undefined) {
      return;
    }
    const target = sectionRefs.current.get(activeCategory);
    if (target !== undefined && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ block: "start" });
    }
  }, [activeCategory, categoryScrollTicket, searching]);

  if (searching && results.length === 0) {
    return (
      <div
        data-slot="emoji-picker-empty"
        data-testid={testID ?? "emoji-picker-grid"}
        className={cn("p-4", className)}
      >
        {emptyState ?? (
          <EmptyState title={strings.emptyTitle} description={strings.emptyDescription} />
        )}
      </div>
    );
  }

  const onEndReached = activeSource?.onEndReached;

  return (
    <div
      data-slot="emoji-picker-grid"
      data-testid={testID ?? "emoji-picker-grid"}
      onScroll={
        onEndReached === undefined
          ? undefined
          : (event) => {
              const el = event.currentTarget;
              const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
              const threshold = Math.max(48, el.clientHeight * 0.4);
              if (remaining <= threshold) {
                if (endReachedHeightRef.current !== el.scrollHeight) {
                  endReachedHeightRef.current = el.scrollHeight;
                  onEndReached();
                }
              } else {
                endReachedHeightRef.current = -1;
              }
            }
      }
      className={cn("max-h-80 overflow-y-auto px-3 pb-3", className)}
    >
      {indexedSections.map((section) => (
        <section
          key={section.key}
          data-testid={`emoji-picker-section-${section.key}`}
          ref={(node) => {
            if (node === null) {
              sectionRefs.current.delete(section.key);
            } else {
              sectionRefs.current.set(section.key, node);
            }
          }}
          className="pt-2"
        >
          <div className="flex flex-row items-center justify-between px-1 pb-1">
            <span className="text-label text-muted font-medium">{section.title}</span>
            <span
              data-testid={searching ? "emoji-picker-result-count" : undefined}
              className="text-caption text-muted tabular-nums"
            >
              {section.count}
            </span>
          </div>
          {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- ARIA APG grid pattern uses <table role="grid"> with roving-tabindex cells. */}
          <table role="grid" aria-label={section.title} className="w-full">
            <tbody className="flex flex-col gap-1">
              {section.rows.map((row) => (
                <tr
                  key={row[0]?.item.key ?? section.key}
                  className="grid gap-1"
                  style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                >
                  {row.map(({ item, index }) => (
                    <td
                      key={item.key}
                      ref={(node) => {
                        if (node === null) {
                          cellRefs.current.delete(index);
                        } else {
                          cellRefs.current.set(index, node);
                        }
                      }}
                      tabIndex={index === activeFocused ? 0 : -1}
                      aria-label={item.label}
                      onFocus={() => {
                        setFocusedIndex(index);
                      }}
                      onClick={() => {
                        selectItem(item);
                      }}
                      onContextMenu={
                        longPressItem === undefined
                          ? undefined
                          : (event) => {
                              event.preventDefault();
                              longPressItem(item);
                            }
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          selectItem(item);
                          return;
                        }
                        const next = nextGridIndex(index, event.key, rowLengths);
                        if (next === undefined) {
                          return;
                        }
                        event.preventDefault();
                        if (next === -1) {
                          requestSearchFocus();
                        } else {
                          setFocusedIndex(next);
                          cellRefs.current.get(next)?.focus();
                        }
                      }}
                      className="hover:bg-hover focus-visible:outline-ink flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl p-1 focus-visible:outline-2 focus-visible:-outline-offset-2"
                    >
                      {item.kind === "glyph" ? (
                        <Emoji glyph={item.glyph} size="md" decorative animate={animate} />
                      ) : (
                        <EmojiImage
                          src={item.src}
                          stillSrc={item.stillSrc}
                          alt={item.label}
                          size="md"
                          decorative
                          animate={animate}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
