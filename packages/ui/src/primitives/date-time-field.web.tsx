import type { ReactElement } from "react";

import type { DateTimeFieldProps } from "./date-time-field.types";

const pad = (value: number): string => String(value).padStart(2, "0");

/** `datetime-local` values are wall time in the user's zone — no `Z`, no offset. */
const toLocalInput = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** The native `datetime-local` input styled like the other fields; `min` floors the picker. */
export function DateTimeField({
  value,
  onChange,
  minimumDate,
  accessibilityLabel,
  testID,
}: DateTimeFieldProps): ReactElement {
  return (
    <input
      type="datetime-local"
      value={toLocalInput(value)}
      min={minimumDate === undefined ? undefined : toLocalInput(minimumDate)}
      aria-label={accessibilityLabel}
      data-testid={testID}
      onChange={(event) => {
        // An incomplete field reports "" — keep the old value until a full date parses.
        const next = new Date(event.currentTarget.value);
        if (!Number.isNaN(next.getTime())) {
          onChange(next);
        }
      }}
      className="text-ink text-body border-line-strong rounded-block h-12 w-full border bg-transparent px-3"
    />
  );
}
