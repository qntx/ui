import type { ReactNode, Ref } from "react";

import type { GestureResponderEvent, ViewInstance } from "../host.types";
import type { MenuRect } from "./menu-placement";

/** How the target answers a press (design-system 动效 › 按压). */
export type PressFeedback =
  /**
   * Independent control (button, icon button, chip, pill, avatar, key): the whole container scales
   * to `motion.press.scale.control`.
   */
  | "control"
  /**
   * Full-width row (list, menu, settings, drawer, search result): the `pressed` colour fades in
   * under the content; no scale.
   */
  | "row"
  /**
   * A target inside a PressableSurface (media in a note card): feeds the surface's press instead of
   * its own.
   */
  | "surface"
  /**
   * No feedback of its own: backdrops/scrims that dismiss, full-bleed viewer taps, hit areas
   * wrapping something that already gives feedback, native glass controls whose system glass
   * answers the press.
   */
  | "none";

export type PressableRole =
  | "button"
  | "tab"
  | "menuitem"
  | "menuitemradio"
  | "checkbox"
  | "switch"
  | "radio"
  | "link";

export type PressableHitSlop =
  | number
  | {
      top?: number | undefined;
      bottom?: number | undefined;
      left?: number | undefined;
      right?: number | undefined;
    };

export type PressableProps = {
  children?: ReactNode;
  className?: string | undefined;
  /** The host node — native only, e.g. for `sendAccessibilityEvent`. */
  ref?: Ref<ViewInstance> | undefined;
  onPress?: (() => void) | undefined;
  /**
   * The press point in window coordinates — popovers anchor to it without measuring the host. On
   * web, `bounds` additionally carries the button's frame so popups can anchor to it.
   */
  onLongPress?:
    | ((point: { x: number; y: number; bounds?: MenuRect | undefined }) => void)
    | undefined;
  disabled?: boolean | undefined;
  /** How the target answers a press (design-system 动效 › 按压). */
  feedback: PressFeedback;
  onPressIn?: ((event: GestureResponderEvent) => void) | undefined;
  onPressOut?: ((event: GestureResponderEvent) => void) | undefined;
  role?: PressableRole | undefined;
  selected?: boolean | undefined;
  checked?: boolean | undefined;
  /** Marks a control that expands a popup (menu, disclosure) with its open state. */
  expanded?: boolean | undefined;
  accessible?: boolean | undefined;
  accessibilityLabel?: string | undefined;
  /** Supplementary description for assistive tech — RN `accessibilityHint`, web `aria-description`. */
  accessibilityHint?: string | undefined;
  /**
   * Reports `disabled` to assistive tech while staying pressable — for blocked-but-explainable
   * controls whose press shows the reason. Web: `aria-disabled`; native:
   * `accessibilityState.disabled`.
   */
  accessibilityDisabled?: boolean | undefined;
  /**
   * Native custom accessibility actions (VoiceOver/TalkBack "actions" rotor) — each name reports
   * back through `onAccessibilityAction`. Web has no equivalent; offer the same affordance with
   * `onLongPress` (context menu) plus a focusable popup.
   */
  accessibilityActions?: ReadonlyArray<{ name: string; label: string }> | undefined;
  onAccessibilityAction?: ((name: string) => void) | undefined;
  testID?: string | undefined;
  hitSlop?: PressableHitSlop | undefined;
};
