import type { ReactElement, ReactNode } from "react";

import type { IconSource } from "../primitives/icon.types";
import { Switch } from "../primitives/switch";
import { SettingsRow } from "./settings-row";

/** A {@link SettingsRow} whose trailing control is a {@link Switch} — the settings toggle shape. */
export function SettingsSwitchRow({
  title,
  description,
  icon,
  leading,
  value,
  onValueChange,
  disabled,
  separator,
  testID,
  rowTestID,
}: {
  title: string;
  description?: string | undefined;
  icon?: IconSource | undefined;
  leading?: ReactNode;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Dims the row and locks the switch. */
  disabled?: boolean | undefined;
  separator?: boolean | undefined;
  /** The Switch's id. */
  testID?: string | undefined;
  /** The row's own id when the row is asserted separately from the switch. */
  rowTestID?: string | undefined;
}): ReactElement {
  return (
    <SettingsRow
      title={title}
      description={description}
      icon={icon}
      leading={leading}
      control={
        <Switch
          label={title}
          value={value}
          disabled={disabled}
          onValueChange={onValueChange}
          testID={testID}
        />
      }
      disabled={disabled}
      separator={separator}
      testID={rowTestID}
    />
  );
}
