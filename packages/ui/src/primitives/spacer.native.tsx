import type { ReactElement } from "react";
import { View } from "react-native";

import type { SpacerProps } from "./spacer.types";

/** A fixed-height spacer — list footers that must reach a runtime-measured size. */
export function Spacer({ height, testID }: SpacerProps): ReactElement {
  return <View style={{ height }} testID={testID} />;
}
