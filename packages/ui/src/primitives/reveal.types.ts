import type { ReactNode } from "react";

export type RevealProps = {
  /** Mounts the children and animates them in; turning it false animates them out, then unmounts. */
  shown: boolean;
  /**
   * Points travelled in from below (0 = fade only); the exit sinks by the same distance. On web a
   * travelling block takes no input — pointer, focus or assistive tech — until its entrance lands
   * (and none while it leaves), because a press started on a moving target loses its click; presses
   * that do land on it are swallowed, never passed to what lies beneath. Native presses survive the
   * motion, so native is unchanged.
   */
  rise?: number | undefined;
  /** Settle the travel on a spring (`card` overshoots slightly, `accordion` does not). */
  spring?: "card" | "accordion" | undefined;
  /** Stagger before the entrance, in ms. */
  delay?: number | undefined;
  /** The fade-in's duration in ms; defaults to the standard entrance. */
  duration?: number | undefined;
  /** Fade while travelling (default); `false` keeps the block opaque so it slides in and out. */
  fade?: boolean | undefined;
  className?: string | undefined;
  children: ReactNode;
  testID?: string | undefined;
};
