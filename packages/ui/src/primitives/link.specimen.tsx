import { defineSpecimens } from "../gallery/define-specimens";
import { testHttp } from "../testing/brands";
import { Link } from "./link";
import { Text } from "./text";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "actions",
  component: "Link",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <View className="gap-2">
          <Link feedback="row" href="/dev/gallery" className="text-ink text-body font-semibold">
            <Text className="text-ink text-body font-semibold">In-app link</Text>
          </Link>
          <Link
            feedback="row"
            href={testHttp("https://example.com")}
            className="text-ink text-body"
          >
            <Text className="text-ink text-body underline">External link</Text>
          </Link>
        </View>
      );
    },
  },
});
