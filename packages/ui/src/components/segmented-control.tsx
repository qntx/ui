import { useRef } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import type { ViewInstance } from "../host.types";
import { haptics } from "../platform/haptics";
import { Pressable } from "../primitives/pressable";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";

export type SegmentedControlOption<V extends string> = {
  value: V;
  label: string;
  testID?: string | undefined;
};

export type SegmentedControlProps<V extends string> = {
  options: ReadonlyArray<SegmentedControlOption<V>>;
  value: V;
  onChange: (value: V) => void;
  /** Names the radiogroup for screen readers. */
  accessibilityLabel: string;
  testID?: string | undefined;
};

/** +1 walks forward, -1 backward — both arrow axes drive the horizontal strip. */
const direction = (key: string): 1 | -1 | undefined =>
  key === "ArrowRight" || key === "ArrowDown"
    ? 1
    : key === "ArrowLeft" || key === "ArrowUp"
      ? -1
      : undefined;

/**
 * A single-choice strip: equal-width segments on the sunken `line-strong` track, the selected one
 * filled `primary` like a selected Chip. The track is floored at 36pt and grows with its labels,
 * which wrap and centre at accessibility sizes. It is a `radiogroup` of `radio` items — the
 * selection is reported through `checked`; a change plays `haptics.selection()`. Web follows the
 * radio-group keyboard contract: an arrow key moves selection and focus to the neighbouring option,
 * wrapping at the ends. Native fires no key events, so the handler is inert there.
 */
export function SegmentedControl<V extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  testID,
}: SegmentedControlProps<V>): ReactElement {
  const cn = useCn();
  // Host nodes of the options — arrow-key selection moves focus to the new segment (web);
  // both the RN host instance and the web DOM node expose `focus()`.
  const segments = useRef(new Map<number, ViewInstance>());
  const select = (next: V): void => {
    if (next === value) {
      return;
    }
    haptics.selection();
    onChange(next);
  };
  // Reaches the host div on web through View's DOM spread; native views ignore it.
  const keyboard = {
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const step = direction(event.key);
      if (step === undefined) {
        return;
      }
      event.preventDefault();
      const index = options.findIndex((option) => option.value === value);
      const next = (index + step + options.length) % options.length;
      const option = options[next];
      if (option === undefined) {
        return;
      }
      select(option.value);
      segments.current.get(next)?.focus();
    },
  };
  return (
    <View
      {...keyboard}
      role="radiogroup"
      accessibilityLabel={accessibilityLabel}
      className="bg-line-strong min-h-9 flex-row rounded-full p-1"
      testID={testID}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Pressable
            feedback="control"
            key={option.value}
            ref={(node) => {
              if (node === null) {
                segments.current.delete(index);
              } else {
                segments.current.set(index, node);
              }
            }}
            role="radio"
            checked={selected}
            accessibilityLabel={option.label}
            className={cn(
              "flex-1 items-center justify-center rounded-full px-2 py-1",
              selected && "bg-primary",
            )}
            testID={
              option.testID ?? (testID === undefined ? undefined : `${testID}-${option.value}`)
            }
            onPress={() => {
              select(option.value);
            }}
          >
            <Text
              className={cn(
                // `self-stretch` gives the label the segment's width so long labels wrap
                // instead of overflowing the centred cross axis and clipping mid-glyph.
                "text-body self-stretch text-center font-medium",
                selected ? "text-on-primary font-bold" : "text-ink",
              )}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
