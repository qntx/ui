import { useEffect, useState } from "react";
import {
  GestureHandlerRootView,
  useNativeGesture,
  usePanGesture,
} from "react-native-gesture-handler";

import {
  ActionSheet,
  ContextMenu,
  createScrollToTopController,
  GestureBoundary,
  Pressable,
  ScopedTheme,
  ScrollDefaultsContext,
  ScrollInset,
  ScrollRegistrationContext,
  Text,
  ThemeSync,
  UiProvider,
  View,
} from "@qntx/ui";
import type { UiStrings } from "@qntx/ui";
import { Button } from "@qntx/ui/button";

import * as themeTokens from "./generated/theme";

// tests/native-runtime/states.ts keeps the harness copy. The fixture ships as a standalone package
// and cannot import repo code; a drifted state name fails the real run with the ready timeout.
const RUNTIME_STATES = ["screen", "sheet-open"] as const;
const SETTLE_MS = 3_000;
const DWELL_MS = 10_000;

function ConsumerScreen() {
  const pan = usePanGesture();
  const pager = useNativeGesture();
  const [scroll] = useState(createScrollToTopController);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [stateIndex, setStateIndex] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let advance: ReturnType<typeof setTimeout> | undefined;
    const ready = setTimeout(() => {
      if (cancelled) {
        return;
      }
      console.log(`QNTX_RUNTIME_READY ${RUNTIME_STATES[stateIndex]}`);
      if (stateIndex < RUNTIME_STATES.length - 1) {
        advance = setTimeout(() => {
          if (!cancelled) {
            setSheetOpen(true);
            setStateIndex(stateIndex + 1);
          }
        }, DWELL_MS);
      }
    }, SETTLE_MS);
    return () => {
      cancelled = true;
      clearTimeout(ready);
      if (advance !== undefined) {
        clearTimeout(advance);
      }
    };
  }, [stateIndex]);
  return (
    <View className="bg-base flex-1 items-center justify-center gap-4 p-6" testID="consumer-canvas">
      <Text className="text-ink" testID="consumer-body">
        Expo consumer screen
      </Text>
      <Text className="text-reading text-ink" testID="consumer-reading">
        Reading
      </Text>
      <Text className="text-amount-hero text-ink" testID="consumer-amount">
        123.45
      </Text>
      <Button label="Native consumer button" onPress={() => setSheetOpen(true)} />
      <Pressable feedback="control" accessibilityLabel="Native pressable">
        <Text className="text-ink">Pressable native control</Text>
      </Pressable>
      <ContextMenu
        feedback="control"
        accessibilityLabel="Consumer menu"
        items={[{ key: "share", label: "Share", onSelect: () => undefined }]}
      >
        <View className="bg-card rounded-card p-3" testID="consumer-card">
          <Text className="text-ink">Context menu target</Text>
        </View>
      </ContextMenu>
      <View className="bg-accent h-2 w-2" testID="consumer-native-accent-probe" />
      <View className="bg-accent-solid h-2 w-2" testID="consumer-native-accent-solid-probe" />
      <Text className="text-accent" testID="consumer-native-accent-fg-probe">
        Accent fg probe
      </Text>
      <Text className="text-accent-contrast" testID="consumer-native-accent-contrast-probe">
        Accent contrast probe
      </Text>
      <View className="bg-product-fill rounded-card p-3" testID="consumer-native-product-surface">
        <Text className="text-product font-sans" testID="consumer-native-product-text">
          Native product token surface
        </Text>
      </View>
      <ScrollRegistrationContext value={scroll.register}>
        <ScrollDefaultsContext value={{ contentPaddingTop: 123, progressViewOffset: 150 }}>
          <ScrollInset bottom={36}>
            <GestureBoundary pan={pan} pager={pager}>
              <ActionSheet
                open={sheetOpen}
                onOpenChange={setSheetOpen}
                title="Consumer actions"
                items={[
                  {
                    key: "consumer",
                    label: "Consumer action",
                    onSelect: () => undefined,
                    testID: "consumer-action",
                  },
                ]}
              />
            </GestureBoundary>
          </ScrollInset>
        </ScrollDefaultsContext>
      </ScrollRegistrationContext>
    </View>
  );
}

const CONSUMER_STRINGS: UiStrings = {
  audioPosition: "Audio position",
  back: "Back",
  cancel: "Cancel",
  close: "Close",
  copyDetails: "Copy details",
  hidePanel: "Hide panel",
  imageOptions: "Image options",
  loading: "Loading",
  moveDown: "Move down",
  moveUp: "Move up",
  next: "Next",
  now: "now",
  pause: "Pause",
  play: "Play",
  previous: "Previous",
  reorderHint: "Press the up or down arrow to move",
  retry: "Retry",
  showPanel: "Show panel",
  somethingWentWrong: "Something went wrong",
  unmute: "Unmute",
  avatarAlt: (name) => `${name}'s avatar`,
  andOthers: (names, others) => `${names} and ${others} ${others === 1 ? "other" : "others"}`,
  imagePosition: (position, count) => `Image ${position} of ${count}`,
  movedTo: (position, count) => `Moved to position ${position} of ${count}`,
};

export function App({
  theme = "light",
  accent,
}: {
  theme?: "light" | "dark";
  accent?: string | undefined;
}) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <UiProvider classes={themeTokens.classes} strings={CONSUMER_STRINGS}>
        <ThemeSync accent={accent} textSize="default" theme={theme} tokens={themeTokens} />
        <ScopedTheme theme={theme === "light" ? "dark" : "light"}>
          <ScopedTheme theme={theme}>
            <ConsumerScreen />
          </ScopedTheme>
        </ScopedTheme>
      </UiProvider>
    </GestureHandlerRootView>
  );
}
