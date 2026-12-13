import { defineSpecimens } from "../gallery/define-specimens";
import { SheetTitle } from "./sheet-title";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "navigation",
  component: "SheetTitle",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <View className="bg-card p-4">
          <SheetTitle>Post options</SheetTitle>
        </View>
      );
    },
  },
});
