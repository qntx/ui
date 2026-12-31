import { useState } from "react";
import type { ReactElement } from "react";

import type { SkinTone } from "@qntx/ui-emoji";

import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";
import { EmojiPickerContext } from "./emoji-picker-context";
import { sanitizePickerItems, sanitizePickerSources } from "./emoji-picker-model";
import type { EmojiPickerRootProps } from "./emoji-picker.types";

/** State container and grouped RFC 0008 panel for compound `EmojiPicker` parts. */
export function EmojiPickerRoot({
  sources,
  strings,
  source,
  onSourceChange,
  query,
  onQueryChange,
  skinTone,
  onSkinToneChange,
  onSelect,
  onLongPressItem,
  animate = false,
  className,
  testID,
  children,
}: EmojiPickerRootProps): ReactElement {
  const cn = useCn();
  const safeSources = sanitizePickerSources(sources);
  const [internalSource, setInternalSource] = useState<string | undefined>(undefined);
  const [internalQuery, setInternalQuery] = useState("");
  const [internalTone, setInternalTone] = useState<SkinTone | undefined>(undefined);
  const [activeCategory, setActiveCategory] = useState<string | undefined>(undefined);
  const [gridFocusTicket, setGridFocusTicket] = useState(0);
  const [searchFocusTicket, setSearchFocusTicket] = useState(0);

  const requestedSource = source ?? internalSource;
  const activeSource =
    safeSources.find((candidate) => candidate.key === requestedSource) ?? safeSources[0];
  const currentQuery = query ?? internalQuery;
  const currentTone = skinTone ?? internalTone;
  const trimmedQuery = currentQuery.trim();
  const results =
    trimmedQuery !== "" && activeSource?.search !== undefined
      ? sanitizePickerItems(activeSource.search(trimmedQuery))
      : [];
  const currentCategory =
    activeSource?.sections.some((section) => section.key === activeCategory) === true
      ? activeCategory
      : activeSource?.sections[0]?.key;

  return (
    <EmojiPickerContext
      value={{
        sources: safeSources,
        activeSource,
        activeSourceKey: activeSource?.key,
        setActiveSourceKey: (key) => {
          setInternalSource(key);
          setActiveCategory(undefined);
          onSourceChange?.(key);
        },
        strings,
        query: currentQuery,
        setQuery: (next) => {
          setInternalQuery(next);
          onQueryChange?.(next);
        },
        results,
        skinTone: currentTone,
        setSkinTone: (tone) => {
          setInternalTone(tone);
          onSkinToneChange?.(tone);
        },
        activeCategory: currentCategory,
        selectCategory: (key) => {
          setActiveCategory(key);
        },
        selectItem: onSelect,
        longPressItem: onLongPressItem,
        animate,
        gridFocusTicket,
        requestGridFocus: () => {
          setGridFocusTicket((count) => count + 1);
        },
        searchFocusTicket,
        requestSearchFocus: () => {
          setSearchFocusTicket((count) => count + 1);
        },
      }}
    >
      <View
        className={cn("bg-card rounded-card shadow-popover overflow-hidden", className)}
        testID={testID ?? "emoji-picker"}
      >
        {children}
      </View>
    </EmojiPickerContext>
  );
}
