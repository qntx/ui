import { Host, DatePicker as SwiftDatePicker } from "@expo/ui/swift-ui";
import {
  accessibilityIdentifier,
  accessibilityLabel as accessibilityLabelModifier,
} from "@expo/ui/swift-ui/modifiers";
import type { ReactElement } from "react";

import type { DateTimeFieldProps } from "./date-time-field.types";

/** A date+time field on iOS: the SwiftUI `DatePicker` with its minute wheel inside a `Host`. */
export function DateTimeField({
  value,
  onChange,
  minimumDate,
  accessibilityLabel,
  testID,
}: DateTimeFieldProps): ReactElement {
  return (
    <Host matchContents>
      <SwiftDatePicker
        title={accessibilityLabel}
        selection={value}
        displayedComponents={["date", "hourAndMinute"]}
        {...(minimumDate === undefined ? {} : { range: { start: minimumDate } })}
        onDateChange={onChange}
        modifiers={[
          accessibilityLabelModifier(accessibilityLabel),
          ...(testID === undefined ? [] : [accessibilityIdentifier(testID)]),
        ]}
      />
    </Host>
  );
}
