import type { ReactElement } from "react";

import type { StickyProps } from "./sticky.types";
import { View } from "./view";

// Native screens pin their headers by layout (the header sits outside the scrollable), so
// this is a plain container; the web fork provides position: sticky.
export function Sticky({ children, className, testID }: StickyProps): ReactElement {
  return (
    <View className={className} testID={testID}>
      {children}
    </View>
  );
}
