import type { TextFieldProps } from "./text-field.types";

export type TextAreaProps = TextFieldProps & {
  /** Minimum visible rows (default 3). */
  minRows?: number | undefined;
  /** Maximum visible rows before scrolling (default 10). */
  maxRows?: number | undefined;
};
