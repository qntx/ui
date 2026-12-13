import type { ReactNode } from "react";

export type EntranceProps = {
  children: ReactNode;
  /** Stagger before this block starts, in ms. */
  delay?: number | undefined;
  /** Points travelled in from below; defaults to the standard entrance rise. */
  rise?: number | undefined;
  className?: string | undefined;
};
