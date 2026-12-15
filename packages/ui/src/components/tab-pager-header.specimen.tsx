import { defineSpecimens } from "../gallery/define-specimens";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { TabPager, TabPagerHeader } from "./tab-pager";

export const specimens = defineSpecimens({
  group: "navigation",
  component: "TabPagerHeader",
  platforms: ["web", "ios", "android"],
  states: {
    InsidePager: () => {
      return (
        <View className="border-line h-40 rounded-xl border">
          <TabPager
            value="one"
            slots={{ one: 0 }}
            syncOffset={120}
            header={
              <View className="bg-surface p-3">
                <Text className="text-ink text-body font-bold">Pinned by TabPagerHeader</Text>
              </View>
            }
            renderPage={() => (
              <View className="flex-1">
                <TabPagerHeader />
                <View className="p-3">
                  <Text className="text-muted text-body">Page rows scroll under it</Text>
                </View>
              </View>
            )}
          />
        </View>
      );
    },
  },
});
