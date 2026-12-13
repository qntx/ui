import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { SquircleViewProps } from "./squircle-view.types";
import { View } from "./view";

/**
 * Continuous-curvature surface: the `squircle` marker upgrades the caller's `rounded-*` classes to
 * the fitted superellipse where the browser supports it.
 */
export function SquircleView({ children, className, testID }: SquircleViewProps): ReactElement {
  const cn = useCn();
  return (
    <View className={cn("squircle", className)} testID={testID}>
      {children}
    </View>
  );
}
