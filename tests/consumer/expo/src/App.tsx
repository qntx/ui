import { useEffect, useState } from "react";
import { Linking, View as RNView } from "react-native";

import { Button, ContextMenu, Pressable, Sheet, Text, UiProvider, View } from "@qntx/ui";
import { motion } from "@qntx/ui-tokens";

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
  return (
    <View className="flex-1 items-center justify-center gap-4 p-6">
      {state === "pressable" || state === "pressable-pressed" ? (
        // The press feedback is reanimated shared-value work driven by gesture-handler touches,
        // so testOnly_pressed never reaches it; the pressed state renders the feedback's end
        // state — the control scale the spring animates to — as a static transform.
        <RNView
          style={
            state === "pressable-pressed"
              ? { transform: [{ scale: motion.press.scale.control }] }
              : undefined
          }
        >
          <Pressable feedback="control" accessibilityLabel="Runtime pressable">
            <Text>Runtime pressable control</Text>
          </Pressable>
        </RNView>
      ) : null}
      {state === "sheet-open" ? (
        <Sheet open onOpenChange={() => undefined} title="Runtime sheet" snapPoints={["auto"]}>
          <Text>Runtime sheet body</Text>
        </Sheet>
      ) : null}
      {state === "context-menu" ? (
        // The open menu is not shot: opening it needs a long press, which simctl cannot inject.
        <ContextMenu
          feedback="control"
          accessibilityLabel="Runtime menu"
          items={[{ key: "share", label: "Share", onSelect: () => undefined }]}
        >
          <View className="bg-surface rounded-card p-3">
            <Text>Runtime menu target</Text>
          </View>
        </ContextMenu>
      ) : null}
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
