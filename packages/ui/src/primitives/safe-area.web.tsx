import type { ReactElement } from "react";

import type { SafeAreaProps } from "./safe-area.types";
import { View } from "./view";

export function SafeArea({ children, className, testID }: SafeAreaProps): ReactElement {
  return (
    <View className={className} testID={testID}>
      {children}
    </View>
  );
}
