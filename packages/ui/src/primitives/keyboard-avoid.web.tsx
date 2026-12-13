import type { ReactElement } from "react";

import type { KeyboardAvoidProps } from "./keyboard-avoid.types";
import { View } from "./view";

export function KeyboardAvoid({ children, className, testID }: KeyboardAvoidProps): ReactElement {
  return (
    <View className={className} testID={testID}>
      {children}
    </View>
  );
}
