// Jest stub for @react-native-masked-view/masked-view: renders the unmasked children so the
// progressive backdrop's content stays assertable.
import type { ReactElement } from "react";
import { View } from "react-native";

export default function MaskedView(props: Record<string, unknown>): ReactElement {
  return <View testID="masked-view" {...props} />;
}
