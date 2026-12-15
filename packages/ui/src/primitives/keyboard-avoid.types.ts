import type { ReactNode } from "react";

export type KeyboardAvoidProps = {
  children?: ReactNode;
  behavior?: "height" | "position" | "padding" | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};
