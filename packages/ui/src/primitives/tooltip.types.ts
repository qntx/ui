import type { ReactNode } from "react";

export type TooltipProps = {
  label: string;
  children?: ReactNode;
  /** Test id on the pop-up element itself, mirroring HoverCard. */
  testID?: string | undefined;
};
