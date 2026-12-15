// jest stub for @expo/ui/jetpack-compose: the real controls are native Expo UI views with no
// renderer under jest, so they map to plain RN elements that tests can query and press. Dialog
// picks advance the initial date by a day (date) or an hour (time) to simulate a user choice.
import type { ReactElement, ReactNode } from "react";
import { Pressable, Text as RNText, View } from "react-native";

export function Host(props: { children?: ReactNode; testID?: string }): ReactElement {
  return <View testID="jetpack-host" {...props} />;
}

const initial = (iso: string | undefined): Date => {
  const date = iso === undefined ? new Date(0) : new Date(iso);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
};

export function DatePickerDialog(props: {
  initialDate?: string | undefined;
  selectableDates?: { start?: Date; end?: Date };
  confirmButtonLabel?: string;
  dismissButtonLabel?: string;
  onDateSelected?: (date: Date) => void;
  onDismissRequest: () => void;
}): ReactElement {
  return (
    <Pressable
      testID="android-date-picker-dialog"
      accessibilityValue={{
        text: `min:${props.selectableDates?.start?.toISOString() ?? "-"}`,
      }}
      onPress={() => {
        props.onDateSelected?.(new Date(initial(props.initialDate).getTime() + 86_400_000));
      }}
    >
      <RNText>DatePickerDialog</RNText>
    </Pressable>
  );
}

export function TimePickerDialog(props: {
  initialDate?: string | undefined;
  is24Hour?: boolean;
  onDateSelected?: (date: Date) => void;
  onDismissRequest: () => void;
}): ReactElement {
  return (
    <Pressable
      testID="android-time-picker-dialog"
      onPress={() => {
        props.onDateSelected?.(new Date(initial(props.initialDate).getTime() + 3_600_000));
      }}
    >
      <RNText>TimePickerDialog</RNText>
    </Pressable>
  );
}
