import type { ReactElement } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { Icon } from "../primitives/icon";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { InfoRow, InfoSection } from "./info-section";

const IDENTIFIER = "id-0123456789abcdef-0123456789abcdef-0123456789abcdef-01234567";

const copyable = (value: string): ReactElement => (
  <View className="flex-row items-start gap-1.5">
    <Text className="text-ink flex-1 text-end font-mono text-xs break-all">{value}</Text>
    <Icon name="copy" size="inline" className="text-muted mt-0.5 shrink-0" />
  </View>
);

export const specimens = defineSpecimens({
  group: "content",
  component: "InfoSection",
  platforms: ["web", "ios", "android"],
  states: {
    Author: () => {
      return (
        <View className="w-72">
          <InfoSection title="Author">
            <InfoRow label="Name">
              <Text className="text-ink text-lg font-bold">Alice</Text>
            </InfoRow>
            <InfoRow label="Identifier">{copyable(IDENTIFIER)}</InfoRow>
          </InfoSection>
        </View>
      );
    },
    Time: () => {
      return (
        <View className="w-72">
          <InfoSection title="Time">
            <InfoRow label="Created">
              <Text className="text-ink text-body">Oct 12, 2025, 14:32</Text>
            </InfoRow>
          </InfoSection>
        </View>
      );
    },
    Provenance: () => {
      return (
        <View className="w-72">
          <InfoSection title="Provenance">
            <InfoRow label="Client">
              <Text className="text-ink text-body">ui-web</Text>
            </InfoRow>
            <InfoRow label="Checksum">
              <Text className="text-ink text-body">Verified level 24</Text>
            </InfoRow>
          </InfoSection>
        </View>
      );
    },
    LongLabelAndValue: () => {
      return (
        <View className="w-72">
          <InfoSection title="A section heading long enough to wrap in the gallery">
            <InfoRow label="A row label long enough to wrap across two lines">
              {copyable(IDENTIFIER)}
            </InfoRow>
          </InfoSection>
        </View>
      );
    },
  },
});
