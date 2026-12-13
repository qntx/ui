import type { TrueSheetProps } from "@lodev09/react-native-true-sheet";
import { createContext } from "react";
import type { Context } from "react";

/**
 * The handle a scrollable `Sheet` hands to TrueSheet's `scrollableRef`: a host component instance,
 * or an imperative list handle exposing `getScrollableNode`/`getNativeScrollRef` — LegendList's ref
 * qualifies through the latter. The shape is TrueSheet's own prop type minus nullability, so it can
 * never drift from the library.
 */
export type SheetScrollable = NonNullable<NonNullable<TrueSheetProps["scrollableRef"]>["current"]>;

/**
 * Inside a `scrollable` Sheet this context carries the ref the sheet forwards to the native
 * controller — a `List` publishes its own scrollable into it so the sheet, not a wrapping
 * ScrollView, owns scrolling. Undefined outside a scrollable sheet.
 */
export const SheetScrollableContext: Context<TrueSheetProps["scrollableRef"] | undefined> =
  createContext<TrueSheetProps["scrollableRef"] | undefined>(undefined);
