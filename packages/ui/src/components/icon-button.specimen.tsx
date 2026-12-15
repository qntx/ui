import type { ReactElement, ReactNode } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { BlurTarget, BlurTargetProvider } from "../primitives/blur-target";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { IconButton } from "./icon-button";
import type { IconButtonSize, IconButtonVariant } from "./icon-button.types";

const SIZES = ["xl", "lg", "md", "sm", "xs"] as const satisfies ReadonlyArray<IconButtonSize>;
const GLYPHS = ["close", "back", "more", "plus", "explore"] as const;

function sizeRows(variant: IconButtonVariant): ReactElement {
  return (
    <View className="gap-2">
      {SIZES.map((size) => (
        <View key={size} className="flex-row items-center gap-2">
          {GLYPHS.map((icon) => (
            <IconButton
              key={icon}
              icon={icon}
              variant={variant}
              size={size}
              accessibilityLabel={icon}
              onPress={noop}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

function labelled(label: string, children: ReactNode): ReactElement {
  return (
    <View className="gap-1.5">
      <Text className="text-2xs text-muted">{label}</Text>
      {children}
    </View>
  );
}

export const specimens = defineSpecimens({
  group: "actions",
  component: "IconButton",
  platforms: ["web", "ios", "android"],
  states: {
    Grid: () => {
      return (
        <View className="gap-4">
          <View className="flex-row flex-wrap gap-4">
            {labelled(`plain`, sizeRows("plain"))}
            {labelled(`tonal`, sizeRows("tonal"))}
            {labelled(`primary`, sizeRows("primary"))}
          </View>
          <View className="flex-row flex-wrap gap-4">
            {/* The busy strip the glass discs sit over; on Android they sample it live. */}
            {labelled(
              `glass`,
              <BlurTargetProvider>
                <View className="relative">
                  <BlurTarget className="absolute inset-0">
                    <View className="flex-1 flex-row gap-1">
                      <View className="bg-danger/50 flex-1 rounded-lg" />
                      <View className="bg-gain/50 flex-1 rounded-lg" />
                      <View className="bg-ink/50 flex-1 rounded-lg" />
                      <View className="bg-warning/50 flex-1 rounded-lg" />
                    </View>
                  </BlurTarget>
                  <View className="p-1.5">{sizeRows("glass")}</View>
                </View>
              </BlurTargetProvider>,
            )}
            {labelled(`scrim`, <View className="bg-scrim p-1.5">{sizeRows("scrim")}</View>)}
          </View>
        </View>
      );
    },
    Close: () => {
      const variants = ["plain", "tonal", "primary", "glass", "scrim"] as const;
      return (
        <BlurTargetProvider>
          <View className="gap-2">
            <View className="flex-row gap-3">
              {variants.map((variant) => (
                <Text key={variant} className="text-2xs text-muted w-13">
                  {variant}
                </Text>
              ))}
            </View>
            {SIZES.map((size) => (
              <View key={size} className="flex-row items-center gap-3">
                {variants.map((variant) => (
                  <View key={variant} className="w-13 items-center">
                    {variant === "glass" ? (
                      <View className="relative">
                        <BlurTarget className="absolute inset-0">
                          <View className="bg-ink/40 absolute inset-0 rounded-lg" />
                        </BlurTarget>
                        <View className="p-1.5">
                          <IconButton
                            icon="close"
                            variant="glass"
                            size={size}
                            accessibilityLabel="Close"
                            onPress={noop}
                          />
                        </View>
                      </View>
                    ) : variant === "scrim" ? (
                      <View className="bg-scrim p-1.5">
                        <IconButton
                          icon="close"
                          variant="scrim"
                          size={size}
                          accessibilityLabel="Close"
                          onPress={noop}
                        />
                      </View>
                    ) : (
                      <IconButton
                        icon="close"
                        variant={variant}
                        size={size}
                        accessibilityLabel="Close"
                        onPress={noop}
                      />
                    )}
                  </View>
                ))}
              </View>
            ))}
          </View>
        </BlurTargetProvider>
      );
    },
    States: () => {
      return (
        <View className="gap-4">
          <View className="flex-row items-center gap-3">
            <IconButton icon="close" disabled accessibilityLabel="Disabled" onPress={noop} />
            <IconButton
              icon="emoji"
              accessibilityDisabled
              accessibilityLabel="Unavailable"
              accessibilityHint="Unavailable while offline"
              onPress={noop}
            />
            <IconButton icon="like" selected accessibilityLabel="Liked" onPress={noop} />
            <IconButton
              icon="bookmarks"
              selected
              variant="tonal"
              accessibilityLabel="Saved"
              onPress={noop}
            />
          </View>
          <View className="flex-row items-center gap-3">
            <IconButton icon="more" tone="muted" accessibilityLabel="More" onPress={noop} />
            <View className="bg-scrim flex-row gap-3 p-1.5">
              <IconButton icon="more" tone="on-scrim" accessibilityLabel="More" onPress={noop} />
            </View>
          </View>
        </View>
      );
    },
  },
});
