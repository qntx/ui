import { useState } from "react";
import { createRoot } from "react-dom/client";

import {
  Button,
  HoverCard,
  Pressable,
  Text,
  TextField,
  ThemeSync,
  UiProvider,
  View,
} from "@qntx/ui";
import { Button as SubpathButton } from "@qntx/ui/button";

import * as themeTokens from "./generated/theme";

import "./styles.css";

if (Button !== SubpathButton) {
  throw new Error("Button barrel and subpath differ");
}

function App() {
  const [value, setValue] = useState("");
  return (
    <UiProvider classes={themeTokens.classes}>
      <ThemeSync accent="copper" textSize="default" theme="light" tokens={themeTokens} />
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
        <View className="bg-product-fill rounded-card p-3" testID="consumer-product-surface">
          <Text className="text-product" testID="consumer-product-text">
            Product token surface
          </Text>
        </View>
        <HoverCard
          openDelay={0}
          closeDelay={0}
          accessibilityLabel="Consumer theme preview"
          trigger={
            <Pressable
              feedback="control"
              accessibilityLabel="Portal theme probe"
              testID="consumer-portal-trigger"
            >
              <Text>Portal theme probe</Text>
            </Pressable>
          }
          content={
            <span
              className="bg-product-fill text-product rounded-card inline-block px-2 py-1"
              data-testid="consumer-portal-product"
            >
              Portal product token
            </span>
          }
        />
      </View>
    </UiProvider>
  );
}

const root = document.querySelector("#root");
if (root === null) {
  throw new Error("missing #root");
}
createRoot(root).render(<App />);
