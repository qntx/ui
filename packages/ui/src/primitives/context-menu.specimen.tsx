import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { ContextMenu } from "./context-menu";
import { Text } from "./text";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "overlays",
  component: "ContextMenu",
  // System context menu on iOS, bottom sheet on Android and small web, pointer popup on desktop.
  platforms: ["web", "ios", "android"],
  responsive: true,
  drivers: {
    Default: [
      {
        action: "contextmenu",
        target: "context-menu-trigger",
        popup: "[role=dialog], [role=menu]",
      },
    ],
    Kinds: [
      {
        action: "contextmenu",
        target: "context-menu-kinds-trigger",
        popup: "[role=dialog], [role=menu]",
      },
    ],
    LongLabel: [
      {
        action: "contextmenu",
        target: "context-menu-long-trigger",
        popup: "[role=dialog], [role=menu]",
      },
    ],
  },
  states: {
    Default: () => {
      const [item, setItem] = useState("");
      return (
        <View className="gap-1">
          <ContextMenu
            feedback="control"
            accessibilityLabel="Context menu for alice@example.test"
            testID="context-menu-trigger"
            items={[
              {
                key: "copy-handle",
                label: `Copy handle`,
                icon: "copy",
                testID: "context-menu-item-copy",
                onSelect: () => {
                  setItem("copy-handle");
                },
              },
              {
                key: "share",
                label: `Share profile`,
                icon: "share",
                testID: "context-menu-item-share",
                onSelect: () => {
                  setItem("share");
                },
              },
            ]}
          >
            <View className="bg-surface h-11 items-center justify-center rounded-full px-4">
              <Text className="text-ink text-body">alice@example.test</Text>
            </View>
          </ContextMenu>
          {item === "" ? undefined : (
            <Text testID="context-menu-result" className="text-muted text-xs">
              {item}
            </Text>
          )}
        </View>
      );
    },
    Kinds: () => {
      return (
        <ContextMenu
          feedback="control"
          accessibilityLabel="Context menu for bob@example.test"
          testID="context-menu-kinds-trigger"
          items={[
            {
              key: "copy",
              label: `Copy text`,
              icon: "copy",
              selected: true,
              testID: "context-menu-kinds-copy",
              onSelect: noop,
            },
            {
              key: "share",
              label: `Share note`,
              icon: "share",
              subtitle: `Posts a link to this note`,
              testID: "context-menu-kinds-share",
              onSelect: noop,
            },
            {
              key: "delete",
              label: `Delete`,
              icon: "delete",
              destructive: true,
              testID: "context-menu-kinds-delete",
              onSelect: noop,
            },
          ]}
        >
          <View className="bg-surface h-11 items-center justify-center rounded-full px-4">
            <Text className="text-ink text-body">bob@example.test</Text>
          </View>
        </ContextMenu>
      );
    },
    LongLabel: () => {
      return (
        <ContextMenu
          feedback="control"
          accessibilityLabel="Context menu for carol@example.test"
          testID="context-menu-long-trigger"
          items={[
            {
              key: "long",
              label: `A menu item label long enough to wrap well past the row's edge`,
              icon: "info",
              testID: "context-menu-long-item",
              onSelect: noop,
            },
            {
              key: "share",
              label: `Share note`,
              icon: "share",
              onSelect: noop,
            },
          ]}
        >
          <View className="bg-surface h-11 items-center justify-center rounded-full px-4">
            <Text className="text-ink text-body">carol@example.test</Text>
          </View>
        </ContextMenu>
      );
    },
  },
});

const noop = (): void => undefined;
