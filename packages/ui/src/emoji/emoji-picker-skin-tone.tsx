import { useState } from "react";
import type { ReactElement } from "react";

import type { SkinTone } from "@qntx/ui-emoji";

import { haptics } from "../platform/haptics";
import { Pressable } from "../primitives/pressable";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";
import { useEmojiPickerContext } from "./emoji-picker-context";
import { SKIN_TONE_CHOICES } from "./emoji-picker-model";
import type { EmojiPickerSkinToneProps } from "./emoji-picker.types";

const SWATCH_GLYPH: Readonly<Record<"default" | SkinTone, string>> = {
  default: "👋",
  "1f3fb": "👋🏻",
  "1f3fc": "👋🏼",
  "1f3fd": "👋🏽",
  "1f3fe": "👋🏾",
  "1f3ff": "👋🏿",
};

/** Fitzpatrick skin-tone toggle and radiogroup strip; hidden when active source disables tones. */
export function EmojiPickerSkinTone({
  className,
  testID,
}: EmojiPickerSkinToneProps): ReactElement | undefined {
  const cn = useCn();
  const { activeSource, skinTone, setSkinTone, strings } = useEmojiPickerContext();
  const [open, setOpen] = useState(false);

  if (activeSource?.skinTones !== true) {
    return undefined;
  }

  const currentKey = skinTone ?? "default";

  return (
    <View
      className={cn("relative shrink-0 flex-row items-center gap-1", className)}
      testID={testID}
    >
      <Pressable
        feedback="control"
        role="button"
        expanded={open}
        hitSlop={2}
        accessibilityLabel={strings.skinToneLabel}
        onPress={() => {
          setOpen((prev) => !prev);
        }}
        className="bg-surface min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full"
      >
        <Text className="text-xl">{SWATCH_GLYPH[currentKey]}</Text>
      </Pressable>
      {open ? (
        <View
          role="radiogroup"
          accessibilityLabel={strings.skinToneLabel}
          className="bg-surface flex-row items-center gap-0.5 rounded-full p-0.5"
        >
          {SKIN_TONE_CHOICES.map((choice) => {
            const key = choice ?? "default";
            const checked = skinTone === choice;
            return (
              <Pressable
                key={key}
                feedback="control"
                role="radio"
                checked={checked}
                hitSlop={2}
                accessibilityLabel={strings.skinTones[key]}
                onPress={() => {
                  haptics.selection();
                  setSkinTone(choice);
                  setOpen(false);
                }}
                className={cn(
                  "min-h-11 min-w-11 items-center justify-center rounded-full",
                  checked && "bg-card",
                )}
              >
                <Text className="text-lg">{SWATCH_GLYPH[key]}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
