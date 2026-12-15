import { defineSpecimens } from "../gallery/define-specimens";
import { useNow } from "../hooks/use-now";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { RelativeTime } from "./relative-time";

const HOUR = 3600;
const DAY = 24 * HOUR;

export const specimens = defineSpecimens({
  group: "content",
  component: "RelativeTime",
  platforms: ["web", "ios", "android"],
  states: {
    Ladder: () => {
      const now = useNow();
      return (
        <View className="gap-1">
          {[
            { caption: "now", at: now },
            { caption: "5 min ago", at: now - 5 * 60 },
            { caption: "3 hours ago", at: now - 3 * HOUR },
            { caption: "same year", at: now - 45 * DAY },
            { caption: "last year", at: now - 400 * DAY },
          ].map((item) => (
            <View key={item.caption} className="flex-row items-center gap-3">
              <Text className="text-muted w-24 text-xs">{item.caption}</Text>
              <RelativeTime createdAt={item.at} />
            </View>
          ))}
        </View>
      );
    },
  },
});
