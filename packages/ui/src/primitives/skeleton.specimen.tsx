import { defineSpecimens } from "../gallery/define-specimens";
import { Skeleton } from "./skeleton";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "surfaces",
  component: "Skeleton",
  platforms: ["web", "ios", "android"],
  states: {
    Shapes: () => (
      <View className="gap-2">
        <View className="flex-row items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <Skeleton className="h-4 w-32 rounded-full" />
        </View>
        <Skeleton className="h-4 w-64 rounded-full" />
        <Skeleton className="h-4 w-48 rounded-full" />
      </View>
    ),
  },
});
