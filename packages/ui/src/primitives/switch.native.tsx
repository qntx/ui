import type { ReactElement } from "react";
import { Platform, Switch as RNSwitch } from "react-native";
import { useResolveClassNames } from "uniwind";

import { haptics } from "../platform/haptics";
import type { SwitchProps } from "./switch.types";

export function Switch({
  value,
  onValueChange,
  label,
  disabled,
  testID,
}: SwitchProps): ReactElement {
  const accent = useResolveClassNames("bg-accent");
  const accentContrast = useResolveClassNames("bg-accent-contrast");
  const line = useResolveClassNames("bg-line-strong");
  const thumb = useResolveClassNames("bg-on-scrim");
  return (
    <RNSwitch
      value={value}
      onValueChange={(next) => {
        if (Platform.OS === "android") {
          haptics.toggle(next);
        }
        onValueChange(next);
      }}
      disabled={disabled}
      accessibilityLabel={label}
      testID={testID}
      trackColor={{ true: accent.backgroundColor, false: line.backgroundColor }}
      thumbColor={value ? accentContrast.backgroundColor : thumb.backgroundColor}
    />
  );
}
