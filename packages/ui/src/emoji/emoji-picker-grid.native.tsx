import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { FlatList, View as RNView } from "react-native";

import { EmptyState } from "../components/empty-state";
import { Pressable } from "../primitives/pressable";
import { Spinner } from "../primitives/spinner";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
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
  normalizeColumns,
  PACK_COLUMNS,
} from "./emoji-picker-model";
import type {
  EmojiPickerItem,
  EmojiPickerSection,
  EmojiPickerSectionAction,
  EmojiPickerSectionLayout,
} from "./emoji-picker.types";

type GridRow =
  | {
      readonly type: "header";
      readonly key: string;
      readonly sectionKey: string;
      readonly title: string;
      readonly count: number;
      readonly kicker: string | undefined;
      readonly subtitle: string | undefined;
      readonly action: EmojiPickerSectionAction | undefined;
    }
  | {
      readonly type: "row";
      readonly key: string;
      readonly layout: EmojiPickerSectionLayout;
      readonly columns: number;
      readonly items: ReadonlyArray<EmojiPickerItem>;
    };

type PendingScroll = {
  readonly sourceKey: string | undefined;
  readonly index: number;
  readonly rowKey: string;
  attempts: number;
};

const MAX_SCROLL_RETRIES = 3;
const SCROLL_RETRY_DELAY_MS = 16;

function estimatedRowHeight(row: GridRow, listWidth: number): number {
  if (row.type === "header") {
    return row.kicker !== undefined || row.subtitle !== undefined || row.action !== undefined
      ? 56
      : 36;
  }
  if (row.layout === "media") {
    const { height, stacked } = mediaRowLayout(row.items.map(mediaItemAspect), listWidth);
    return stacked ? height * row.items.length + MEDIA_GAP * row.items.length : height + MEDIA_GAP;
  }
  if (row.layout === "pack") {
    return Math.max(52, (listWidth - 12) / PACK_COLUMNS + 4);
  }
  return 52;
}

function estimatedOffsetForIndex(
  rows: ReadonlyArray<GridRow>,
  targetIndex: number,
  listWidth: number,
): number {
  let offset = 0;
  for (let i = 0; i < targetIndex && i < rows.length; i += 1) {
    const row = rows[i];
    if (row !== undefined) {
      offset += estimatedRowHeight(row, listWidth);
    }
  }
  return Math.max(0, offset);
}

