import { defineSpecimens } from "../gallery/define-specimens";
import { testHttp } from "../testing/brands";
import { InlineLink } from "./inline-link";
import { Text } from "./text";

export const specimens = defineSpecimens({
  group: "actions",
  component: "InlineLink",
  platforms: ["web", "ios", "android"],
  states: {
    InText: () => {
      return (
        <Text className="text-ink text-body">
          Read the{" "}
          <InlineLink href={testHttp("https://example.com")} className="text-ink underline">
            announcement post
          </InlineLink>{" "}
          for details.
        </Text>
      );
    },
  },
});
