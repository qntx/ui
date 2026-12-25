import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import {
  ActionSheet,
  ContextMenu,
  Pressable,
  ScopedTheme,
  Text,
  ThemeSync,
  UiProvider,
  View,
} from "@qntx/ui";
import { Button } from "@qntx/ui/button";

import * as themeTokens from "./generated/theme";

// tests/native-runtime/states.ts keeps the harness copy. The fixture ships as a standalone package
// and cannot import repo code; a drifted state name fails the real run with the ready timeout.
const RUNTIME_STATES = ["screen", "sheet-open"] as const;
const SETTLE_MS = 3_000;
const DWELL_MS = 10_000;

function ConsumerScreen() {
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
    <View className="flex-1 items-center justify-center gap-4 p-6">
      <Text>Expo consumer screen</Text>
      <Button label="Native consumer button" onPress={() => setSheetOpen(true)} />
      <Pressable feedback="control" accessibilityLabel="Native pressable">
        <Text>Pressable native control</Text>
      </Pressable>
      <ContextMenu
        feedback="control"
        accessibilityLabel="Consumer menu"
        items={[{ key: "share", label: "Share", onSelect: () => undefined }]}
      >
        <View className="bg-surface rounded-card p-3">
          <Text>Context menu target</Text>
        </View>
      </ContextMenu>
      <View className="bg-accent h-2 w-2" testID="consumer-native-accent-probe" />
      <View className="bg-product-fill rounded-card p-3" testID="consumer-native-product-surface">
        <Text className="text-product font-sans" testID="consumer-native-product-text">
          Native product token surface
        </Text>
      </View>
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
    </View>
  );
}

export function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <UiProvider classes={themeTokens.classes}>
        <ThemeSync accent="copper" textSize="default" theme="dark" tokens={themeTokens} />
        <ScopedTheme theme="dark">
          <ScopedTheme theme="light">
            <ConsumerScreen />
          </ScopedTheme>
        </ScopedTheme>
      </UiProvider>
    </GestureHandlerRootView>
  );
}
