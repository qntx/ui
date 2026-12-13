import type { NativeGesture } from "../host.types";

/** The blocker's return: a native gesture on native, `undefined` in the web stub. */
export type ShellPanBlocker = NativeGesture | undefined;
