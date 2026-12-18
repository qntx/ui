import type { ReactElement } from "react";
import { useState, useSyncExternalStore } from "react";
import { View as RNView } from "react-native";
import Animated, { FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";

import { useCn } from "../provider/ui-hooks";
import { Pressable } from "./pressable";
import { Text } from "./text";
import { getToasts, subscribeToasts, toast } from "./toast";
import type { ToastHostProps } from "./toast-host.types";
import type { ToastEntry } from "./toast.types";

const UniAnimatedView = withUniwind(Animated.View);
const UniView = withUniwind(RNView);

function ToastRow({ entry }: { entry: ToastEntry }): ReactElement {
  const cn = useCn();
  // Single-line toasts are pills; multi-line toasts keep a modest corner.
  const [multiLine, setMultiLine] = useState(false);
  return (
    <UniAnimatedView
      entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(200).reduceMotion(ReduceMotion.System)}
      className={cn(
        "flex-row items-center p-3",
        multiLine ? "rounded-xl" : "rounded-full",
        entry.tone === "danger" ? "bg-danger-fill" : "bg-toast",
      )}
    >
      <Text
        testID="toast"
        className={entry.tone === "danger" ? "text-on-danger text-body" : "text-on-toast text-body"}
        onTextLayout={(event) => {
          setMultiLine(event.nativeEvent.lines.length > 1);
        }}
      >
        {entry.message}
      </Text>
      {entry.action === undefined ? undefined : (
        <Pressable
          feedback="control"
          className="ms-3"
          accessibilityLabel={entry.action.label}
          onPress={() => {
            entry.action?.onPress();
            toast.dismiss(entry.id);
          }}
        >
          <Text
            className={
              entry.tone === "danger"
                ? "text-on-danger text-body font-bold"
                : "text-on-toast text-body font-bold"
            }
          >
            {entry.action.label}
          </Text>
        </Pressable>
      )}
    </UniAnimatedView>
  );
}

export function ToastHost({ bottomOffset = 0 }: ToastHostProps): ReactElement {
  const insets = useSafeAreaInsets();
  const entries = useSyncExternalStore(subscribeToasts, getToasts);
  return (
    <UniView
      className="absolute inset-x-0 items-center gap-2 px-4"
      style={{ bottom: insets.bottom + 16 + bottomOffset }}
      pointerEvents="box-none"
      testID="toast-host"
    >
      {entries.map((entry) => (
        <ToastRow key={entry.id} entry={entry} />
      ))}
    </UniView>
  );
}
