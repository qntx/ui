import { useState } from "react";

import { Button, ContextMenu, Pressable, Sheet, Text, UiProvider, View } from "@qntx/ui";

export function App() {
  const [sheetOpen, setSheetOpen] = useState(true);
  return (
    <UiProvider>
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
    </UiProvider>
  );
}
