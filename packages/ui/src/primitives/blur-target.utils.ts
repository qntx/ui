import type { BlurViewProps } from "expo-blur";

import type { BlurTargetRef } from "./blur-target.types";

type BlurViewTarget = NonNullable<BlurViewProps["blurTarget"]>;

/** Narrows the opaque shared target ref at the expo-blur boundary. */
export function asBlurViewTarget(target: BlurTargetRef): BlurViewTarget {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- native providers always create the ref for a host view
  return target as BlurViewTarget;
}
