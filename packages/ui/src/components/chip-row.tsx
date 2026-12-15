import type { ReactElement } from "react";

import { ShellGestureBlocker } from "../gestures/shell-gesture-blocker";
import { ScrollView } from "../primitives/scroll-view";
import { View } from "../primitives/view";
import { Chip } from "./chip";

export type ChipRowOption<K extends string> = { key: K; label: string };

export type ChipRowProps<K extends string> = {
  options: ReadonlyArray<ChipRowOption<K>>;
  value: K;
  onChange: (key: K) => void;
  /** On the scroller; each chip gets `${testID}-${key}`. */
  testID: string;
  className?: string | undefined;
};

/**
 * A single-select row of chips that scrolls sideways on a narrow screen. The blocker keeps that pan
 * from opening the shell's drawer or wallet.
 */
export function ChipRow<K extends string>({
  options,
  value,
  onChange,
  testID,
  className,
}: ChipRowProps<K>): ReactElement {
  return (
    <View className={className}>
      <ShellGestureBlocker>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentClassName="gap-2"
          testID={testID}
        >
          {options.map((option) => (
            <Chip
              key={option.key}
              label={option.label}
              selected={value === option.key}
              testID={`${testID}-${option.key}`}
              onPress={() => {
                onChange(option.key);
              }}
            />
          ))}
        </ScrollView>
      </ShellGestureBlocker>
    </View>
  );
}
