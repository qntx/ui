import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";

import {
  Button,
  createScrollToTopController,
  GestureBoundary,
  HoverCard,
  ScrollDefaultsContext,
  ScrollInset,
  ScrollRegistrationContext,
  ScrollView,
  Pressable,
  Text,
  TextField,
  ThemeSync,
  UiProvider,
  View,
} from "@qntx/ui";
import type { UiStrings } from "@qntx/ui";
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

// Check actual flex layout with the packed .mv rules before rendering the fixture screen.
function verifyScroll(root: Root) {
  const owner = createScrollToTopController();
  const render = (bottom: number, bounded: boolean, shrink: boolean) => {
    flushSync(() => {
      root.render(
        <ScrollRegistrationContext value={owner.register}>
          <ScrollDefaultsContext value={{ contentPaddingTop: 123 }}>
            <ScrollInset bottom={bottom}>
              <GestureBoundary>
                <ScrollView
                  testID="viewport"
                  className={bounded ? "h-[400px] overflow-y-auto" : "overflow-x-hidden"}
                  contentClassName="pb-[4px]"
                >
                  {Array.from({ length: bounded ? 30 : 50 }, (_, i) => (
                    <div
                      key={i}
                      className="mv"
                      style={{ height: 40, flexShrink: shrink ? 1 : 0 }}
                    />
                  ))}
                </ScrollView>
              </GestureBoundary>
            </ScrollInset>
          </ScrollDefaultsContext>
          <div style={{ height: "100vh" }} />
        </ScrollRegistrationContext>,
      );
    });
    const host = document.querySelector<HTMLElement>('[data-testid="viewport"]');
    if (!host) throw new Error("Missing packed scroll viewport");
    return host;
  };
  render(0, false, false);
  const jump = (y: number) => {
    window.scrollTo(0, y);
    if (window.scrollY !== y) throw new Error("Document did not scroll");
    owner.scrollToTop();
    return window.scrollY;
  };
  if (jump(500) !== 0) throw new Error("Missed document scroll");
  const host = render(0, true, false);
  host.scrollTop = 500;
  for (const shrink of [false, true]) {
    const heights = [0, 36, 0].map((bottom) => {
      const current = render(bottom, true, shrink);
      if (current !== host || current.scrollTop !== 500) throw new Error("Lost scroll anchor");
      return current.scrollHeight;
    });
    if (heights.join() !== "1204,1240,1204") throw new Error(`Scroll extents: ${heights}`);
  }
  if (jump(300) !== 300 || host.scrollTop !== 0) throw new Error("Missed bounded viewport");
  window.scrollTo(0, 0);

  for (const labels of ["ABC", "A", "AB", "ABCD"]) {
    flushSync(() => {
      root.render(
        <ScrollInset bottom={36}>
          <ScrollView
            horizontal
            testID="strip"
            className="w-[200px]"
            contentClassName="*:w-[100px] *:shrink-0"
          >
            {Array.from(labels, (label) => (
              <button key={label} type="button">
                {label}
              </button>
            ))}
          </ScrollView>
        </ScrollInset>,
      );
    });
    const strip = document.querySelector<HTMLElement>('[data-testid="strip"]');
    if (!strip) throw new Error("Missing horizontal viewport");
    const widths = Array.from(strip.querySelectorAll("button"), (button) => button.offsetWidth);
    if (widths.length !== labels.length || widths.some((width) => width !== 100)) {
      throw new Error(`Horizontal widths: ${widths}; scroll width: ${strip.scrollWidth}`);
    }
    if (strip.clientWidth !== 200 || strip.scrollWidth !== Math.max(200, labels.length * 100)) {
      throw new Error(
        `Horizontal viewport: ${strip.clientWidth}; scroll width: ${strip.scrollWidth}`,
      );
    }
  }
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

function App() {
  const [value, setValue] = useState("");
  const [accent, setAccent] = useState<string | undefined>(params.get("accent") ?? "copper");
  const palette = matchMedia(`(min-width: ${themeTokens.breakpoints.sm}px)`).matches
    ? themeTokens.wide[theme]
    : themeTokens.colors.web[theme];
  return (
    <UiProvider classes={themeTokens.classes} strings={CONSUMER_STRINGS}>
      <ThemeSync accent={accent} textSize="default" theme={theme} tokens={themeTokens} />
      <View className="gap-4 p-6">
        <Button label="Vite consumer button" variant="secondary" testID="consumer-button" />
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
        <View className="bg-accent-solid h-2 w-2" testID="consumer-accent-solid-probe" />
        <Text className="text-accent" testID="consumer-accent-fg-probe">
          Accent fg probe
        </Text>
        <Text className="text-accent-contrast" testID="consumer-accent-contrast-probe">
          Accent contrast probe
        </Text>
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
const app = createRoot(root);
verifyScroll(app);
app.render(<App />);
