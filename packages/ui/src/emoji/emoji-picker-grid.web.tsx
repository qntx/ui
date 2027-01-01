import { useEffect, useEffectEvent, useRef, useState } from "react";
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
  readonly flatIndex: number;
  readonly startItemIndex: number;
  readonly endItemIndex: number;
  readonly top: number;
  readonly bottom: number;
  readonly height: number;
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
  readonly firstFlatRowIndex: number;
  readonly top: number;
  readonly rowsTop: number;
  readonly rowsBottom: number;
  readonly rowsHeight: number;
  readonly rows: ReadonlyArray<DisplayRow>;
};

const DEFAULT_VIEWPORT_HEIGHT = 320;
const EMOJI_ROW_HEIGHT = 44;
const GRID_ROW_GAP = 4;
const SIMPLE_HEADER_HEIGHT = 32;
const EXTENDED_HEADER_HEIGHT = 56;
const OVERSCAN_ROWS = 3;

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
): {
  readonly sections: IndexedSection[];
  readonly flatRows: DisplayRow[];
  readonly sectionTops: Map<string, number>;
  readonly total: number;
} {
  let cursor = 0;
  let y = 0;
  const indexed: IndexedSection[] = [];
  const flatRows: DisplayRow[] = [];
  const sectionTops = new Map<string, number>();

  for (const section of sections) {
    const layout = section.layout ?? "emoji";
    const sectionCols =
      layout === "pack" ? PACK_COLUMNS : layout === "media" ? MEDIA_COLUMNS : cols;
    const hasHeaderExtras =
      section.kicker !== undefined ||
      section.subtitle !== undefined ||
      section.action !== undefined;
    const headerHeight = hasHeaderExtras ? EXTENDED_HEADER_HEIGHT : SIMPLE_HEADER_HEIGHT;
    const sectionTop = y;
    sectionTops.set(section.key, sectionTop);
    const rowsTop = sectionTop + headerHeight;
    y = rowsTop;
    const firstFlatRowIndex = flatRows.length;

    const items: IndexedItem[] = [];
    for (const item of section.items) {
      items.push({ item, index: cursor });
      cursor += 1;
    }
    const rawRows = chunkItems(items, sectionCols);
    const rawDisplayRows: Array<{
      readonly key: string;
      readonly height: number;
      readonly cells: ReadonlyArray<DisplayCell>;
    }> = [];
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
              rawDisplayRows.push({
                key: entry.item.key,
                height: mediaLayout.height,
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
          rawDisplayRows.push({
            key: row[0]?.item.key ?? section.key,
            height: mediaLayout.height,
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
      const uniformRowHeight =
        layout === "pack"
          ? Math.max(
              EMOJI_ROW_HEIGHT,
              (gridWidth - (PACK_COLUMNS - 1) * GRID_ROW_GAP) / PACK_COLUMNS,
            )
          : EMOJI_ROW_HEIGHT;
      for (const row of rawRows) {
        rawDisplayRows.push({
          key: row[0]?.item.key ?? section.key,
          height: uniformRowHeight,
          cells: row.map((entry) => ({
            item: entry.item,
            index: entry.index,
            width: undefined,
            height: undefined,
          })),
        });
      }
    }

    const rowGap = layout === "media" ? MEDIA_GAP : GRID_ROW_GAP;
    const rows: DisplayRow[] = [];
    for (let r = 0; r < rawDisplayRows.length; r += 1) {
      const draft = rawDisplayRows[r];
      if (draft === undefined) {
        continue;
      }
      if (r > 0) {
        y += rowGap;
      }
      const top = y;
      const bottom = top + draft.height;
      y = bottom;
      const startItemIndex = draft.cells[0]?.index ?? cursor;
      const endItemIndex = (draft.cells.at(-1)?.index ?? startItemIndex - 1) + 1;
      const displayRow: DisplayRow = {
        key: draft.key,
        flatIndex: flatRows.length,
        startItemIndex,
        endItemIndex,
        top,
        bottom,
        height: draft.height,
        cells: draft.cells,
      };
      rows.push(displayRow);
      flatRows.push(displayRow);
    }

    const rowsBottom = y;
    indexed.push({
      key: section.key,
      title: section.title,
      count: section.items.length,
      layout,
      columns: sectionCols,
      kicker: section.kicker,
      subtitle: section.subtitle,
      action: section.action,
      firstFlatRowIndex,
      top: sectionTop,
      rowsTop,
      rowsBottom,
      rowsHeight: rowsBottom - rowsTop,
      rows,
    });
  }
  return { sections: indexed, flatRows, sectionTops, total: cursor };
}

function computeVisibleRowWindow(
  flatRows: ReadonlyArray<DisplayRow>,
  scrollTop: number,
  viewportHeight: number,
  overscan: number,
): { readonly start: number; readonly end: number; readonly firstVisible: number } {
  const count = flatRows.length;
  if (count === 0) {
    return { start: 0, end: 0, firstVisible: 0 };
  }
  const safeTop = Math.max(0, scrollTop);
  const safeBottom = safeTop + Math.max(EMOJI_ROW_HEIGHT, viewportHeight);

  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const row = flatRows[mid];
    if (row !== undefined && row.bottom <= safeTop) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  const firstVisible = lo;

  lo = firstVisible;
  hi = count - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    const row = flatRows[mid];
    if (row !== undefined && row.top < safeBottom) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  const lastVisible = Math.max(firstVisible, lo);

  return {
    start: Math.max(0, firstVisible - overscan),
    end: Math.min(count, lastVisible + 1 + overscan),
    firstVisible,
  };
}

function findRowForItem(
  flatRows: ReadonlyArray<DisplayRow>,
  itemIndex: number,
): DisplayRow | undefined {
  let lo = 0;
  let hi = flatRows.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const row = flatRows[mid];
    if (row === undefined) {
      return undefined;
    }
    if (itemIndex < row.startItemIndex) {
      hi = mid - 1;
    } else if (itemIndex >= row.endItemIndex) {
      lo = mid + 1;
    } else {
      return row;
    }
  }
  return undefined;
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
  const cols = normalizeColumns(columns, 8);
  const activeSourceKey = activeSource?.key;
  const searching = query.trim() !== "" && activeSource?.search !== undefined;
  const scrollScopeKey = `${activeSourceKey ?? ""}::${searching ? query.trim() : ""}`;

  const [focusState, setFocusState] = useState({
    scope: scrollScopeKey,
    gridFocusTicket,
    index: 0,
  });
  const [scrollState, setScrollState] = useState({
    scope: scrollScopeKey,
    categoryTicket: categoryScrollTicket,
    gridFocusTicket,
    top: 0,
  });
  const [gridWidth, setGridWidth] = useState(DEFAULT_MEDIA_ROW_WIDTH);
  const [viewportHeight, setViewportHeight] = useState(DEFAULT_VIEWPORT_HEIGHT);
  const gridRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef(new Map<number, HTMLTableCellElement>());
  const sectionRefs = useRef(new Map<string, HTMLElement>());
  const endReachedHeightRef = useRef(-1);
  const consumedFocusTicketRef = useRef(0);
  const consumedCategoryTicketRef = useRef(0);
  const pendingFocusIndexRef = useRef<number | undefined>(undefined);
  const cellFocusedRef = useRef(false);
  const prevSourceKeyRef = useRef(activeSourceKey);
  const prevScopeKeyRef = useRef(scrollScopeKey);

  const sections: ReadonlyArray<EmojiPickerSection> = searching
    ? results.length > 0
      ? [{ key: "results", title: strings.resultsLabel, items: results }]
      : []
    : (activeSource?.sections ?? []);

  const {
    sections: indexedSections,
    flatRows,
    sectionTops,
    total: totalItems,
  } = buildIndexedSections(sections, cols, gridWidth);
  const rowLengths = flatRows.map((row) => row.cells.length);
  const rowLayoutKey = rowLengths.join(",");

  const estimatedCategoryTop =
    activeCategory === undefined ? 0 : (sectionTops.get(activeCategory) ?? 0);

  if (focusState.scope !== scrollScopeKey || focusState.gridFocusTicket !== gridFocusTicket) {
    setFocusState({ scope: scrollScopeKey, gridFocusTicket, index: 0 });
  }
  if (scrollState.scope !== scrollScopeKey) {
    setScrollState({
      scope: scrollScopeKey,
      categoryTicket: categoryScrollTicket,
      gridFocusTicket,
      top: 0,
    });
  } else if (scrollState.gridFocusTicket !== gridFocusTicket) {
    setScrollState({
      scope: scrollScopeKey,
      categoryTicket: categoryScrollTicket,
      gridFocusTicket,
      top: 0,
    });
  } else if (scrollState.categoryTicket !== categoryScrollTicket) {
    const nextTop =
      categoryScrollTicket > 0 && !searching && activeCategory !== undefined
        ? (sectionTops.get(activeCategory) ?? scrollState.top)
        : scrollState.top;
    setScrollState({
      scope: scrollScopeKey,
      categoryTicket: categoryScrollTicket,
      gridFocusTicket,
      top: nextTop,
    });
  }

  const effectiveScrollTop =
    scrollState.scope !== scrollScopeKey || scrollState.gridFocusTicket !== gridFocusTicket
      ? 0
      : scrollState.categoryTicket !== categoryScrollTicket &&
          categoryScrollTicket > 0 &&
          !searching &&
          activeCategory !== undefined
        ? (sectionTops.get(activeCategory) ?? scrollState.top)
        : scrollState.top;
  const effectiveFocused =
    focusState.scope !== scrollScopeKey || focusState.gridFocusTicket !== gridFocusTicket
      ? 0
      : focusState.index;
  const activeFocused = totalItems === 0 ? 0 : Math.min(effectiveFocused, totalItems - 1);

  const {
    start: windowStart,
    end: windowEnd,
    firstVisible: firstVisibleRowIndex,
  } = computeVisibleRowWindow(flatRows, effectiveScrollTop, viewportHeight, OVERSCAN_ROWS);
  const firstMountedItem = flatRows[windowStart]?.startItemIndex ?? 0;
  const firstVisibleItem = flatRows[firstVisibleRowIndex]?.startItemIndex ?? firstMountedItem;
  const lastMountedItemExclusive =
    windowEnd > windowStart ? (flatRows[windowEnd - 1]?.endItemIndex ?? 0) : 0;
  const tabStopIndex =
    activeFocused >= firstMountedItem && activeFocused < lastMountedItemExclusive
      ? activeFocused
      : firstVisibleItem;

  const showSearchEmpty = searching && results.length === 0;
  const showSourceEmpty =
    !searching &&
    sections.length === 0 &&
    activeSource?.loading !== true &&
    activeSource?.empty !== undefined;
  const showingGrid = !showSearchEmpty && !showSourceEmpty;

  useEffect(() => {
    const sourceChanged = prevSourceKeyRef.current !== activeSourceKey;
    const scopeChanged = prevScopeKeyRef.current !== scrollScopeKey;
    if (sourceChanged) {
      prevSourceKeyRef.current = activeSourceKey;
      endReachedHeightRef.current = -1;
      cellFocusedRef.current = false;
    }
    if (scopeChanged) {
      prevScopeKeyRef.current = scrollScopeKey;
      pendingFocusIndexRef.current = undefined;
      if (gridRef.current !== null && gridRef.current.scrollTop !== 0) {
        gridRef.current.scrollTop = 0;
      }
    }
  }, [activeSourceKey, scrollScopeKey]);

  useEffect(() => {
    const pending = pendingFocusIndexRef.current;
    if (pending !== undefined) {
      const target = cellRefs.current.get(pending);
      if (target !== undefined) {
        pendingFocusIndexRef.current = undefined;
        target.focus();
      }
      return;
    }
    if (
      cellFocusedRef.current &&
      (activeFocused < firstMountedItem || activeFocused >= lastMountedItemExclusive)
    ) {
      cellFocusedRef.current = false;
    }
  }, [activeFocused, firstMountedItem, lastMountedItemExclusive]);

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
      if (el.clientHeight > 0) {
        setViewportHeight(el.clientHeight);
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
      if (gridRef.current !== null && gridRef.current.scrollTop !== 0) {
        gridRef.current.scrollTop = 0;
      }
      const firstCell = cellRefs.current.get(0);
      if (firstCell === undefined) {
        pendingFocusIndexRef.current = 0;
      } else {
        firstCell.focus();
      }
    }
  }, [gridFocusTicket, totalItems]);

  const syncCategoryScroll = useEffectEvent((ticket: number) => {
    if (ticket === consumedCategoryTicketRef.current) {
      return;
    }
    consumedCategoryTicketRef.current = ticket;
    if (ticket === 0 || searching || activeCategory === undefined) {
      return;
    }
    const target = sectionRefs.current.get(activeCategory);
    if (target !== undefined && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ block: "start" });
    }
    const el = gridRef.current;
    if (el === null) {
      return;
    }
    let nextTop = estimatedCategoryTop;
    if (target !== undefined && el.clientHeight > 0) {
      const targetRect = target.getBoundingClientRect();
      if (targetRect.height > 0) {
        const containerRect = el.getBoundingClientRect();
        nextTop = Math.max(0, targetRect.top - containerRect.top + el.scrollTop);
      }
    }
    if (el.scrollTop !== nextTop) {
      el.scrollTop = nextTop;
    }
  });

  useEffect(() => {
    syncCategoryScroll(categoryScrollTicket);
  }, [categoryScrollTicket]);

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
      onScroll={(event) => {
        const el = event.currentTarget;
        const nextTop = Math.max(0, el.scrollTop);
        setScrollState((prev) =>
          prev.scope === scrollScopeKey && prev.top === nextTop
            ? prev
            : {
                ...prev,
                scope: scrollScopeKey,
                categoryTicket: categoryScrollTicket,
                gridFocusTicket,
                top: nextTop,
              },
        );
        if (el.clientHeight > 0) {
          setViewportHeight((prev) => (prev === el.clientHeight ? prev : el.clientHeight));
        }
        if (onEndReached === undefined) {
          return;
        }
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
      }}
      className={cn("max-h-80 overflow-y-auto px-3 pb-3", className)}
    >
      {indexedSections.map((section) => {
        const hasHeaderExtras =
          section.kicker !== undefined ||
          section.subtitle !== undefined ||
          section.action !== undefined;
        const secStart = Math.max(0, windowStart - section.firstFlatRowIndex);
        const secEnd = Math.min(section.rows.length, windowEnd - section.firstFlatRowIndex);
        const visibleRows = secStart < secEnd ? section.rows.slice(secStart, secEnd) : [];
        const [firstVisibleRow] = visibleRows;
        const lastVisibleRow = visibleRows.at(-1);
        const topSpacer = firstVisibleRow === undefined ? 0 : firstVisibleRow.top - section.rowsTop;
        const bottomSpacer =
          lastVisibleRow === undefined ? 0 : section.rowsBottom - lastVisibleRow.bottom;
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
            {section.rows.length === 0 ? null : visibleRows.length === 0 ? (
              <div aria-hidden="true" style={{ height: section.rowsHeight }} />
            ) : (
              <>
                {topSpacer > 0 ? <div aria-hidden="true" style={{ height: topSpacer }} /> : null}
                {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- ARIA APG grid pattern uses <table role="grid"> with roving-tabindex cells. */}
                <table role="grid" aria-label={section.title} className="w-full">
                  <tbody
                    className={section.layout === "media" ? "flex flex-col" : "flex flex-col gap-1"}
                    style={section.layout === "media" ? { gap: MEDIA_GAP } : undefined}
                  >
                    {visibleRows.map((row) => (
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
                            tabIndex={index === tabStopIndex ? 0 : -1}
                            aria-label={item.label}
                            onFocus={() => {
                              cellFocusedRef.current = true;
                              setFocusState({ scope: scrollScopeKey, gridFocusTicket, index });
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
                                return;
                              }
                              setFocusState({
                                scope: scrollScopeKey,
                                gridFocusTicket,
                                index: next,
                              });
                              const targetRow = findRowForItem(flatRows, next);
                              const el = gridRef.current;
                              if (targetRow !== undefined) {
                                let desiredTop: number | undefined;
                                if (targetRow.top < effectiveScrollTop) {
                                  desiredTop = Math.max(0, targetRow.top);
                                } else if (targetRow.bottom > effectiveScrollTop + viewportHeight) {
                                  desiredTop = Math.max(0, targetRow.bottom - viewportHeight);
                                }
                                if (desiredTop !== undefined) {
                                  const nextTop = desiredTop;
                                  setScrollState({
                                    scope: scrollScopeKey,
                                    categoryTicket: categoryScrollTicket,
                                    gridFocusTicket,
                                    top: nextTop,
                                  });
                                  if (el !== null && el.scrollTop !== nextTop) {
                                    el.scrollTop = nextTop;
                                  }
                                }
                              }
                              const nextCell = cellRefs.current.get(next);
                              if (nextCell === undefined) {
                                cellFocusedRef.current = true;
                                pendingFocusIndexRef.current = next;
                              } else {
                                pendingFocusIndexRef.current = undefined;
                                nextCell.focus();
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
                {bottomSpacer > 0 ? (
                  <div aria-hidden="true" style={{ height: bottomSpacer }} />
                ) : null}
              </>
            )}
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
