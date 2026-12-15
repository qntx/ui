import type { Ref } from "react";

export type GrowingTextInputHandle = {
  focus: () => void;
  blur: () => void;
};

export type TextSelection = {
  readonly start: number;
  readonly end: number;
};

export type GrowingTextInputProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** The accessible name — the input has no visible label. */
  accessibilityLabel: string;
  /** Extra classes merged after the defaults — e.g. a bigger title face in the article editor. */
  className?: string | undefined;
  placeholder?: string | undefined;
  /** Rows the input grows to before it scrolls internally; unset, it grows with its text. */
  maxRows?: number | undefined;
  /** The row height `maxRows` counts in — defaults to the `text-body` line height. */
  lineHeight?: number | undefined;
  /**
   * Native only (the page owns web scaling): the Dynamic Type ceiling for the field's text — pass a
   * `fontScale` tier. The `maxRows` height cap scales with the effective multiplier so a capped
   * font is never clipped.
   */
  maxFontSizeMultiplier?: number | undefined;
  autoFocus?: boolean | undefined;
  disabled?: boolean | undefined;
  /** Controlled caret/selection — pair with `onSelectionChange` to keep it in sync. */
  selection?: TextSelection | undefined;
  /** Reports caret and selection moves (typing counts as a move). */
  onSelectionChange?: ((selection: TextSelection) => void) | undefined;
  onFocus?: (() => void) | undefined;
  onBlur?: (() => void) | undefined;
  /**
   * Web only (native touch picks ignore it): called for ArrowUp, ArrowDown, Enter (without Shift
   * and outside IME composition) and Escape; returning true `preventDefault()`s the key.
   */
  onKeyDown?: ((key: "ArrowUp" | "ArrowDown" | "Enter" | "Escape") => boolean) | undefined;
  /**
   * Web only (native ignores it): files on the clipboard when the user pastes into the input.
   * `preventDefault()`ed, so a file paste never lands in the text; plain-text pastes are
   * unchanged.
   */
  onPasteFiles?: ((files: File[]) => void) | undefined;
  /**
   * Web only (native ignores it): the `aria-keyshortcuts` hint, e.g. `"Enter"` or `"Control+K
   * Meta+K"`.
   */
  keyShortcuts?: string | undefined;
  ref?: Ref<GrowingTextInputHandle> | undefined;
  testID?: string | undefined;
};
