import { BlurTargetView } from "expo-blur";
import { use, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { ViewInstance } from "react-native";
import { withUniwind } from "uniwind";

import { BlurTargetContext, ChromeBlurTargetContext } from "./blur-target-context";
import type {
  BlurTargetProps,
  BlurTargetProviderProps,
  BlurTargetRef,
  ScreenBlurTargetProps,
} from "./blur-target.types";
import { asBlurViewTarget } from "./blur-target.utils";
import { useScreenFocused } from "./screen-focus";

const UniBlurTargetView = withUniwind(BlurTargetView);

// The refs are plain objects — expo-blur reads `blurTarget.current` when each `BlurView` mounts,
// and the target view always mounts before the surfaces that sample it, so no re-render is needed
// to publish the node.
/** Provides the scope for one sampled region — wrap the whole screen subtree in it. */
export function BlurTargetProvider({ children }: BlurTargetProviderProps): ReactNode {
  const target = useRef<ViewInstance>(null);
  return <BlurTargetContext value={target}>{children}</BlurTargetContext>;
}

/**
 * The sampled region: content rendered inside it is what the scope's glass surfaces blur. The
 * context resets for descendants — they sit inside the sampled pixels and could only ever sample
 * their own ancestor.
 */
export function BlurTarget({ className, children }: BlurTargetProps): ReactNode {
  const target = use(BlurTargetContext);
  if (target === undefined) {
    throw new Error("BlurTarget must be used within a BlurTargetProvider");
  }
  return (
    <UniBlurTargetView
      ref={asBlurViewTarget(target)}
      {...(className === undefined ? {} : { className })}
    >
      <BlurTargetContext value={undefined}>{children}</BlurTargetContext>
    </UniBlurTargetView>
  );
}

/**
 * Mounts the sampled region the shell's floating chrome blurs — each screen wraps its content in
 * one and registers its ref into the chrome slot while it is focused, so the tab bar always samples
 * the screen on top. Stacked registration keeps the covered screen's ref underneath a pushed
 * screen's, restoring it on pop.
 */
export function ChromeBlurTargetProvider({ children }: BlurTargetProviderProps): ReactNode {
  const [target, setTarget] = useState<BlurTargetRef | undefined>(undefined);
  const stack = useRef<BlurTargetRef[]>([]);
  const register = (next: BlurTargetRef): (() => void) => {
    stack.current.push(next);
    setTarget(next);
    return () => {
      stack.current = stack.current.filter((entry) => entry !== next);
      setTarget(stack.current.at(-1));
    };
  };
  return <ChromeBlurTargetContext value={{ target, register }}>{children}</ChromeBlurTargetContext>;
}

export function ScreenBlurTarget({ className, children }: ScreenBlurTargetProps): ReactNode {
  const target = useRef<ViewInstance>(null);
  const chrome = use(ChromeBlurTargetContext);
  const focused = useScreenFocused();
  useEffect(() => {
    if (focused && target.current !== null) {
      return chrome?.register(target);
    }
    return undefined;
  }, [focused, chrome]);
  // The screen's sampled region — reset inside like `BlurTarget`, so surfaces rendered in the
  // content (or in Modals, which live in a separate window) fall back to the solid surface.
  return (
    <UniBlurTargetView
      ref={asBlurViewTarget(target)}
      {...(className === undefined ? {} : { className })}
    >
      <BlurTargetContext value={undefined}>{children}</BlurTargetContext>
    </UniBlurTargetView>
  );
}