/** Virtualized native emoji grid with >= 48dp hit targets and touch/long-press selection. */
export function EmojiPickerGrid({
  columns = 6,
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
  } = useEmojiPickerContext();
  const listRef = useRef<FlatList<GridRow>>(null);
  const pendingScrollRef = useRef<PendingScroll | undefined>(undefined);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const consumedScrollTicketRef = useRef(0);
  const [listWidth, setListWidth] = useState(DEFAULT_MEDIA_ROW_WIDTH);
  const cols = normalizeColumns(columns, 6);
  const activeSourceKey = activeSource?.key;
  const searching = query.trim() !== "" && activeSource?.search !== undefined;

  const sections: ReadonlyArray<EmojiPickerSection> = searching
    ? results.length > 0
      ? [{ key: "results", title: strings.resultsLabel, items: results }]
      : []
    : (activeSource?.sections ?? []);

  const data: GridRow[] = [];
  for (const section of sections) {
    const layout = section.layout ?? "emoji";
    const sectionCols =
      layout === "pack" ? PACK_COLUMNS : layout === "media" ? MEDIA_COLUMNS : cols;
    data.push({
      type: "header",
      key: `h:${section.key}`,
      sectionKey: section.key,
      title: section.title,
      count: section.items.length,
      kicker: section.kicker,
      subtitle: section.subtitle,
      action: section.action,
    });
    for (const row of chunkItems(section.items, sectionCols)) {
      data.push({
        type: "row",
        key: `r:${section.key}:${row[0]?.key ?? ""}`,
        layout,
        columns: sectionCols,
        items: row,
      });
    }
  }

  const targetIndex =
    activeCategory === undefined
      ? -1
      : data.findIndex((row) => row.type === "header" && row.key === `h:${activeCategory}`);
  const targetRowKey = targetIndex >= 0 ? (data[targetIndex]?.key ?? "") : "";

  useEffect(() => {
    return () => {
      if (retryTimerRef.current !== undefined) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = undefined;
      }
      pendingScrollRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    const pending = pendingScrollRef.current;
    if (
      searching ||
      (pending !== undefined &&
        (pending.sourceKey !== activeSourceKey ||
          pending.index !== targetIndex ||
          pending.rowKey !== targetRowKey))
    ) {
      if (retryTimerRef.current !== undefined) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = undefined;
      }
      pendingScrollRef.current = undefined;
    }
  }, [activeSourceKey, searching, targetIndex, targetRowKey]);

  useEffect(() => {
    if (categoryScrollTicket === consumedScrollTicketRef.current) {
      return;
    }
    consumedScrollTicketRef.current = categoryScrollTicket;
    if (categoryScrollTicket === 0 || searching || targetIndex < 0) {
      return;
    }
    if (retryTimerRef.current !== undefined) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = undefined;
    }
    pendingScrollRef.current = {
      sourceKey: activeSourceKey,
      index: targetIndex,
      rowKey: targetRowKey,
      attempts: 0,
    };
    listRef.current?.scrollToIndex({ index: targetIndex, animated: false });
  }, [activeSourceKey, categoryScrollTicket, searching, targetIndex, targetRowKey]);

  const showSourceEmpty =
    !searching &&
    sections.length === 0 &&
    activeSource?.loading !== true &&
    activeSource?.empty !== undefined;

  return (
    <FlatList
      ref={listRef}
      data={data}
      keyExtractor={(item) => item.key}
      onEndReached={activeSource?.onEndReached}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        <RNView
          testID="emoji-picker-grid-content"
          collapsable={false}
          onLayout={(event) => {
            const next = event.nativeEvent.layout.width;
            if (next > 0) {
              setListWidth(next);
            }
          }}
        />
      }
      onScrollToIndexFailed={({ averageItemLength, index }) => {
        const pending = pendingScrollRef.current;
        if (
          pending !== undefined &&
          pending.sourceKey === activeSourceKey &&
          pending.index === index &&
          pending.rowKey === data[index]?.key
        ) {
          const offset = estimatedOffsetForIndex(data, index, listWidth);
          listRef.current?.scrollToOffset({ offset, animated: false });
          if (retryTimerRef.current !== undefined) {
            clearTimeout(retryTimerRef.current);
            retryTimerRef.current = undefined;
          }
          if (pending.attempts < MAX_SCROLL_RETRIES) {
            pending.attempts += 1;
            retryTimerRef.current = setTimeout(() => {
              retryTimerRef.current = undefined;
              if (pendingScrollRef.current === pending) {
                listRef.current?.scrollToIndex({ index: pending.index, animated: false });
              }
            }, SCROLL_RETRY_DELAY_MS);
          } else {
            pendingScrollRef.current = undefined;
          }
          return;
        }
        listRef.current?.scrollToOffset({
          offset: Math.max(0, averageItemLength * index),
          animated: false,
        });
      }}
      className={cn("px-3 pb-3", className)}
      testID={testID ?? "emoji-picker-grid"}
      ListFooterComponent={
        !searching && activeSource?.loading === true ? (
          <View testID="emoji-picker-loading" className="items-center py-3">
            <Spinner />
          </View>
        ) : undefined
      }
      ListEmptyComponent={
        searching ? (
          <View className="p-4">
            {emptyState ?? (
              <EmptyState title={strings.emptyTitle} description={strings.emptyDescription} />
            )}
          </View>
        ) : showSourceEmpty ? (
          <View className="p-4">
            <EmptyState
              title={activeSource.empty.title}
              description={activeSource.empty.description}
            />
          </View>
        ) : undefined
      }
      renderItem={({ item }) => {
        if (item.type === "header") {
          const hasExtras =
            item.kicker !== undefined || item.subtitle !== undefined || item.action !== undefined;
          if (!hasExtras) {
            return (
              <View className="flex-row items-center justify-between px-1 pt-3 pb-1">
                <Text className="text-label text-muted font-medium">{item.title}</Text>
                <Text className="text-caption text-muted tabular-nums">{item.count}</Text>
              </View>
            );
          }
          return (
            <View className="px-1 pt-3 pb-1">
              {item.kicker === undefined ? null : (
                <Text className="text-caption text-muted font-semibold uppercase">
                  {item.kicker}
                </Text>
              )}
              <View className="flex-row items-center justify-between gap-2">
                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className="text-label text-muted font-medium">
                    {item.title}
                  </Text>
                  {item.subtitle === undefined ? null : (
                    <Text numberOfLines={1} className="text-caption text-muted">
                      {item.subtitle}
                    </Text>
                  )}
                </View>
                {item.action === undefined ? (
                  <Text className="text-caption text-muted tabular-nums">{item.count}</Text>
                ) : (
                  <Pressable
                    feedback="control"
                    role="button"
                    disabled={item.action.disabled}
                    hitSlop={2}
                    testID={item.action.testID ?? `emoji-picker-action-${item.sectionKey}`}
                    onPress={() => {
                      item.action?.onPress();
                    }}
                    className="min-h-12 shrink-0 items-center justify-center rounded-full px-3"
                  >
                    <Text className="text-label text-ink font-semibold">{item.action.label}</Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        }
        if (item.layout === "media") {
          const { height, widths, stacked } = mediaRowLayout(
            item.items.map(mediaItemAspect),
            listWidth,
          );
          return (
            <RNView
              style={{
                flexDirection: stacked ? "column" : "row",
                gap: MEDIA_GAP,
                paddingBottom: MEDIA_GAP,
              }}
            >
              {item.items.map((entry, idx) => (
                <RNView key={entry.key} style={{ width: widths[idx] ?? height, height }}>
                  <Pressable
                    feedback="control"
                    accessibilityLabel={entry.label}
                    onPress={() => {
                      selectItem(entry);
                    }}
                    {...(longPressItem === undefined
                      ? {}
                      : {
                          onLongPress: () => {
                            longPressItem(entry);
                          },
                        })}
                    className="size-full overflow-hidden rounded-lg"
                  >
                    {entry.kind === "glyph" ? (
                      <Emoji glyph={entry.glyph} size="xl" decorative animate={animate} />
                    ) : (
                      <EmojiImage
                        src={entry.src}
                        stillSrc={entry.stillSrc}
                        alt={entry.label}
                        size="2xl"
                        decorative
                        animate={animate}
                        className="size-full"
                      />
                    )}
                  </Pressable>
                </RNView>
              ))}
            </RNView>
          );
        }
        return (
          <View className="flex-row gap-1 pb-1">
            {item.items.map((entry) => (
              <Pressable
                key={entry.key}
                feedback="control"
                accessibilityLabel={entry.label}
                onPress={() => {
                  selectItem(entry);
                }}
                {...(longPressItem === undefined
                  ? {}
                  : {
                      onLongPress: () => {
                        longPressItem(entry);
                      },
                    })}
                className={cn(
                  "min-h-12 flex-1 items-center justify-center rounded-xl p-1",
                  item.layout === "pack" && "aspect-square",
                )}
              >
                {entry.kind === "glyph" ? (
                  <Emoji
                    glyph={entry.glyph}
                    size={item.layout === "pack" ? "xl" : "md"}
                    decorative
                    animate={animate}
                  />
                ) : (
                  <EmojiImage
                    src={entry.src}
                    stillSrc={entry.stillSrc}
                    alt={entry.label}
                    size={item.layout === "pack" ? "xl" : "md"}
                    decorative
                    animate={animate}
                  />
                )}
              </Pressable>
            ))}
            {Array.from(
              { length: Math.max(0, item.columns - item.items.length) },
              (_, padIndex) => (
                <View key={`pad:${item.key}:${padIndex}`} aria-hidden className="flex-1" />
              ),
            )}
          </View>
        );
      }}
    />
  );
}
