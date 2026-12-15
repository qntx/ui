import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

export const specimens = defineSpecimens({
  group: "settings",
  component: "SettingsSection",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <SettingsSection title="Account">
          <SettingsRow
            icon="profile"
            title="Profile"
            description="Name, bio, and avatar"
            onPress={noop}
          />
          <SettingsRow icon="settings" title="Appearance" value="System" onPress={noop} />
          <SettingsRow icon="delete" title="Delete account" destructive onPress={noop} />
          <SettingsRow title="Unavailable" disabled onPress={noop} />
        </SettingsSection>
      );
    },
  },
});
