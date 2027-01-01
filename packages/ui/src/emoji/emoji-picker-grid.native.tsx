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
  const [listWidth, setListWidth] = useState(DEFAULT_MEDIA_ROW_WIDTH);
  const cols = normalizeColumns(columns, 6);
  const searching = query.trim() !== "" && activeSource?.search !== undefined;

  const sections: ReadonlyArray<EmojiPickerSection> = searching
    ? results.length > 0
      ? [{ key: "results", title: strings.resultsLabel, items: results }]
      : []
    : (activeSource?.sections ?? []);

  const hasMediaLayout = sections.some((section) => section.layout === "media");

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

  useEffect(() => {
    if (categoryScrollTicket === 0 || searching || targetIndex < 0) {
      return;
    }
    listRef.current?.scrollToIndex({ index: targetIndex, animated: false });
  }, [categoryScrollTicket, searching, targetIndex]);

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
      onLayout={
        hasMediaLayout
          ? (event) => {
              const next = event.nativeEvent.layout.width - 24;
              if (next > 0) {
                setListWidth(next);
              }
            }
          : undefined
      }
      onScrollToIndexFailed={({ averageItemLength, index }) => {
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
          const { height, widths } = mediaRowLayout(item.items.map(mediaItemAspect), listWidth);
          return (
            <View className="flex-row gap-1 pb-1">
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
            </View>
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
