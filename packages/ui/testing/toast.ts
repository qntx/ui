/**
 * Testing-only access to the native toast store. A consumer's Jest teardown can enumerate the
 * entries still on screen and dismiss each through the public `toast` API, clearing their timers.
 */
export { getToasts } from "../src/primitives/toast.native";
export type { ToastEntry } from "../src/primitives/toast.types";
