import type { ReactNode } from "react";

export type SlotMeasure = (width: number) => void;

export type SideSlotProps = {
  readonly end?: boolean | undefined;
  readonly width: number;
  readonly onMeasure: SlotMeasure;
  readonly children: ReactNode;
};
