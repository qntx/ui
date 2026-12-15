export type DateTimeFieldProps = {
  /** The picked instant. */
  value: Date;
  onChange: (date: Date) => void;
  /** Earliest selectable instant. */
  minimumDate?: Date | undefined;
  accessibilityLabel: string;
  testID?: string | undefined;
};
