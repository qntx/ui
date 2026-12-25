import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { Checkbox } from "./checkbox";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "forms",
  component: "Checkbox",
  platforms: ["web", "ios", "android"],
  states: {
    CheckedUnchecked: () => {
      const [remember, setRemember] = useState(false);
      return (
        <View className="gap-3">
          <Checkbox value={remember} onValueChange={setRemember} label="Remember me" />
          <Checkbox
            value
            onValueChange={setRemember}
            label="Keep me signed in"
            testID="checkbox-keep-signed-in"
          />
        </View>
      );
    },
    Disabled: () => {
      return (
        <Checkbox
          value
          disabled
          onValueChange={noop}
          label="Remember me"
          testID="checkbox-disabled"
        />
      );
    },
  },
});
