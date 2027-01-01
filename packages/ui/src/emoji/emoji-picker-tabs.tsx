import type { ReactElement } from "react";

import { Pressable } from "../primitives/pressable";
import { ScrollView } from "../primitives/scroll-view";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";
import { EmojiImage } from "./emoji-image";
import { useEmojiPickerContext } from "./emoji-picker-context";
import type { EmojiPickerTabsProps } from "./emoji-picker.types";

/** Source switcher (when > 1 source) and horizontal category navigation bar. */
export function EmojiPickerTabs({
  className,
  testID,
}: EmojiPickerTabsProps): ReactElement | undefined {
  const cn = useCn();
  const {
    sources,
    activeSource,
    activeSourceKey,
    setActiveSourceKey,
    activeCategory,
    selectCategory,
    query,
    strings,
  } = useEmojiPickerContext();

  const showSources = sources.length > 1;
  const showCategories =
    (query.trim() === "" || activeSource?.search === undefined) &&
    (activeSource?.sections.length ?? 0) > 1;
  if (!showSources && !showCategories) {
    return undefined;
  }

  return (
    <View className={cn("border-line gap-1 border-b px-2 pb-2", className)} testID={testID}>
      {showSources ? (
        <View
          role="tablist"
          accessibilityLabel={strings.sourceTabsLabel}
          className="bg-surface flex-row gap-1 rounded-full p-1"
        >
          {sources.map((source) => {
            const selected = source.key === activeSourceKey;
            return (
              <Pressable
                key={source.key}
                feedback="control"
                role="tab"
                selected={selected}
                hitSlop={2}
                accessibilityLabel={source.label}
                onPress={() => {
                  setActiveSourceKey(source.key);
                }}
                className={cn(
                  "min-h-11 flex-1 items-center justify-center rounded-full px-3",
                  selected && "bg-card",
                )}
              >
                <Text
                  numberOfLines={1}
                  className={cn(
                    "text-label",
                    selected ? "text-ink font-semibold" : "text-muted font-medium",
                  )}
                >
                  {source.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {showCategories && activeSource !== undefined ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentClassName="gap-1">
          <View
            role="tablist"
            accessibilityLabel={strings.categoriesLabel}
            className="flex-row items-center gap-1"
          >
            {activeSource.sections.map((section) => {
              const selected = section.key === activeCategory;
              return (
                <Pressable
                  key={section.key}
                  feedback="control"
                  role="tab"
                  selected={selected}
                  hitSlop={2}
                  accessibilityLabel={section.title}
                  onPress={() => {
                    selectCategory(section.key);
                  }}
                  className={cn(
                    "min-h-11 min-w-11 items-center justify-center rounded-xl px-2",
                    selected && "bg-surface",
                  )}
                >
                  {section.icon !== undefined && "src" in section.icon ? (
                    <EmojiImage
                      src={section.icon.src}
                      alt={section.icon.alt}
                      size="sm"
                      decorative
                    />
                  ) : (
                    <Text
                      numberOfLines={1}
                      className={cn(
                        "text-caption",
                        selected ? "text-ink font-semibold" : "text-muted",
                      )}
                    >
                      {section.icon !== undefined && "glyph" in section.icon
                        ? section.icon.glyph
                        : section.title}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}
