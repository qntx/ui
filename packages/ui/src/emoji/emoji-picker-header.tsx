import type { ReactElement } from "react";

import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";
import type { EmojiPickerHeaderProps } from "./emoji-picker.types";

/** Header strip housing `EmojiPicker.Search` and `EmojiPicker.SkinTone`. */
export function EmojiPickerHeader({ className, children }: EmojiPickerHeaderProps): ReactElement {
  const cn = useCn();
  return <View className={cn("flex-row items-center gap-2 p-3", className)}>{children}</View>;
}
