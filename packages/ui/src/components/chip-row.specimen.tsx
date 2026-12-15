import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { ChipRow } from "./chip-row";

export const specimens = defineSpecimens({
  group: "navigation",
  component: "ChipRow",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      const [value, setValue] = useState("all");
      return (
        <ChipRow
          options={[
            { key: "all", label: `All` },
            { key: "posts", label: `Posts` },
            { key: "replies", label: `Replies` },
            { key: "media", label: `Media` },
            { key: "articles", label: `Articles` },
          ]}
          value={value}
          onChange={setValue}
          testID="chip-row"
        />
      );
    },
  },
});
