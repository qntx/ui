import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { IconButton } from "./icon-button";
import { TopBarScreen } from "./top-bar";

export const specimens = defineSpecimens({
  group: "navigation",
  component: "TopBarScreen",
  platforms: ["web", "ios", "android"],
  states: {
    TitleOnly: () => (
      <TopBarScreen title="Settings">
        <View className="bg-base h-32" />
      </TopBarScreen>
    ),
    WithBack: () => (
      <TopBarScreen title="Following" onBack={noop}>
        <View className="bg-base h-32" />
      </TopBarScreen>
    ),
    WithSubtitle: () => (
      <TopBarScreen title="Following" subtitle="Alice" onBack={noop}>
        <View className="bg-base h-32" />
      </TopBarScreen>
    ),
    WithTrailing: () => (
      <TopBarScreen
        title="Notifications"
        subtitle="Mentions and replies"
        onBack={noop}
        trailing={
          <IconButton variant="glass" icon="more" accessibilityLabel="More" onPress={noop} />
        }
      >
        <View className="bg-base h-32" />
      </TopBarScreen>
    ),
    WithAccessory: () => (
      <TopBarScreen
        title="Profile"
        onBack={noop}
        accessory={
          <View className="px-4 pb-2">
            <Text className="text-muted text-xs">Pinned tabs</Text>
          </View>
        }
      >
        <View className="bg-base h-32" />
      </TopBarScreen>
    ),
    LongTitle: () => (
      <TopBarScreen
        title="A very long page title that cannot fit on one line of the header"
        onBack={noop}
      >
        <View className="bg-base h-32" />
      </TopBarScreen>
    ),
  },
});
