import type { ReactNode, Ref } from "react";

export type LayoutEvent = {
  nativeEvent: {
    layout: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
  };
};

export type ViewProps = {
  children?: ReactNode;
  className?: string | undefined;
  role?: string | undefined;
  testID?: string | undefined;
  accessibilityLabel?: string | undefined;
  accessibilityValue?:
    | {
        min?: number | undefined;
        max?: number | undefined;
        now?: number | undefined;
        text?: string | undefined;
      }
    | undefined;
  /** The view's layout, with `x`/`y` relative to its parent view (the React Native contract). */
  onLayout?: ((event: LayoutEvent) => void) | undefined;
  /**
   * Hit-test reachability: `none`/`box-none` keep this view transparent to touches; `box-none` lets
   * children opt back in, which a web `pointer-events: none` ancestor requires anyway, so
   * interactive descendants carry `auto`. Native forwards the prop; web maps `none`/`box-none` to
   * `pointer-events: none` and `auto` to `pointer-events: auto`.
   */
  pointerEvents?: "auto" | "none" | "box-none" | undefined;
  /** Native only: pins the host view so Fabric never flattens it away; ignored on web. */
  collapsable?: boolean | undefined;
  /** Web only: forwards to the host element for DOM listeners and measurements; native ignores it. */
  ref?: Ref<HTMLElement> | undefined;
} & Partial<Record<`aria-${string}`, string | number | boolean>>;
