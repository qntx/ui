import { defineSpecimens } from "../gallery/define-specimens";
import { Icon } from "./icon";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "foundations",
  component: "Icon",
  platforms: ["web", "ios", "android"],
  states: {
    Sizes: () => {
      return (
        <View className="flex-row flex-wrap items-center gap-4">
          <Icon name="like" size="glyph" accessibilityLabel="Glyph" />
          <Icon name="like" size="inline" accessibilityLabel="Inline" />
          <Icon name="like" size="row" accessibilityLabel="Row" />
          <Icon name="like" size="action" accessibilityLabel="Action" />
          <Icon name="like" size="nav" accessibilityLabel="Navigation" />
          <Icon name="like" size="header" accessibilityLabel="Header" />
          <Icon name="like" size="video" accessibilityLabel="Video" />
          <Icon name="like" size="hero" accessibilityLabel="Hero" />
        </View>
      );
    },
    Active: () => {
      return (
        <View className="flex-row items-center gap-4">
          <Icon name="like" size="nav" accessibilityLabel="Inactive" />
          <Icon name="like" size="nav" active accessibilityLabel="Active" />
        </View>
      );
    },
  },
});
