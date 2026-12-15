import { defineSpecimens } from "../gallery/define-specimens";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { TabPager, TabPagerHeader } from "./tab-pager";

const SLOTS: Readonly<Record<string, number>> = { posts: 0, replies: 1 };

export const specimens = defineSpecimens({
  group: "navigation",
  component: "TabPager",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <View className="border-line h-48 rounded-xl border">
          <TabPager
            value="posts"
            slots={SLOTS}
            syncOffset={120}
            header={
              <View className="bg-surface p-3">
                <Text className="text-ink text-body font-bold">Shared header</Text>
              </View>
            }
            renderPage={(key) => (
              <View className="flex-1">
                <TabPagerHeader />
                <View className="p-3">
                  <Text className="text-muted text-body">{key}</Text>
                </View>
              </View>
            )}
          />
        </View>
      );
    },
  },
});
