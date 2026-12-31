import type { ReactNode } from "react";

/** `heading` maps to hN/header semantics; `alert` is an error or status line announced politely. */
export type TextRole = "heading" | "alert";

export type TextProps = {
  children?: ReactNode;
  className?: string | undefined;
  role?: TextRole | undefined;
  level?: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  numberOfLines?: number | undefined;
  /**
   * Single-line shrink-to-fit (requires `numberOfLines={1}`): the font scales down to
   * `minimumFontScale` of its size before the line truncates — the card menu's display rows.
   */
  adjustsFontSizeToFit?: boolean | undefined;
  /** The smallest fraction of the font size `adjustsFontSizeToFit` may reach. */
  minimumFontScale?: number | undefined;
  /**
   * Single-line truncation mode — `"clip"` drops the ellipsis (e.g. a split identifier prefix);
   * `"middle"` is native-only (CSS has no middle ellipsis; web renders a tail ellipsis).
   */
  ellipsizeMode?: "tail" | "clip" | "middle" | undefined;
  selectable?: boolean | undefined;
  dir?: "auto" | "ltr" | "rtl" | undefined;
  /** Inline press handling — for spans nested inside a Text block (native inline links). */
  onPress?: (() => void) | undefined;
  /** Native only: wrapped-line callback (e.g. the toast's single/multi-line radius switch). */
  onTextLayout?: ((event: { nativeEvent: { lines: ReadonlyArray<unknown> } }) => void) | undefined;
  accessibilityLabel?: string | undefined;
  testID?: string | undefined;
  maxFontSizeMultiplier?: number | undefined;
};
