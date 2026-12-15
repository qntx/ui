import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { TextArea } from "./text-area";

export const specimens = defineSpecimens({
  group: "forms",
  component: "TextArea",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      const [bio, setBio] = useState("");
      return (
        <TextArea
          value={bio}
          onChangeText={setBio}
          label="Bio"
          maxLength={280}
          testID="field-bio"
        />
      );
    },
  },
});
