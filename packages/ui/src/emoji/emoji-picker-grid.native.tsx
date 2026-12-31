import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { FlatList } from "react-native";

import { EmptyState } from "../components/empty-state";
import { Pressable } from "../primitives/pressable";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";
import { Emoji } from "./emoji";
import { EmojiImage } from "./emoji-image";
import { useEmojiPickerContext } from "./emoji-picker-context";
import type { EmojiPickerGridProps } from "./emoji-picker-grid.types";
import { chunkItems, normalizeColumns } from "./emoji-picker-model";
import type { EmojiPickerItem, EmojiPickerSection } from "./emoji-picker.types";

type GridRow =
  | {
      readonly type: "header";
      readonly key: string;
      readonly title: string;
      readonly count: number;
    }
  | { readonly type: "row"; readonly key: string; readonly items: ReadonlyArray<EmojiPickerItem> };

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
  const cols = normalizeColumns(columns, 6);
  const searching = query.trim() !== "";

  const sections: ReadonlyArray<EmojiPickerSection> = searching
    ? results.length > 0
      ? [{ key: "results", title: strings.resultsLabel, items: results }]
      : []
    : (activeSource?.sections ?? []);

  const data: GridRow[] = [];
  for (const section of sections) {
    data.push({
      type: "header",
      key: `h:${section.key}`,
      title: section.title,
      count: section.items.length,
    });
    for (const row of chunkItems(section.items, cols)) {
      data.push({
        type: "row",
        key: `r:${section.key}:${row[0]?.key ?? ""}`,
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

  return (
    <FlatList
      ref={listRef}
      data={data}
      keyExtractor={(item) => item.key}
      onEndReached={activeSource?.onEndReached}
      onEndReachedThreshold={0.4}
      onScrollToIndexFailed={({ averageItemLength, index }) => {
        listRef.current?.scrollToOffset({
          offset: Math.max(0, averageItemLength * index),
          animated: false,
        });
      }}
      className={cn("px-3 pb-3", className)}
      testID={testID ?? "emoji-picker-grid"}
      ListEmptyComponent={
        searching ? (
          <View className="p-4">
            {emptyState ?? (
              <EmptyState title={strings.emptyTitle} description={strings.emptyDescription} />
            )}
          </View>
        ) : undefined
      }
      renderItem={({ item }) => {
        if (item.type === "header") {
          return (
            <View className="flex-row items-center justify-between px-1 pt-3 pb-1">
              <Text className="text-label text-muted font-medium">{item.title}</Text>
              <Text className="text-caption text-muted tabular-nums">{item.count}</Text>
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
                className="min-h-12 flex-1 items-center justify-center rounded-xl p-1"
              >
                {entry.kind === "glyph" ? (
                  <Emoji glyph={entry.glyph} size="md" decorative animate={animate} />
                ) : (
                  <EmojiImage
                    src={entry.src}
                    stillSrc={entry.stillSrc}
                    alt={entry.label}
                    size="md"
                    decorative
                    animate={animate}
                  />
                )}
              </Pressable>
            ))}
            {Array.from({ length: Math.max(0, cols - item.items.length) }, (_, padIndex) => (
              <View key={`pad:${item.key}:${padIndex}`} aria-hidden className="flex-1" />
            ))}
          </View>
        );
      }}
    />
  );
}
