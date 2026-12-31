import type { ReactElement } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { Icon } from "../primitives/icon";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { InfoRow } from "./info-section";

const IDENTIFIER = "id-0123456789abcdef-0123456789abcdef-0123456789abcdef-01234567";

const copyable = (value: string): ReactElement => (
  <View className="flex-row items-start gap-1.5">
    <Text className="text-ink flex-1 text-end font-mono text-xs break-all">{value}</Text>
    <Icon name="copy" size="inline" className="text-muted mt-0.5 shrink-0" />
  </View>
);

export const specimens = defineSpecimens({
  group: "content",
  component: "InfoRow",
  platforms: ["web", "ios", "android"],
  states: {
    Short: () => {
      return (
        <View className="w-72">
          <InfoRow label="Client">
            <Text className="text-ink text-body">ui-web</Text>
          </InfoRow>
        </View>
      );
    },
    LongMonoValue: () => {
      return (
        <View className="w-72">
          <InfoRow label="Identifier">{copyable(IDENTIFIER)}</InfoRow>
        </View>
      );
    },
    LongLabel: () => {
      return (
        <View className="w-72">
          <InfoRow label="A row label long enough to wrap across two lines">
            <Text className="text-ink text-body">Short value</Text>
          </InfoRow>
        </View>
      );
    },
  },
});
