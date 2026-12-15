import type { ReactElement } from "react";
import { View as RNView } from "react-native";

import type { SideSlotProps } from "./top-bar-slot.types";

/** One side slot on native: a content-measuring inner row inside the shared-width outer row. */
export function SideSlot({ end, width, onMeasure, children }: SideSlotProps): ReactElement {
  return (
    <RNView
      style={{
        minWidth: width,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: end === true ? "flex-end" : "flex-start",
      }}
    >
      <RNView
        style={{
          flexShrink: 0,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: end === true ? "flex-end" : "flex-start",
          gap: 8,
        }}
        onLayout={(event) => {
          onMeasure(event.nativeEvent.layout.width);
        }}
      >
        {children}
      </RNView>
    </RNView>
  );
}
