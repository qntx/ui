import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { View } from "../primitives/view";
import { SegmentedControl } from "./segmented-control";

export const specimens = defineSpecimens({
  group: "navigation",
  component: "SegmentedControl",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      const [value, setValue] = useState("forYou");
      return (
        <SegmentedControl
          options={[
            { value: "forYou", label: `For you` },
            { value: "following", label: `Following` },
            { value: "live", label: `Live` },
          ]}
          value={value}
          onChange={setValue}
          accessibilityLabel="Feed"
          testID="segmented-feed"
        />
      );
    },
    LongLabels: () => {
      const [value, setValue] = useState("all");
      const [zhValue, setZhValue] = useState("all");
      return (
        <View className="gap-4">
          <SegmentedControl
            options={[
              { value: "all", label: `Everything` },
              { value: "mentions", label: `Mentions and replies` },
              { value: "following", label: `Following only` },
            ]}
            value={value}
            onChange={setValue}
            accessibilityLabel="Notification filter"
          />
          <SegmentedControl
            options={[
              { value: "all", label: `全部动态` },
              { value: "mentions", label: `提及与回复` },
              { value: "following", label: `只看关注` },
            ]}
            value={zhValue}
            onChange={setZhValue}
            accessibilityLabel="通知筛选"
          />
        </View>
      );
    },
  },
});
