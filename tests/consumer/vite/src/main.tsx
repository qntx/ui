import { useState } from "react";
import { createRoot } from "react-dom/client";

import {
  Button,
  createScrollToTopController,
  GestureBoundary,
  HoverCard,
  ScrollDefaultsContext,
  ScrollInset,
  ScrollRegistrationContext,
  Pressable,
  Text,
  TextField,
  ThemeSync,
  UiProvider,
  View,
} from "@qntx/ui";
import { resolveAccent } from "@qntx/ui-tokens";
import { Button as SubpathButton } from "@qntx/ui/button";

import * as themeTokens from "./generated/theme";

import "./styles.css";

if (Button !== SubpathButton) {
  throw new Error("Button barrel and subpath differ");
}

const params = new URLSearchParams(window.location.search);
const theme = params.get("theme") === "dark" ? "dark" : "light";

Object.assign(window, {
  consumerThemeProof: {
    narrowLightCanvas: themeTokens.colors.web.light["bg.canvas"],
    narrowDarkCanvas: themeTokens.colors.web.dark["bg.canvas"],
    wideLightCanvas: themeTokens.wide.light["bg.canvas"],
    wideDarkCanvas: themeTokens.wide.dark["bg.canvas"],
    narrowLightPrimary: themeTokens.colors.web.light.primary,
    narrowDarkPrimary: themeTokens.colors.web.dark.primary,
    wideLightPrimary: themeTokens.wide.light.primary,
    wideDarkPrimary: themeTokens.wide.dark.primary,
    narrowLightProductFill: themeTokens.colors.web.light.productFill,
    narrowDarkProductFill: themeTokens.colors.web.dark.productFill,
    wideLightProductFill: themeTokens.wide.light.productFill,
    wideDarkProductFill: themeTokens.wide.dark.productFill,
  },
});

function App() {
  const [scroll] = useState(createScrollToTopController);
  const [value, setValue] = useState("");
  const [accent, setAccent] = useState<string | undefined>(params.get("accent") ?? "copper");
  const palette = matchMedia(`(min-width: ${themeTokens.breakpoints.sm}px)`).matches
    ? themeTokens.wide[theme]
    : themeTokens.colors.web[theme];
  return (
    <UiProvider classes={themeTokens.classes}>
      <ThemeSync accent={accent} textSize="default" theme={theme} tokens={themeTokens} />
      <View className="gap-4 p-6">
        <ScrollRegistrationContext value={scroll.register}>
          <ScrollDefaultsContext value={{ contentPaddingTop: 0 }}>
            <ScrollInset bottom={36}>
              <GestureBoundary>
                <Button label="Vite consumer button" variant="secondary" testID="consumer-button" />
              </GestureBoundary>
            </ScrollInset>
          </ScrollDefaultsContext>
        </ScrollRegistrationContext>
        <TextField
          value={value}
          onChangeText={setValue}
          label="Consumer field"
          testID="consumer-field"
        />
        <Button
          label="Clear consumer accent"
          variant="secondary"
          onPress={() => setAccent(undefined)}
          testID="consumer-clear-accent"
        />
        <output data-testid="js-accent">
          {resolveAccent(themeTokens.accents, accent, theme, palette["accent.solid"])}
        </output>
        <View className="bg-accent h-2 w-2" testID="consumer-accent-probe" />
        <View
          className="min-h-control-md px-control-md flex-row gap-3"
          testID="consumer-control-probe"
        >
          <Text className="text-body" testID="consumer-body-probe">
            Body probe
          </Text>
          <Text className="text-reading" testID="consumer-reading-probe">
            Reading probe
          </Text>
          <Text className="text-label-sm" testID="consumer-label-sm-probe">
            Compact label probe
          </Text>
          <Text className="text-code font-mono" testID="consumer-code-probe">
            Code probe
          </Text>
        </View>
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
