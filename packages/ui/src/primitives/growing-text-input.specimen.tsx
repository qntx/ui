import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { GrowingTextInput } from "./growing-text-input";

export const specimens = defineSpecimens({
  group: "forms",
  component: "GrowingTextInput",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      const [value, setValue] = useState("");
      return (
        <GrowingTextInput
          value={value}
          onChangeText={setValue}
          accessibilityLabel="Message"
          placeholder="Write something…"
        />
      );
    },
    Grown: () => {
      const [value, setValue] = useState(
        "A first line\nand a second line\nand a third line\nand a fourth line\nand a fifth line\nand a sixth line\nand a seventh line",
      );
      return (
        <GrowingTextInput
          value={value}
          onChangeText={setValue}
          accessibilityLabel="Message"
          maxRows={6}
        />
      );
    },
  },
});
