import { useEffect, useRef } from "react";
import type { ReactElement } from "react";

import { Icon } from "../primitives/icon";
import { Pressable } from "../primitives/pressable";
import { useCn } from "../provider/ui-hooks";
import { useEmojiPickerContext } from "./emoji-picker-context";
import type { EmojiPickerSearchProps } from "./emoji-picker-search.types";

/** Capsule search input keeping focus on Enter and zero matches; ArrowDown enters the grid. */
export function EmojiPickerSearch({
  className,
  testID,
}: EmojiPickerSearchProps): ReactElement | undefined {
  const cn = useCn();
  const {
    activeSource,
    query,
    setQuery,
    results,
    selectItem,
    strings,
    searchFocusTicket,
    requestGridFocus,
  } = useEmojiPickerContext();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchFocusTicket > 0) {
      inputRef.current?.focus();
    }
  }, [searchFocusTicket]);

  if (activeSource?.search === undefined) {
    return undefined;
  }

  return (
    <div
      data-slot="emoji-picker-search"
      className={cn(
        "bg-surface flex min-h-11 min-w-0 flex-1 flex-row items-center gap-2 rounded-full ps-4 pe-1",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="search"
        value={query}
        placeholder={strings.searchPlaceholder}
        aria-label={strings.searchLabel}
        data-testid={testID ?? "emoji-picker-search"}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            const [first] = results;
            if (first !== undefined) {
              event.preventDefault();
              selectItem(first);
            }
          } else if (event.key === "ArrowDown") {
            event.preventDefault();
            requestGridFocus();
          }
        }}
        className="text-ink text-body placeholder:text-muted w-full min-w-0 flex-1 border-0 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-cancel-button]:appearance-none"
      />
      {query === "" ? null : (
        <Pressable
          feedback="control"
          accessibilityLabel={strings.clearSearch}
          onPress={() => {
            setQuery("");
            inputRef.current?.focus();
          }}
          className="min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full"
        >
          <Icon name="close" size="inline" className="text-muted" />
        </Pressable>
      )}
    </div>
  );
}
