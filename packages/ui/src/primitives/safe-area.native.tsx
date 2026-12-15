import type { ReactElement } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";

import type { SafeAreaProps } from "./safe-area.types";

const UniSafeAreaView = withUniwind(SafeAreaView);

export function SafeArea({ children, edges, className = "", testID }: SafeAreaProps): ReactElement {
  return (
    <UniSafeAreaView
      className={className}
      {...(edges === undefined ? {} : { edges })}
      testID={testID}
    >
      {children}
    </UniSafeAreaView>
  );
}
