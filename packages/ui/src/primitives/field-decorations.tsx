import type { ReactElement, ReactNode } from "react";

import { useCn } from "../provider/ui-hooks";
import { Text } from "./text";
import { View } from "./view";

type FieldDecorationsProps = {
  label: string;
  /** True while the field is focused or non-empty — the label docks at the top in `text-xs`. */
  raised: boolean;
  /** Draws the outline at the 2pt focused width in `ink`. */
  focused: boolean;
  /** Paints the outline `danger` over whichever color the focus state picked. */
  invalid: boolean;
  /**
   * Label overlay position at rest: `justify-center` for the field, `justify-start pt-5` for the
   * area.
   */
  restingClassName: string;
  /** Reserves the trailing accessory's width inside the resting label. */
  trailing?: boolean | undefined;
};

export type FieldHelperProps = {
  value: string;
  maxLength: number | undefined;
  /** Shows the `n/max` counter only once the value reaches this length; any length by default. */
  counterFrom?: number | undefined;
  error: string | undefined;
  hint: string | undefined;
  /** Renders the error itself (the web wires it to the input's `aria-describedby`). */
  errorSlot?: ReactNode;
};

/**
 * The row under a field: the error (or else the hint) on the left, and `n/max` on the right once
 * the field has a limit and text. Renders nothing when it has nothing to say.
 */
export function FieldHelper({
  value,
  maxLength,
  counterFrom,
  error,
  hint,
  errorSlot,
}: FieldHelperProps): ReactElement | undefined {
  const cn = useCn();
  const counter = maxLength !== undefined && value.length >= (counterFrom ?? 1);
  const message = error ?? hint;
  if (message === undefined && !counter) {
    return undefined;
  }
  return (
    <View className="mt-1 flex-row gap-3 px-4" testID="field-helper">
      <View className="flex-1">
        {error !== undefined && errorSlot !== undefined ? errorSlot : undefined}
        {message === undefined || (error !== undefined && errorSlot !== undefined) ? undefined : (
          <Text
            {...(error === undefined ? {} : { role: "alert" as const })}
            className={cn("text-xs", error === undefined ? "text-muted" : "text-danger")}
          >
            {message}
          </Text>
        )}
      </View>
      {counter ? (
        <Text className="text-muted text-xs tabular-nums" testID="field-counter">
          {value.length}/{maxLength}
        </Text>
      ) : undefined}
    </View>
  );
}

/**
 * The overlay the text fields render beside the input: the outline and the floating label. The
 * outline is a layer of its own rather than a border on the input because the focused 2pt border
 * would otherwise shift the text 1pt on focus. At rest the outline is transparent — the input's
 * `surface` fill is the field. `restingClassName` is the label's position while it sits on the
 * input (vertically centered for the single-line field, padded to the first text row for the area);
 * once `raised` it shrinks to the top.
 */
export function FieldDecorations({
  label,
  raised,
  focused,
  invalid,
  restingClassName,
  trailing,
}: FieldDecorationsProps): ReactElement {
  const cn = useCn();
  return (
    <>
      <View
        pointerEvents="none"
        className={cn(
          "absolute inset-0 rounded-xl border",
          focused ? "border-ink border-2" : "border-transparent",
          invalid && "border-danger",
        )}
      />
      <View
        pointerEvents="none"
        className={cn(
          "absolute inset-0 ps-4",
          trailing === true ? "pe-12" : "pe-4",
          raised ? "justify-start pt-2" : restingClassName,
        )}
      >
        <Text className={cn(raised ? "text-xs" : "text-lg", "text-muted")} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </>
  );
}
