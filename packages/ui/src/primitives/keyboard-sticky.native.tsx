import type { ReactElement } from "react";
import { View as RNView } from "react-native";
import { KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";

import type { KeyboardStickyProps } from "./keyboard-sticky.types";

const UniKeyboardStickyView = withUniwind(KeyboardStickyView);

/**
 * A view that rides on top of the software keyboard: it stays at its layout position (shifted by
 * `offset.closed`) while the keyboard is hidden and follows the keyboard frame by frame as it
 * opens, so a bottom input bar never hides behind it.
 */
export function KeyboardSticky({
  children,
  offset,
  safeAreaBottom = false,
  className = "",
  testID,
}: KeyboardStickyProps): ReactElement {
  const insets = useSafeAreaInsets();
  const merged =
    offset === undefined && !safeAreaBottom
      ? undefined
      : {
          closed: offset?.closed ?? 0,
          opened: (offset?.opened ?? 0) + (safeAreaBottom ? insets.bottom : 0),
        };
  return (
    <UniKeyboardStickyView
      className={className}
      {...(merged === undefined ? {} : { offset: merged })}
      testID={testID}
    >
      {safeAreaBottom ? (
        <RNView style={{ paddingBottom: insets.bottom }}>{children}</RNView>
      ) : (
        children
      )}
    </UniKeyboardStickyView>
  );
}
