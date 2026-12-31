import type { ReactElement } from "react";
import { TextInput } from "react-native";
import { useResolveClassNames } from "uniwind";

import { Icon } from "../primitives/icon";
import { Pressable } from "../primitives/pressable";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";
import { useEmojiPickerContext } from "./emoji-picker-context";
import type { EmojiPickerSearchProps } from "./emoji-picker-search.types";

/** Capsule search input for native; Enter selects the first matching emoji without clearing query. */
export function EmojiPickerSearch({
  className,
  testID,
}: EmojiPickerSearchProps): ReactElement | undefined {
  const cn = useCn();
  const { activeSource, query, setQuery, results, selectItem, strings } = useEmojiPickerContext();
  const ink = useResolveClassNames("text-ink");
  const muted = useResolveClassNames("text-muted");

  if (activeSource?.search === undefined) {
    return undefined;
  }

  return (
    <View
      className={cn(
        "bg-surface min-h-12 flex-1 flex-row items-center gap-2 rounded-full ps-4 pe-1",
        className,
      )}
    >
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={strings.searchPlaceholder}
        placeholderTextColor={muted.color}
        accessibilityLabel={strings.searchLabel}
        returnKeyType="search"
        onSubmitEditing={() => {
          const [first] = results;
          if (first !== undefined) {
            selectItem(first);
          }
        }}
        style={{ color: ink.color }}
        className="text-body flex-1 py-2"
        testID={testID ?? "emoji-picker-search"}
      />
      {query === "" ? null : (
        <Pressable
          feedback="control"
          role="button"
          accessibilityLabel={strings.clearSearch}
          onPress={() => {
            setQuery("");
          }}
          className="min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full"
        >
          <Icon name="close" size="inline" className="text-muted" />
        </Pressable>
      )}
    </View>
  );
}
