import type { BlurViewProps } from "expo-blur";
import type { ReactNode } from "react";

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

/** The ref expo-blur's `blurTarget` prop expects — `current` holds the target view node. */
export type BlurTargetRef = NonNullable<BlurViewProps["blurTarget"]>;
