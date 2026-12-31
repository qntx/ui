import { EmojiPickerGrid } from "./emoji-picker-grid";
import { EmojiPickerHeader } from "./emoji-picker-header";
import { EmojiPickerRoot } from "./emoji-picker-root";
import { EmojiPickerSearch } from "./emoji-picker-search";
import { EmojiPickerSkinTone } from "./emoji-picker-skin-tone";
import { EmojiPickerTabs } from "./emoji-picker-tabs";

/** Accessible, product-free compound emoji picker with required caller-supplied strings. */
export const EmojiPicker = {
  Root: EmojiPickerRoot,
  Header: EmojiPickerHeader,
  Search: EmojiPickerSearch,
  SkinTone: EmojiPickerSkinTone,
  Tabs: EmojiPickerTabs,
  Grid: EmojiPickerGrid,
} as const;
