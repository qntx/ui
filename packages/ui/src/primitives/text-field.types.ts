import type { ReactNode } from "react";

export type TextFieldInputMode =
  | "none"
  | "text"
  | "decimal"
  | "numeric"
  | "tel"
  | "search"
  | "email"
  | "url";

export type TextFieldAutoComplete =
  | "off"
  | "email"
  | "username"
  | "current-password"
  | "new-password"
  | "tel"
  | "url";

export type TextFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** Accessible name, rendered as the floating label. */
  label: string;
  placeholder?: string | undefined;
  /** Error message shown below the field; marks the field invalid. */
  error?: string | undefined;
  /** Helper text under the field while there is no error. */
  hint?: string | undefined;
  /** Shows a `n/max` counter at the top-right and limits input length. */
  maxLength?: number | undefined;
  /** With `maxLength`, shows the counter only once the value reaches this many characters. */
  counterFrom?: number | undefined;
  /** Renders a multiline auto-growing field (the TextArea primitive) instead of a single row. */
  multiline?: boolean | undefined;
  secure?: boolean | undefined;
  /**
   * Visible text that must not leave the field: turns off spellcheck, autocorrect and
   * autocapitalization, so neither cloud spellcheckers nor keyboard dictionaries see it (recovery
   * phrases). `secure` fields get this from the platform already.
   */
  sensitive?: boolean | undefined;
  /** Content pinned inside the trailing edge of a single-line field. */
  trailing?: ReactNode;
  /** Enter (web) / the keyboard's submit key (native) fires it — for add-style single fields. */
  onSubmit?: (() => void) | undefined;
  autoComplete?: TextFieldAutoComplete | undefined;
  inputMode?: TextFieldInputMode | undefined;
  disabled?: boolean | undefined;
  testID?: string | undefined;
};
