import { defineSpecimens } from "../gallery/define-specimens";
import { View } from "../primitives/view";
import { NoticeRow } from "./notice-row";

export const specimens = defineSpecimens({
  group: "content",
  component: "NoticeRow",
  platforms: ["web", "ios", "android"],
  states: {
    States: () => {
      return (
        <View className="gap-3 self-stretch">
          <NoticeRow
            label="You muted this account"
            actionLabel="Unmute"
            icon="mute"
            className="rounded-xl"
            testID="notice-row-muted"
            onPress={() => undefined}
          />
          <NoticeRow
            label="Post from an account you muted"
            actionLabel="Show"
            className="rounded-xl"
            testID="notice-row-embed"
            onPress={() => undefined}
          />
          <View className="w-48">
            <NoticeRow
              label="A hidden reply whose label wraps onto a second line"
              actionLabel="Show"
              icon="mute"
              className="rounded-xl"
              testID="notice-row-wrap"
              onPress={() => undefined}
            />
          </View>
        </View>
      );
    },
  },
});
