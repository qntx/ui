import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { SettingsSection } from "./settings-section";
import { SettingsSwitchRow } from "./settings-switch-row";

export const specimens = defineSpecimens({
  group: "settings",
  component: "SettingsSwitchRow",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      const [notifications, setNotifications] = useState(true);
      return (
        <SettingsSection title="Notifications">
          <SettingsSwitchRow
            icon="notifications"
            title="Push notifications"
            description="Mentions, replies, and reposts"
            value={notifications}
            onValueChange={setNotifications}
          />
          <SettingsSwitchRow
            icon="notifications"
            title="Email digest"
            value={false}
            onValueChange={setNotifications}
          />
          <SettingsSwitchRow
            icon="lock"
            title="Disabled"
            value
            onValueChange={setNotifications}
            disabled
          />
        </SettingsSection>
      );
    },
  },
});
