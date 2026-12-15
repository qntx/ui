import { createContext } from "react";
import type { Context } from "react";

import type { HostRef } from "../host.types";

/**
 * The handle a scrollable `Sheet` hands to TrueSheet's `scrollableRef`: a host component instance,
 * or an imperative list handle exposing `getScrollableNode`/`getNativeScrollRef` — LegendList's ref
 * qualifies through the latter. The structural object type keeps the shared contract independent of
 * the native sheet package.
 */
// oxlint-disable-next-line typescript/no-restricted-types -- the scrollable is any native host or imperative handle
export type SheetScrollable = object;

/**
 * Inside a `scrollable` Sheet this context carries the ref the sheet forwards to the native
 * controller — a `List` publishes its own scrollable into it so the sheet, not a wrapping
 * ScrollView, owns scrolling. Undefined outside a scrollable sheet.
 */
export const SheetScrollableContext: Context<HostRef | undefined> = createContext<
  HostRef | undefined
>(undefined);
