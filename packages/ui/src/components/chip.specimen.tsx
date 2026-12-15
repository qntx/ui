import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { View } from "../primitives/view";
import { Chip } from "./chip";

export const specimens = defineSpecimens({
  group: "actions",
  component: "Chip",
  platforms: ["web", "ios", "android"],
  states: {
    Selectable: () => {
      const [selected, setSelected] = useState(true);
      return (
        <View className="flex-row flex-wrap gap-3">
          <Chip
            label="Following"
            selected={selected}
            onPress={() => {
              setSelected(!selected);
            }}
          />
          <Chip label="Followers" onPress={noop} />
        </View>
      );
    },
    WithIcon: () => {
      return <Chip label="Verified" icon="verified" onPress={noop} />;
    },
    Static: () => {
      return <Chip label="Static" />;
    },
  },
});
