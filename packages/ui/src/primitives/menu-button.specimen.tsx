import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { MenuButton } from "./menu-button";
import { Text } from "./text";
import { View } from "./view";

const TRIGGER = (
  <View
    testID="menu-trigger"
    className="bg-primary h-11 items-center justify-center rounded-full px-4"
  >
    <Text className="text-on-primary text-body font-bold">Open menu</Text>
  </View>
);

export const specimens = defineSpecimens({
  group: "overlays",
  component: "MenuButton",
  // Card-menu panel at desktop widths, bottom sheet at mobile widths and on native.
  platforms: ["web", "ios", "android"],
  responsive: true,
  drivers: {
    Default: [{ action: "click", target: "menu-trigger", popup: "[role=dialog], [role=menu]" }],
    Submenu: [
      {
        action: "click",
        target: "menu-trigger",
        popup: "[role=dialog], [role=menu]",
        thenClick: "menu-item-sort",
      },
    ],
  },
  states: {
    Default: () => {
      const [item, setItem] = useState("");
      return (
        <View className="gap-1">
          <MenuButton
            trigger={TRIGGER}
            accessibilityLabel="Open menu"
            items={[
              {
                key: "share",
                label: `Share`,
                icon: "share",
                testID: "menu-item-share",
                onSelect: () => {
                  setItem("share");
                },
              },
              {
                key: "copy",
                label: `Copy link`,
                icon: "copy",
                testID: "menu-item-copy",
                onSelect: () => {
                  setItem("copy");
                },
              },
              {
                key: "delete",
                label: `Delete`,
                icon: "delete",
                destructive: true,
                testID: "menu-item-delete",
                onSelect: () => {
                  setItem("delete");
                },
              },
            ]}
          />
          {item === "" ? undefined : (
            <Text testID="menu-result" className="text-muted text-xs">
              {item}
            </Text>
          )}
        </View>
      );
    },
    Submenu: () => {
      const [item, setItem] = useState("");
      return (
        <View className="gap-1">
          <MenuButton
            trigger={TRIGGER}
            accessibilityLabel="Open menu"
            items={[
              {
                key: "sort",
                label: `Sort by`,
                icon: "settings",
                testID: "menu-item-sort",
                submenu: [
                  {
                    key: "newest",
                    label: `Newest`,
                    selected: true,
                    testID: "menu-item-newest",
                    onSelect: () => {
                      setItem("newest");
                    },
                  },
                  {
                    key: "oldest",
                    label: `Oldest`,
                    selected: false,
                    testID: "menu-item-oldest",
                    onSelect: () => {
                      setItem("oldest");
                    },
                  },
                  {
                    key: "top",
                    label: `Top`,
                    selected: false,
                    testID: "menu-item-top",
                    onSelect: () => {
                      setItem("top");
                    },
                  },
                ],
              },
              {
                key: "share",
                label: `Share`,
                icon: "share",
                testID: "menu-item-share",
                onSelect: () => {
                  setItem("share");
                },
              },
            ]}
          />
          {item === "" ? undefined : (
            <Text testID="menu-result" className="text-muted text-xs">
              {item}
            </Text>
          )}
        </View>
      );
    },
  },
});
