import { useState } from "react";

import { Button } from "../components/button";
import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { Pressable } from "./pressable";
import { PressableSurface } from "./pressable-surface";
import { Text } from "./text";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "actions",
  component: "PressableSurface",
  platforms: ["web", "ios", "android"],
  states: {
    Card: () => {
      return (
        <PressableSurface
          href="/"
          className="border-line rounded-xl border p-4"
          testID="surface-demo"
        >
          <Text className="text-ink text-body">The whole card navigates</Text>
          <Text className="text-muted text-body">
            Buttons and links inside keep their own press.
          </Text>
          <Pressable
            feedback="control"
            className="bg-surface mt-2 h-20 items-center justify-center rounded-lg"
            accessibilityLabel="Media"
            testID="surface-media"
            onPress={noop}
          >
            <Text className="text-muted text-body">Media presses the card</Text>
          </Pressable>
          <View className="mt-2 flex-row">
            <Button label="Inner button" variant="outline" size="sm" onPress={noop} />
          </View>
        </PressableSurface>
      );
    },
    ContextMenu: () => {
      const [opened, setOpened] = useState(false);
      return (
        <View className="gap-2">
          <PressableSurface
            className="border-line rounded-xl border p-4"
            accessibilityActions={[
              { name: "bookmark", label: "Bookmark" },
              { name: "info", label: "Post info" },
              { name: "copy-link", label: "Copy link" },
            ]}
            testID="surface-context-menu"
            onAccessibilityAction={() => {
              setOpened(true);
            }}
            onLongPress={() => {
              setOpened(true);
            }}
          >
            <Text className="text-ink text-body">Right-click, hold or use the menu key</Text>
            <Text className="text-muted text-body">
              The card menu opens at the pointer; the actions rotor mirrors it.
            </Text>
          </PressableSurface>
          {opened ? (
            <Text className="text-muted text-body" testID="surface-menu-opened">
              Menu gesture fired
            </Text>
          ) : undefined}
        </View>
      );
    },
  },
});
