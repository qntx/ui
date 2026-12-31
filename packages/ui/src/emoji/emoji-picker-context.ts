import { createContext, use } from "react";

import type { SkinTone } from "@qntx/ui-emoji";

import type { EmojiPickerItem, EmojiPickerSource, EmojiPickerStrings } from "./emoji-picker.types";

export type EmojiPickerContextValue = {
  readonly sources: ReadonlyArray<EmojiPickerSource>;
  readonly activeSource: EmojiPickerSource | undefined;
  readonly activeSourceKey: string | undefined;
  readonly setActiveSourceKey: (key: string) => void;
  readonly strings: EmojiPickerStrings;
  readonly query: string;
  readonly setQuery: (query: string) => void;
  readonly results: ReadonlyArray<EmojiPickerItem>;
  readonly skinTone: SkinTone | undefined;
  readonly setSkinTone: (tone: SkinTone | undefined) => void;
  readonly activeCategory: string | undefined;
  readonly categoryScrollTicket: number;
  readonly selectCategory: (key: string) => void;
  readonly selectItem: (item: EmojiPickerItem) => void;
  readonly longPressItem: ((item: EmojiPickerItem) => void) | undefined;
  readonly animate: boolean;
  readonly gridFocusTicket: number;
  readonly requestGridFocus: () => void;
  readonly searchFocusTicket: number;
  readonly requestSearchFocus: () => void;
};

export const EmojiPickerContext = createContext<EmojiPickerContextValue | undefined>(undefined);

/** Reads the enclosing `EmojiPicker.Root` context; throws if mounted outside it. */
export function useEmojiPickerContext(): EmojiPickerContextValue {
  const value = use(EmojiPickerContext);
  if (value === undefined) {
    throw new Error("EmojiPicker compound parts must be rendered inside EmojiPicker.Root");
  }
  return value;
}
