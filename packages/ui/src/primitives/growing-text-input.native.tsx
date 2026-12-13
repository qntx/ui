import { useImperativeHandle, useRef } from "react";
import type { ComponentRef, ReactElement } from "react";
import { PixelRatio, TextInput } from "react-native";
import { useResolveClassNames } from "uniwind";

import { fontScale } from "@qntx/ui-tokens";

import { useCn } from "../provider/ui-hooks";
import type { GrowingTextInputProps } from "./growing-text-input.types";

/** The text-body line height. */
const ROW_HEIGHT = 20;
const VERTICAL_PADDING = 16;

/**
 * A borderless multiline input: one row tall when empty, growing with its text — up to `maxRows`
 * and then scrolling inside, when set. The surrounding layout owns the shape and background.
 */
export function GrowingTextInput({
  value,
  onChangeText,
  accessibilityLabel,
  className,
  placeholder,
  maxRows,
  lineHeight = ROW_HEIGHT,
  maxFontSizeMultiplier,
  autoFocus,
  disabled,
  selection,
  onSelectionChange,
  onFocus,
  onBlur,
  ref,
  testID,
}: GrowingTextInputProps): ReactElement {
  const cn = useCn();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus(),
    blur: () => input.current?.blur(),
  }));
  const ink = useResolveClassNames("text-ink");
  const muted = useResolveClassNames("text-muted");
  const custom = useResolveClassNames(className ?? "text-ink");
  const multiplier = maxFontSizeMultiplier ?? fontScale.content;
  // The row cap counts scaled rows: a Dynamic Type font (possibly capped by the multiplier)
  // draws taller lines, so an unscaled maxHeight would clip them.
  const textScale = Math.min(PixelRatio.getFontScale(), multiplier);
  return (
    <TextInput
      ref={input}
      multiline
      className={cn("text-ink text-body min-w-0 py-2", className)}
      style={{
        color: custom.color ?? ink.color,
        ...(maxRows === undefined
          ? {}
          : { maxHeight: maxRows * lineHeight * textScale + VERTICAL_PADDING }),
      }}
      scrollEnabled={maxRows !== undefined}
      maxFontSizeMultiplier={multiplier}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={muted.color}
      accessibilityLabel={accessibilityLabel}
      // oxlint-disable-next-line jsx-a11y/no-autofocus -- forwarded: the caller owns the decision (the composer is a modal writing task)
      autoFocus={autoFocus}
      editable={disabled !== true}
      selection={selection}
      onSelectionChange={(event) => {
        onSelectionChange?.(event.nativeEvent.selection);
      }}
      onFocus={onFocus}
      onBlur={onBlur}
      testID={testID}
    />
  );
}
