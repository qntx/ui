import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { Slider } from "./slider";
import { Text } from "./text";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "forms",
  component: "Slider",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      const [volume, setVolume] = useState(50);
      return (
        <View className="gap-2">
          <Slider
            value={volume}
            onValueChange={setVolume}
            min={0}
            max={100}
            step={1}
            label="Volume"
            testID="gallery-slider"
          />
          <Text className="text-muted text-xs" testID="gallery-slider-value">
            {volume}
          </Text>
        </View>
      );
    },
    ScrubberInk: () => {
      const [position, setPosition] = useState(40);
      return (
        <View className="bg-card w-full gap-2 rounded-lg p-4">
          <Slider
            variant="scrubber"
            tone="ink"
            value={position}
            onValueChange={setPosition}
            min={0}
            max={100}
            step={1}
            label="Audio position"
            testID="gallery-slider-ink"
          />
        </View>
      );
    },
  },
});
