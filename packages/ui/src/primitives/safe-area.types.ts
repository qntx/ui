import type { ReactNode } from "react";

export type SafeAreaEdge = "top" | "right" | "bottom" | "left";

export type SafeAreaProps = {
  children?: ReactNode;
  edges?: ReadonlyArray<SafeAreaEdge> | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};
