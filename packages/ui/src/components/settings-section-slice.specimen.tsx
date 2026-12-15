import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { View } from "../primitives/view";
import { SettingsRow } from "./settings-row";
import { SettingsSectionSlice } from "./settings-section";

export const specimens = defineSpecimens({
  group: "settings",
  component: "SettingsSectionSlice",
  platforms: ["web", "ios", "android"],
  states: {
    List: () => (
      <View>
        <SettingsSectionSlice first>
          <SettingsRow icon="note" title="AGPL-3.0-only" onPress={noop} />
        </SettingsSectionSlice>
        <SettingsSectionSlice>
          <SettingsRow icon="note" title="MIT" separator onPress={noop} />
        </SettingsSectionSlice>
        <SettingsSectionSlice last>
          <SettingsRow icon="note" title="Apache-2.0" separator onPress={noop} />
        </SettingsSectionSlice>
      </View>
    ),
  },
});
