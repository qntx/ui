import { useState } from "react";
import type { ReactElement } from "react";

import type { SkinTone } from "@qntx/ui-emoji";

import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";
import { EmojiPickerContext } from "./emoji-picker-context";
import {
  applySkinToneToItems,
  applySkinToneToSource,
  sanitizePickerItems,
  sanitizePickerSources,
} from "./emoji-picker-model";
import type { EmojiPickerRootProps } from "./emoji-picker.types";

/** State container and grouped RFC 0008 panel for compound `EmojiPicker` parts. */
export function EmojiPickerRoot(props: EmojiPickerRootProps): ReactElement {
  const {
    sources,
    strings,
    onSourceChange,
    onQueryChange,
    onSkinToneChange,
    onSelect,
    onLongPressItem,
    animate = false,
    className,
    testID,
    children,
  } = props;
  const cn = useCn();
  const safeSources = sanitizePickerSources(sources);
  const [internalSource, setInternalSource] = useState<string | undefined>(undefined);
  const [internalQuery, setInternalQuery] = useState("");
  const [internalTone, setInternalTone] = useState<SkinTone | undefined>(undefined);
  const [activeCategory, setActiveCategory] = useState<string | undefined>(undefined);
  const [categoryScrollTicket, setCategoryScrollTicket] = useState(0);
  const [gridFocusTicket, setGridFocusTicket] = useState(0);
  const [searchFocusTicket, setSearchFocusTicket] = useState(0);

  const sourceControlled = Object.hasOwn(props, "source");
  const queryControlled = Object.hasOwn(props, "query");
  const skinToneControlled = Object.hasOwn(props, "skinTone");

  const requestedSource = sourceControlled ? props.source : internalSource;
  const baseActiveSource =
    safeSources.find((candidate) => candidate.key === requestedSource) ?? safeSources[0];
  const currentQuery = queryControlled ? (props.query ?? "") : internalQuery;
  const currentTone = skinToneControlled ? props.skinTone : internalTone;
  const activeSource =
    baseActiveSource !== undefined && baseActiveSource.skinTones === true
      ? applySkinToneToSource(baseActiveSource, currentTone)
      : baseActiveSource;
  const trimmedQuery = currentQuery.trim();
  const rawResults =
    trimmedQuery !== "" && baseActiveSource?.search !== undefined
      ? sanitizePickerItems(baseActiveSource.search(trimmedQuery))
      : [];
  const results =
    baseActiveSource?.skinTones === true
      ? applySkinToneToItems(rawResults, currentTone)
      : rawResults;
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
          if (!sourceControlled) {
            setInternalSource(key);
          }
          setActiveCategory(undefined);
          setCategoryScrollTicket(0);
          onSourceChange?.(key);
        },
        strings,
        query: currentQuery,
        setQuery: (next) => {
          if (!queryControlled) {
            setInternalQuery(next);
          }
          onQueryChange?.(next);
        },
        results,
        skinTone: currentTone,
        setSkinTone: (tone) => {
          if (!skinToneControlled) {
            setInternalTone(tone);
          }
          onSkinToneChange?.(tone);
        },
        activeCategory: currentCategory,
        categoryScrollTicket,
        selectCategory: (key) => {
          setActiveCategory(key);
          setCategoryScrollTicket((count) => count + 1);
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
