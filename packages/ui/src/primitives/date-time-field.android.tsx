import { DatePickerDialog, TimePickerDialog } from "@expo/ui/jetpack-compose";
import { useState } from "react";
import type { ReactElement } from "react";

import { formatFullTime } from "../format/format";
import { useUiLocale } from "../provider/ui-hooks";
import type { DateTimeFieldProps } from "./date-time-field.types";
import { Pressable } from "./pressable";
import { Text } from "./text";

/**
 * A date+time field on Android: no inline date+time picker exists (`displayedComponents:
 * "dateAndTime"` falls back to a date-only picker), so a field row opens the Material date and time
 * dialogs in sequence.
 */
export function DateTimeField({
  value,
  onChange,
  minimumDate,
  accessibilityLabel,
  testID,
}: DateTimeFieldProps): ReactElement {
  const locale = useUiLocale();
  const [step, setStep] = useState<"date" | "time" | undefined>(undefined);
  const [pickedDate, setPickedDate] = useState<Date | undefined>(undefined);
  return (
    <>
      <Pressable
        feedback="control"
        className="border-line-strong rounded-block min-h-12 justify-center px-3 py-3.5"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        onPress={() => {
          setStep("date");
        }}
      >
        <Text className="text-ink text-body">
          {formatFullTime(Math.floor(value.getTime() / 1000), locale)}
        </Text>
      </Pressable>
      {step === "date" ? (
        <DatePickerDialog
          initialDate={value.toISOString()}
          selectableDates={minimumDate === undefined ? {} : { start: minimumDate }}
          onDateSelected={(date) => {
            setPickedDate(date);
            setStep("time");
          }}
          onDismissRequest={() => {
            setStep(undefined);
          }}
        />
      ) : undefined}
      {step === "time" ? (
        <TimePickerDialog
          initialDate={value.toISOString()}
          is24Hour
          onDateSelected={(time) => {
            const merged = new Date(pickedDate ?? value);
            merged.setHours(time.getHours(), time.getMinutes(), 0, 0);
            onChange(minimumDate !== undefined && merged < minimumDate ? minimumDate : merged);
            setStep(undefined);
          }}
          onDismissRequest={() => {
            setStep(undefined);
          }}
        />
      ) : undefined}
    </>
  );
}
