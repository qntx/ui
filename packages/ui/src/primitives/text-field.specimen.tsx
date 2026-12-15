import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { TextField } from "./text-field";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "forms",
  component: "TextField",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      const [text, setText] = useState("");
      return (
        <View testID="form-section" className="gap-3">
          <TextField
            value={text}
            onChangeText={setText}
            label="Display name"
            maxLength={30}
            testID="field-display-name"
          />
        </View>
      );
    },
    Multiline: () => {
      const [text, setText] = useState("Cats on the open protocol.");
      return (
        <TextField
          value={text}
          onChangeText={setText}
          label="Bio"
          multiline
          testID="field-multiline"
        />
      );
    },
    WithError: () => {
      const [text, setText] = useState("");
      return (
        <TextField
          value={text}
          onChangeText={setText}
          label="Bio"
          error="Required"
          testID="field-error"
        />
      );
    },
  },
});
