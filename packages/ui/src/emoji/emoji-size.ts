/** Named emoji display sizes mapped to shared layout tokens. */
export type EmojiSize = "inline" | "sm" | "md" | "lg" | "xl" | "2xl";

export const EMOJI_SIZE_PX: Readonly<Record<EmojiSize, number>> = {
  inline: 20,
  sm: 20,
  md: 28,
  lg: 36,
  xl: 48,
  "2xl": 64,
};

export const EMOJI_BOX_CLASS: Readonly<Record<EmojiSize, string>> = {
  inline: "size-5",
  sm: "size-5",
  md: "size-7",
  lg: "size-9",
  xl: "size-12",
  "2xl": "size-16",
};

export const EMOJI_TEXT_CLASS: Readonly<Record<EmojiSize, string>> = {
  inline: "text-body",
  sm: "text-body",
  md: "text-xl",
  lg: "text-2xl",
  xl: "text-3xl",
  "2xl": "text-4xl",
};
