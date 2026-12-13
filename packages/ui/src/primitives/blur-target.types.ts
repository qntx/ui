import type { ReactNode } from "react";

import type { HostRef } from "../host.types";

export type BlurTargetProviderProps = {
  children: ReactNode;
};

export type BlurTargetProps = {
  className?: string | undefined;
  children: ReactNode;
};

export type ScreenBlurTargetProps = {
  className?: string | undefined;
  children: ReactNode;
};

/** Ref object whose current value is the sampled native target view. */
export type BlurTargetRef = HostRef;
