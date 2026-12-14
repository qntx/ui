import { useEffect, useState } from "react";
import { Linking } from "react-native";

import { Button, ContextMenu, Pressable, Sheet, Text, UiProvider, View } from "@qntx/ui";

import { parseRuntimeState } from "./runtime-state";
import type { RuntimeState } from "./runtime-state";

function ConsumerScreen() {
  const [sheetOpen, setSheetOpen] = useState(true);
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
      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Consumer sheet"
        snapPoints={["auto"]}
      >
        <Text>Consumer sheet body</Text>
      </Sheet>
    </View>
  );
}

function RuntimeScreen({ state }: { state: RuntimeState }) {
  useEffect(() => {
    console.log(`QNTX_RUNTIME_READY ${state}`);
  }, [state]);
  // Press feedback and the open context menu are not shot: both need touch injection, which
  // simctl does not provide. The states shoot the same screen with the sheet closed and open.
  return (
    <View className="flex-1 items-center justify-center gap-4 p-6">
      <Pressable feedback="control" accessibilityLabel="Runtime pressable">
        <Text>Runtime pressable control</Text>
      </Pressable>
      <ContextMenu
        feedback="control"
        accessibilityLabel="Runtime menu"
        items={[{ key: "share", label: "Share", onSelect: () => undefined }]}
      >
        <View className="bg-surface rounded-card p-3">
          <Text>Runtime menu target</Text>
        </View>
      </ContextMenu>
      <Sheet
        open={state === "sheet-open"}
        onOpenChange={() => undefined}
        title="Runtime sheet"
        snapPoints={["auto"]}
      >
        <Text>Runtime sheet body</Text>
      </Sheet>
    </View>
  );
}

export function App() {
  const [state, setState] = useState<RuntimeState | undefined>(undefined);
  useEffect(() => {
    let mounted = true;
    void Linking.getInitialURL().then((url) => {
      const parsed = parseRuntimeState(url);
      if (mounted && parsed !== undefined) {
        setState(parsed);
      }
    });
    const subscription = Linking.addEventListener("url", ({ url }) => {
      const parsed = parseRuntimeState(url);
      if (parsed !== undefined) {
        setState(parsed);
      }
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  return (
    <UiProvider>
      {state === undefined ? <ConsumerScreen /> : <RuntimeScreen state={state} />}
    </UiProvider>
  );
}
