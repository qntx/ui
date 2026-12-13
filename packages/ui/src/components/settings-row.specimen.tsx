import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { View } from "../primitives/view";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

export const specimens = defineSpecimens({
  group: "settings",
  component: "SettingsRow",
  platforms: ["web", "ios", "android"],
  states: {
    Variants: () => {
      return (
        <SettingsSection title="Rows">
          <SettingsRow
            icon="profile"
            title="With description"
            description="Name, bio, and avatar"
            onPress={noop}
          />
          <SettingsRow icon="settings" title="With value" value="System" onPress={noop} />
          <SettingsRow icon="check" title="Checked" checked onPress={noop} />
          <SettingsRow icon="delete" title="Destructive" destructive onPress={noop} />
          <SettingsRow title="Disabled" disabled onPress={noop} />
        </SettingsSection>
      );
    },
    Bare: () => {
      return (
        <View>
          <SettingsRow title="Title only" onPress={noop} />
        </View>
      );
    },
  },
});
