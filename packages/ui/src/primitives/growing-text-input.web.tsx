import { useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { ReactElement } from "react";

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
  autoFocus,
  disabled,
  selection,
  onSelectionChange,
  onFocus,
  onBlur,
  onKeyDown,
  onPasteFiles,
  keyShortcuts,
  ref,
  testID,
}: GrowingTextInputProps): ReactElement {
  const cn = useCn();
  const input = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus(),
    blur: () => input.current?.blur(),
  }));
  // Re-measure against the live value so externally cleared text shrinks the field too.
  useLayoutEffect(() => {
    const el = input.current;
    if (el === null) {
      return;
    }
    el.style.height = "0px";
    const cap =
      maxRows === undefined ? Number.POSITIVE_INFINITY : maxRows * lineHeight + VERTICAL_PADDING;
    el.style.height = `${Math.min(el.scrollHeight, cap)}px`;
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- value is the re-measure trigger: scrollHeight only reflects the new content after it changes
  }, [value, maxRows, lineHeight]);
  // A controlled selection lands once the value has — the browser clamps it to the new length.
  useLayoutEffect(() => {
    const el = input.current;
    if (el === null || selection === undefined) {
      return;
    }
    el.setSelectionRange(selection.start, selection.end);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- value is the settle point: the browser clamps the range against the text already rendered
  }, [selection, value]);
  const report = (el: HTMLTextAreaElement): void => {
    onSelectionChange?.({ start: el.selectionStart, end: el.selectionEnd });
  };
  return (
    <textarea
      ref={input}
      rows={1}
      dir="auto"
      className={cn(
        "text-ink placeholder:text-muted text-body w-full min-w-0 resize-none overflow-y-auto bg-transparent py-2 outline-none",
        className,
      )}
      value={value}
      onChange={(event) => {
        onChangeText(event.target.value);
        report(event.target);
      }}
      onSelect={(event) => {
        report(event.currentTarget);
      }}
      placeholder={placeholder}
      aria-label={accessibilityLabel}
      // oxlint-disable-next-line jsx-a11y/no-autofocus -- forwarded: the caller owns the decision (the composer is a modal writing task)
      autoFocus={autoFocus}
      disabled={disabled}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={(event) => {
        const { key } = event;
        if (key !== "ArrowUp" && key !== "ArrowDown" && key !== "Enter" && key !== "Escape") {
          return;
        }
        // Shift+Enter is a newline, and Enter mid-IME-composition confirms the candidate —
        // neither reaches the suggestions keyboard navigation. Some IMEs mark the composing
        // Enter with keyCode 229 instead of isComposing.
        // oxlint-disable-next-line typescript/no-deprecated -- keyCode is the only mark some IMEs leave.
        const composing = event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;
        if ((key === "Enter" && event.shiftKey) || composing) {
          return;
        }
        if (onKeyDown?.(key) === true) {
          event.preventDefault();
        }
      }}
      onPaste={(event) => {
        const files = [...event.clipboardData.files];
        if (files.length === 0) {
          return;
        }
        event.preventDefault();
        onPasteFiles?.(files);
      }}
      aria-keyshortcuts={keyShortcuts}
      data-testid={testID}
    />
  );
}
