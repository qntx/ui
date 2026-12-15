// Inert react-native-screens/experimental stub for jest: the real module ships untranspiled
// sources that jest's transformIgnorePatterns do not cover, and the codegen'd marker view is
// unavailable in the JS test host anyway.
import { createElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { View } from "react-native";
import type { ViewProps } from "react-native";

export function ScrollViewMarker(props: ViewProps & { children?: ReactNode }): ReactElement {
  return createElement(View, props);
}
