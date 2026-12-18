import type { ReactElement } from "react";

import { formatDecimalSeparator } from "../format/format";
import { haptics } from "../platform/haptics";
import { Icon } from "../primitives/icon";
import { Pressable } from "../primitives/pressable";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useUiLocale, useUiStrings } from "../provider/ui-hooks";

export type NumericKeypadKey =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "decimal"
  | "backspace";

export type NumericKeypadProps = {
  readonly onKey: (key: NumericKeypadKey) => void;
  readonly disabled?: boolean | undefined;
  /** Show a decimal separator key in the bottom-left cell. */
  readonly decimal?: boolean | undefined;
  readonly testID?: string | undefined;
};

/** The digit layout: three columns, an empty corner, then 0 and the delete key. */
const ROWS: ReadonlyArray<ReadonlyArray<NumericKeypadKey | undefined>> = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [undefined, "0", "backspace"],
];

const DECIMAL_ROWS: ReadonlyArray<ReadonlyArray<NumericKeypadKey>> = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["decimal", "0", "backspace"],
];

/**
 * The amount keypad: large regular digits on soft keys, with an optional locale-aware decimal key.
 * Native ticks each press; on web the hardware keyboard drives the same `onKey` from the sheet.
 */
export function NumericKeypad({
  onKey,
  disabled = false,
  decimal = false,
  testID = "keypad",
}: NumericKeypadProps): ReactElement {
  const strings = useUiStrings();
  const locale = useUiLocale();
  const rows = decimal ? DECIMAL_ROWS : ROWS;
  return (
    <View className="gap-2" testID={testID}>
      {rows.map((row) => (
        <View key={row.join("-")} className="flex-row gap-2">
          {row.map((key) =>
            key === undefined ? (
              <View key="empty" className="min-h-14 flex-1" />
            ) : (
              <Pressable
                feedback="control"
                key={key}
                role="button"
                className="bg-surface min-h-14 flex-1 items-center justify-center rounded-xl"
                disabled={disabled}
                accessibilityLabel={
                  key === "backspace"
                    ? strings.delete
                    : key === "decimal"
                      ? strings.decimalPoint
                      : key
                }
                testID={`${testID}-${key}`}
                onPress={() => {
                  haptics.selection();
                  onKey(key);
                }}
              >
                {key === "backspace" ? (
                  <Icon name="backspace" size="row" />
                ) : (
                  <Text className="text-ink text-2xl" maxFontSizeMultiplier={1.5}>
                    {key === "decimal" ? formatDecimalSeparator(locale) : key}
                  </Text>
                )}
              </Pressable>
            ),
          )}
        </View>
      ))}
    </View>
  );
}
