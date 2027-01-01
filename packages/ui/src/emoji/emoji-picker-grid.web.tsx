import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { EmptyState } from "../components/empty-state";
import { Pressable } from "../primitives/pressable";
import { Spinner } from "../primitives/spinner";
import { useCn } from "../provider/ui-hooks";
import { Emoji } from "./emoji";
import { EmojiImage } from "./emoji-image";
import { useEmojiPickerContext } from "./emoji-picker-context";
import type { EmojiPickerGridProps } from "./emoji-picker-grid.types";
import {
  chunkItems,
  DEFAULT_MEDIA_ROW_WIDTH,
  MEDIA_COLUMNS,
  MEDIA_GAP,
  mediaItemAspect,
  mediaRowLayout,
  nextGridIndex,
  normalizeColumns,
  PACK_COLUMNS,
} from "./emoji-picker-model";
import type {
  EmojiPickerItem,
  EmojiPickerSection,
  EmojiPickerSectionAction,
  EmojiPickerSectionLayout,
} from "./emoji-picker.types";

type IndexedItem = { readonly item: EmojiPickerItem; readonly index: number };
type DisplayCell = {
  readonly item: EmojiPickerItem;
  readonly index: number;
  readonly width: number | undefined;
  readonly height: number | undefined;
};
type DisplayRow = {
  readonly key: string;
  readonly cells: ReadonlyArray<DisplayCell>;
};
type IndexedSection = {
  readonly key: string;
  readonly title: string;
  readonly count: number;
  readonly layout: EmojiPickerSectionLayout;
  readonly columns: number;
  readonly kicker: string | undefined;
  readonly subtitle: string | undefined;
  readonly action: EmojiPickerSectionAction | undefined;
  readonly rows: ReadonlyArray<DisplayRow>;
};

