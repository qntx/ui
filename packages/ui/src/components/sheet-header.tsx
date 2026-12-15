import type { ReactElement, ReactNode } from "react";

import { sheetTitleClass, sheetTitleMaxFontSizeMultiplier } from "../primitives/sheet-title-style";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useUiStrings } from "../provider/ui-hooks";
import { IconButton } from "./icon-button";

export type SheetHeaderProps = {
  title: string;
  /** Closes the sheet — the caller decides what happens to pending work. Omitted: no close button. */
  onClose?: (() => void) | undefined;
  /** Actions at the trailing edge of the header row. */
  trailing?: ReactNode;
  closeTestID?: string | undefined;
};

/**
 * The page-sheet header shared by the modal screens (composer, block management): glass circles
 * flank the centred title, Close on the leading side and the caller's actions on the trailing side.
 * Both columns stay two discs wide so the title keeps its centre when the trailing cluster grows.
 */
export function SheetHeader({
  title,
  onClose,
  trailing,
  closeTestID,
}: SheetHeaderProps): ReactElement {
  const strings = useUiStrings();
  return (
    <View className="px-4 pt-5 pb-3">
      <View className="h-11 flex-row items-center">
        <View className="w-24 items-start">
          {onClose === undefined ? undefined : (
            <IconButton
              variant="glass"
              icon="close"
              accessibilityLabel={strings.close}
              testID={closeTestID}
              onPress={onClose}
            />
          )}
        </View>
        <View className="min-w-0 flex-1 items-center">
          <Text
            className={sheetTitleClass}
            role="heading"
            numberOfLines={1}
            maxFontSizeMultiplier={sheetTitleMaxFontSizeMultiplier}
          >
            {title}
          </Text>
        </View>
        <View className="w-24 flex-row items-center justify-end gap-2">{trailing}</View>
      </View>
    </View>
  );
}
