import type { ReactElement } from "react";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { withUniwind } from "uniwind";

import type { KeyboardAvoidProps } from "./keyboard-avoid.types";

const UniKeyboardAvoidingView = withUniwind(KeyboardAvoidingView);

export function KeyboardAvoid({
  children,
  behavior,
  className = "",
  testID,
}: KeyboardAvoidProps): ReactElement {
  return (
    <UniKeyboardAvoidingView
      className={className}
      {...(behavior === undefined ? {} : { behavior })}
      testID={testID}
    >
      {children}
    </UniKeyboardAvoidingView>
  );
}