function parsePx(value: string): number {
  const trimmed = value.trim();
  if (trimmed === "") {
    return 0;
  }
  const parsed = Number(trimmed.endsWith("px") ? trimmed.slice(0, -2) : trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function buildIndexedSections(
  sections: ReadonlyArray<EmojiPickerSection>,
  cols: number,
  gridWidth: number,
): { readonly sections: IndexedSection[]; readonly total: number } {
  let cursor = 0;
  const indexed: IndexedSection[] = [];
  for (const section of sections) {
    const layout = section.layout ?? "emoji";
    const sectionCols =
      layout === "pack" ? PACK_COLUMNS : layout === "media" ? MEDIA_COLUMNS : cols;
    const items: IndexedItem[] = [];
    for (const item of section.items) {
      items.push({ item, index: cursor });
      cursor += 1;
    }
    const rawRows = chunkItems(items, sectionCols);
    const rows: DisplayRow[] = [];
    if (layout === "media") {
      for (const row of rawRows) {
        const mediaLayout = mediaRowLayout(
          row.map(({ item }) => mediaItemAspect(item)),
          gridWidth,
        );
        if (mediaLayout.stacked) {
          for (let i = 0; i < row.length; i += 1) {
            const entry = row[i];
            if (entry !== undefined) {
              rows.push({
                key: entry.item.key,
                cells: [
                  {
                    item: entry.item,
                    index: entry.index,
                    width: mediaLayout.widths[i],
                    height: mediaLayout.height,
                  },
                ],
              });
            }
          }
        } else {
          rows.push({
            key: row[0]?.item.key ?? section.key,
            cells: row.map((entry, i) => ({
              item: entry.item,
              index: entry.index,
              width: mediaLayout.widths[i],
              height: mediaLayout.height,
            })),
          });
        }
      }
    } else {
      for (const row of rawRows) {
        rows.push({
          key: row[0]?.item.key ?? section.key,
          cells: row.map((entry) => ({
            item: entry.item,
            index: entry.index,
            width: undefined,
            height: undefined,
          })),
        });
      }
    }
    indexed.push({
      key: section.key,
      title: section.title,
      count: section.items.length,
      layout,
      columns: sectionCols,
      kicker: section.kicker,
      subtitle: section.subtitle,
      action: section.action,
      rows,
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
  const [gridWidth, setGridWidth] = useState(DEFAULT_MEDIA_ROW_WIDTH);
  const gridRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef(new Map<number, HTMLTableCellElement>());
  const sectionRefs = useRef(new Map<string, HTMLElement>());
  const endReachedHeightRef = useRef(-1);
  const consumedFocusTicketRef = useRef(0);
  const cellFocusedRef = useRef(false);
  const cols = normalizeColumns(columns, 8);
  const activeSourceKey = activeSource?.key;
  const prevSourceKeyRef = useRef(activeSourceKey);
  const searching = query.trim() !== "" && activeSource?.search !== undefined;

  const sections: ReadonlyArray<EmojiPickerSection> = searching
    ? results.length > 0
      ? [{ key: "results", title: strings.resultsLabel, items: results }]
      : []
    : (activeSource?.sections ?? []);

  const { sections: indexedSections, total: totalItems } = buildIndexedSections(
    sections,
    cols,
    gridWidth,
  );
  const rowLengths = indexedSections.flatMap((section) =>
    section.rows.map((row) => row.cells.length),
  );
  const rowLayoutKey = rowLengths.join(",");
  const activeFocused = totalItems === 0 ? 0 : Math.min(focusedIndex, totalItems - 1);
  const showSearchEmpty = searching && results.length === 0;
  const showSourceEmpty =
    !searching &&
    sections.length === 0 &&
    activeSource?.loading !== true &&
    activeSource?.empty !== undefined;
  const showingGrid = !showSearchEmpty && !showSourceEmpty;

  useEffect(() => {
    if (prevSourceKeyRef.current !== activeSourceKey) {
      prevSourceKeyRef.current = activeSourceKey;
      endReachedHeightRef.current = -1;
      cellFocusedRef.current = false;
    }
  }, [activeSourceKey]);

  useEffect(() => {
    if (!cellFocusedRef.current || rowLayoutKey === "") {
      return;
    }
    const active = document.activeElement;
    if (active === null || active === document.body || active === document.documentElement) {
      cellRefs.current.get(activeFocused)?.focus();
    }
  }, [activeFocused, rowLayoutKey]);

  useEffect(() => {
    const el = gridRef.current;
    if (!showingGrid || el === null) {
      return undefined;
    }
    const update = (): void => {
      const computed = globalThis.getComputedStyle(el);
      const next = el.clientWidth - parsePx(computed.paddingLeft) - parsePx(computed.paddingRight);
      if (next > 0) {
        setGridWidth(next);
      }
    };
    update();
    if (typeof ResizeObserver !== "function") {
      return undefined;
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [showingGrid]);

  useEffect(() => {
    if (gridFocusTicket === consumedFocusTicketRef.current) {
      return;
    }
    consumedFocusTicketRef.current = gridFocusTicket;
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

  if (showSearchEmpty) {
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

  if (showSourceEmpty) {
    return (
      <div
        data-slot="emoji-picker-empty"
        data-testid={testID ?? "emoji-picker-grid"}
        className={cn("p-4", className)}
      >
        <EmptyState title={activeSource.empty.title} description={activeSource.empty.description} />
      </div>
    );
  }

  const onEndReached = activeSource?.onEndReached;

  return (
    <div
      ref={gridRef}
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
      {indexedSections.map((section) => {
        const hasHeaderExtras =
          section.kicker !== undefined ||
          section.subtitle !== undefined ||
          section.action !== undefined;
        return (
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
            {hasHeaderExtras ? (
              <div className="px-1 pb-1">
                {section.kicker === undefined ? null : (
                  <span className="text-caption text-muted block font-semibold uppercase">
                    {section.kicker}
                  </span>
                )}
                <div className="flex flex-row items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="text-label text-muted block truncate font-medium">
                      {section.title}
                    </span>
                    {section.subtitle === undefined ? null : (
                      <span className="text-caption text-muted block truncate">
                        {section.subtitle}
                      </span>
                    )}
                  </div>
                  {section.action === undefined ? (
                    <span
                      data-testid={searching ? "emoji-picker-result-count" : undefined}
                      className="text-caption text-muted tabular-nums"
                    >
                      {section.count}
                    </span>
                  ) : (
                    <Pressable
                      feedback="control"
                      disabled={section.action.disabled}
                      testID={section.action.testID ?? `emoji-picker-action-${section.key}`}
                      onPress={() => {
                        section.action?.onPress();
                      }}
                      className="hover:bg-hover min-h-11 shrink-0 items-center justify-center rounded-full px-3"
                    >
                      <span className="text-label text-ink font-semibold">
                        {section.action.label}
                      </span>
                    </Pressable>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-row items-center justify-between px-1 pb-1">
                <span className="text-label text-muted font-medium">{section.title}</span>
                <span
                  data-testid={searching ? "emoji-picker-result-count" : undefined}
                  className="text-caption text-muted tabular-nums"
                >
                  {section.count}
                </span>
              </div>
            )}
            {section.rows.length > 0 ? (
              /* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- ARIA APG grid pattern uses <table role="grid"> with roving-tabindex cells. */
              <table role="grid" aria-label={section.title} className="w-full">
                <tbody
                  className={section.layout === "media" ? "flex flex-col" : "flex flex-col gap-1"}
                  style={section.layout === "media" ? { gap: MEDIA_GAP } : undefined}
                >
                  {section.rows.map((row) => (
                    <tr
                      key={row.key}
                      className={section.layout === "media" ? "flex flex-row" : "grid gap-1"}
                      style={
                        section.layout === "media"
                          ? { gap: MEDIA_GAP }
                          : {
                              gridTemplateColumns: `repeat(${section.columns}, minmax(0, 1fr))`,
                            }
                      }
                    >
                      {row.cells.map(({ item, index, width: cellWidth, height: cellHeight }) => (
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
                            cellFocusedRef.current = true;
                            setFocusedIndex(index);
                          }}
                          onBlur={(event) => {
                            const next = event.relatedTarget;
                            if (!(
                              next instanceof HTMLTableCellElement &&
                              gridRef.current?.contains(next) === true
                            )) {
                              cellFocusedRef.current = false;
                            }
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
                          style={
                            section.layout === "media"
                              ? { width: cellWidth, height: cellHeight }
                              : undefined
                          }
                          className={
                            section.layout === "media"
                              ? "hover:bg-hover focus-visible:outline-ink flex shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg p-0 focus-visible:outline-2 focus-visible:-outline-offset-2"
                              : section.layout === "pack"
                                ? "hover:bg-hover focus-visible:outline-ink flex aspect-square min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl p-1 focus-visible:outline-2 focus-visible:-outline-offset-2"
                                : "hover:bg-hover focus-visible:outline-ink flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl p-1 focus-visible:outline-2 focus-visible:-outline-offset-2"
                          }
                        >
                          {item.kind === "glyph" ? (
                            <Emoji
                              glyph={item.glyph}
                              size={section.layout === "pack" ? "xl" : "md"}
                              decorative
                              animate={animate}
                            />
                          ) : (
                            <EmojiImage
                              src={item.src}
                              stillSrc={item.stillSrc}
                              alt={item.label}
                              size={
                                section.layout === "media"
                                  ? "2xl"
                                  : section.layout === "pack"
                                    ? "xl"
                                    : "md"
                              }
                              decorative
                              animate={animate}
                              className={section.layout === "media" ? "size-full" : undefined}
                            />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </section>
        );
      })}
      {!searching && activeSource?.loading === true ? (
        <div data-testid="emoji-picker-loading" className="flex items-center justify-center py-3">
          <Spinner />
        </div>
      ) : null}
    </div>
  );
}
