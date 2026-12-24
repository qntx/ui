import { useState } from "react";
import { createRoot } from "react-dom/client";

import { Button, Pressable, Text, TextField, UiProvider, View } from "@qntx/ui";
import { Button as SubpathButton } from "@qntx/ui/button";

import "./styles.css";

if (Button !== SubpathButton) {
  throw new Error("Button barrel and subpath differ");
}

function App() {
  const [value, setValue] = useState("");
  return (
    <UiProvider>
      <View className="gap-4 p-6">
        <Button label="Vite consumer button" variant="secondary" testID="consumer-button" />
        <TextField
          value={value}
          onChangeText={setValue}
          label="Consumer field"
          testID="consumer-field"
        />
        <Pressable
          feedback="control"
          accessibilityLabel="Consumer pressable"
          testID="consumer-pressable"
        >
          <Text>Pressable consumer control</Text>
        </Pressable>
      </View>
    </UiProvider>
  );
}

const root = document.querySelector("#root");
if (root === null) {
  throw new Error("missing #root");
}
createRoot(root).render(<App />);
