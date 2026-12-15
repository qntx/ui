export type CheckboxProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Accessible name; not rendered visually. */
  label: string;
  disabled?: boolean | undefined;
  testID?: string | undefined;
};
