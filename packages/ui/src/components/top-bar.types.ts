import type { ReactNode } from "react";
import type { SharedValue } from "react-native-reanimated";

import type { ListScrollEndDragEvent } from "../primitives/list.types";

/** The scroll contract a screen's main vertical list receives from `TopBarScreen`. */
export type TopBarList = {
  readonly scrollOffset: SharedValue<number>;
  /** How far the bar has slid out — lets overlay pills ride the collapsing chrome. */
  readonly hidden: SharedValue<number>;
  readonly contentPaddingTop: number;
  readonly progressViewOffset: number;
  readonly onScrollBeginDrag: () => void;
  readonly onMomentumScrollBegin: () => void;
  readonly onScrollEndDrag: (event: ListScrollEndDragEvent) => void;
  readonly onMomentumScrollEnd: () => void;
};

export type TopBarScreenProps = {
  /** Content in the row's leading slot. `onBack` contributes the standard back button. */
  readonly leading?: ReactNode;
  /** A string renders with the standard centered heading recipe; a node renders as-is. */
  readonly title?: ReactNode;
  readonly subtitle?: ReactNode | undefined;
  readonly trailing?: ReactNode;
  /** A second, measured row inside the bar material — tabs, chips or a pinned section header. */
  readonly accessory?: ReactNode;
  /** Renders the standard mirrored-in-RTL back button when provided. */
  readonly onBack?: (() => void) | undefined;
  /** Enables the home-style hide-on-scroll collapse. */
  readonly collapse?: boolean | undefined;
  readonly testID?: string | undefined;
  /**
   * Overrides the material driver for lists whose offset is not the amount of content under the bar
   * — the inverted conversation list passes its clamped distance-to-top value.
   */
  readonly underBar?: SharedValue<number> | undefined;
  /**
   * Uses the owner's UI-thread scroll offset instead of the bar's own value — article and
   * conversation and profile chrome already own their list offset.
   */
  readonly scrollOffset?: SharedValue<number> | undefined;
  /**
   * Multiplies material opacity for floating cover chrome, where the article or profile bar appears
   * only after the cover scrolls under it.
   */
  readonly materialVisibility?: SharedValue<number> | undefined;
  /**
   * Floating screen chrome outside the blur snapshot but under the bar — the article action pill
   * uses it so the pill is not blurred into itself.
   */
  readonly overlay?: ReactNode;
  readonly children: ReactNode;
};
