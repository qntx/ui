import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { DateTimeField } from "./date-time-field";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "forms",
  component: "DateTimeField",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      const [date, setDate] = useState(() => new Date(Date.now() + 86_400_000));
      return (
        <View testID="form-section" className="gap-3">
          <DateTimeField
            value={date}
            onChange={setDate}
            minimumDate={new Date(Date.now() + 300_000)}
            accessibilityLabel="End time"
            testID="field-end-time"
          />
        </View>
      );
    },
  },
});
