import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { Switch } from "./switch";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "forms",
  component: "Switch",
  platforms: ["web", "ios", "android"],
  states: {
    OnOff: () => {
      const [on, setOn] = useState(true);
      return (
        <View className="gap-3">
          <Switch
            value={on}
            onValueChange={setOn}
            label="Notifications"
            testID="switch-notifications"
          />
          <Switch value={false} onValueChange={setOn} label="Reposts" />
        </View>
      );
    },
    Disabled: () => {
      return (
        <Switch
          value
          disabled
          onValueChange={noop}
          label="Notifications"
          testID="switch-disabled"
        />
      );
    },
  },
});
