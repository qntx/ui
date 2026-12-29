import { LegendList, useViewability } from "@legendapp/list/react";
import type { LegendListRef, LegendListState } from "@legendapp/list/react";
import {
  use,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ReactElement, ReactNode } from "react";

import { ItemVisibilityContext } from "../media/item-visibility";
import type { ItemVisibility } from "../media/item-visibility";
import { GrowInPlaceContext, useGrowInPlaceHold } from "../scroll/grow-in-place";
import { ScrollInsetContext, useRegisterScrollToTop } from "../scroll/scroll-context";
import { ScrollReset } from "../scroll/scroll-reset";
import { pickAnchor } from "./list-anchor";
import type { AnchorRow } from "./list-anchor";
import type { ListAnchor, ListProps, ListRenderItemInfo } from "./list.types";

// Pairs with `useViewability` inside `VisibilityItem`; the callback key is derived from this id —
// the same 50% threshold configuration the native list uses.
const VIEWABILITY_CONFIG_ID = "item-visibility";

function VisibilityItem<ItemT>({
  info,
  renderItem,
}: {
  info: ListRenderItemInfo<ItemT>;
  renderItem: (info: ListRenderItemInfo<ItemT>) => ReactNode;
}): ReactElement {
  const [visibility, setVisibility] = useState<ItemVisibility>({
    index: info.index,
    visible: false,
  });
  useViewability<ItemT>((token) => {
    setVisibility((previous) =>
      previous.visible === token.isViewable && previous.index === token.index
        ? previous
        : { index: token.index, visible: token.isViewable },
    );
  }, VIEWABILITY_CONFIG_ID);
  return <ItemVisibilityContext value={visibility}>{renderItem(info)}</ItemVisibilityContext>;
}

export function List<ItemT>({
  ref: handleRef,
  onViewableIndices,
  data,
  renderItem,
  extraData,
  keyExtractor,
  getItemType,
  estimatedItemSize,
  scrollAnchor,
  onEndReached,
  onScrollOffset,
  onStartReached,
  maintainVisibleContentPosition,
  initialScrollIndex,
  stickToEnd,
  alignItemsAtEnd,
  ListHeaderComponent,
  ListEmptyComponent,
  ListFooterComponent,
  contentPaddingBottom,
  windowScroll,
  className,
}: ListProps<ItemT>): ReactElement {
  const ref = useRef<LegendListRef>(null);
  const hold = useGrowInPlaceHold();
  const converge = useRef<{ cancel: () => void } | undefined>(undefined);
  // The row pinned at its captured viewport offset until the reader takes over the scroll
  // position. `anchor` stays undefined while nothing is capturable yet (an empty feed mounts no
  // rows); `pinDone` ends the pin permanently for this mount.
  const anchorRef = useRef<ListAnchor | undefined>(undefined);
  const anchorLanded = useRef(false);
  const pinDone = useRef(false);
  // The window offset the pin currently owns. Scroll events landing anywhere else once the
  // restore has landed mean an outside writer took over — release the pin to them.
  const pinTargetY = useRef<number | undefined>(undefined);
  // A corrective scroll the pin issued has not reported back yet — while it's in flight the
  // window sits between the old and new owned offsets, which is not a takeover.
  const pinInFlight = useRef(false);
  // A window position away from the offset the pin owns — with no corrective scroll of ours in
  // flight — is an outside writer (scrollIntoView, a test's scrollTo, another component's
  // scrollTo). Checking here as well as in the scroll listener keeps the release exact even when
  // the browser coalesces the events. While a corrective scroll is in flight the window sits
  // between the old and new owned offsets, which is not a takeover.
  const scrollTakenOver = (): boolean => {
    const target = pinTargetY.current;
    if (target === undefined) {
      return false;
    }
    if (Math.abs(globalThis.scrollY - target) <= 32) {
      pinInFlight.current = false;
      return false;
    }
    return !pinInFlight.current;
  };
  // The ref's getState returns the loosely typed state; the exported LegendListState types
  // elementAtIndex as the rendered HTMLElement.
  const getState = (): LegendListState | undefined => ref.current?.getState();

  // Row positions are estimates until every row ahead of the target has measured, so a single
  // scrollToIndex can land short on web — issue #219 upstream. Re-issue on each frame until the
  // row sits at the requested offset; a fresh call or a user scroll gesture cancels the retry
  // loop. `pointerdown` covers scrollbar drags, which fire neither wheel nor touchmove.
  const scrollToIndexAligned = (
    index: number,
    viewPosition: number,
    viewOffset: number,
    animated: boolean,
  ): void => {
    const targetOffset = (): number => {
      const state = getState();
      if (state === undefined) {
        return Number.NaN;
      }
      return (
        state.positionAtIndex(index) -
        viewOffset -
        viewPosition * (state.scrollLength - state.sizeAtIndex(index))
      );
    };
    const aligned = (): boolean => {
      const state = getState();
      if (state === undefined) {
        return false;
      }
      // With window scroll, `state.scroll` is the position the scroller was asked to reach —
      // while the document is still growing to fit the target the window clamps the scroll, so
      // the state reports the requested offset although the row never moved. The rendered row's
      // real geometry is the only truth there: aligned means the row sits at the requested
      // offset inside the viewport.
      if (windowScroll === true) {
        const element = state.elementAtIndex(index);
        if (element === null || element === undefined) {
          return false;
        }
        const rect = element.getBoundingClientRect();
        return (
          Math.abs(rect.top - viewOffset - viewPosition * (globalThis.innerHeight - rect.height)) <=
          1.5
        );
      }
      const target = targetOffset();
      return Number.isFinite(target) && Math.abs(state.scroll - target) <= 1.5;
    };
    const issue = (): void => {
      if (windowScroll === true) {
        const element = getState()?.elementAtIndex(index);
        if (element !== null && element !== undefined) {
          // LegendList's positions go stale when rows mount above the list (the new-posts row
          // pushes the container down) — re-asking it for the target re-scrolls to a frozen
          // offset forever. The rendered rect is the truth: scroll by the measured delta.
          const rect = element.getBoundingClientRect();
          const desired = viewOffset + viewPosition * (globalThis.innerHeight - rect.height);
          pinTargetY.current = globalThis.scrollY + rect.top - desired;
          pinInFlight.current = true;
          globalThis.scrollTo({
            top: pinTargetY.current,
            behavior: animated ? "smooth" : "auto",
          });
          return;
        }
      }
      void ref.current?.scrollToIndex({ index, viewPosition, viewOffset, animated });
    };
    converge.current?.cancel();
    // Don't scroll when the row already sits at the requested offset — an unconditional issue
    // fights other scroll writers (the router's scroll-to-top on the same navigation) and can
    // leave the window at a stale offset when their order races. Claim the current offset
    // immediately: a reader scroll can land before the first tick would otherwise mark the pin
    // landed, and it must release the pin, not be fought.
    if (aligned()) {
      anchorLanded.current = true;
      pinTargetY.current = globalThis.scrollY;
    } else {
      issue();
    }
    const deadline = Date.now() + 1500;
    let frame = 0;
    // Content above the row can still change height after the scroll lands — the new-posts row
    // unmounts once the restored scroll leaves the top, media finishes loading — so the row must
    // stay aligned for a few consecutive frames before the loop lets go.
    let settled = 0;
    const release = (): void => {
      cancelAnimationFrame(frame);
      globalThis.removeEventListener("wheel", release);
      globalThis.removeEventListener("touchmove", release);
      globalThis.removeEventListener("pointerdown", release);
    };
    const tick = (): void => {
      if (Date.now() > deadline) {
        release();
        return;
      }
      if (scrollTakenOver()) {
        pinDone.current = true;
        anchorRef.current = undefined;
        release();
        return;
      }
      if (aligned()) {
        anchorLanded.current = true;
        pinInFlight.current = false;
        pinTargetY.current = globalThis.scrollY;
        settled += 1;
        if (settled >= 8) {
          release();
          return;
        }
      } else {
        settled = 0;
        issue();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    converge.current = { cancel: release };
    globalThis.addEventListener("wheel", release, { passive: true });
    globalThis.addEventListener("touchmove", release, { passive: true });
    globalThis.addEventListener("pointerdown", release, { passive: true });
  };

  useImperativeHandle(handleRef, () => ({
    scrollToIndex: (index, options) => {
      // An external scroll request supersedes the anchor pin.
      pinDone.current = true;
      scrollToIndexAligned(
        index,
        options?.viewPosition ?? 0,
        options?.viewOffset ?? 0,
        options?.animated ?? false,
      );
    },
    scrollToOffset: (offset, options) => {
      converge.current?.cancel();
      pinDone.current = true;
      void ref.current?.scrollToOffset({ offset, animated: options?.animated ?? false });
    },
  }));
  useEffect(
    () => () => {
      converge.current?.cancel();
    },
    [],
  );

  // The first row whose bottom edge sits below the viewport top — the element LegendList rendered
  // for each index gives the exact DOM geometry without duplicating its coordinate math.
  const recordAnchor = useEffectEvent(() => {
    const state = getState();
    if (state === undefined || scrollAnchor === undefined || keyExtractor === undefined) {
      return;
    }
    const rows: Array<AnchorRow | undefined> = [];
    for (let index = state.startBuffered; index <= state.endBuffered; index += 1) {
      const element = state.elementAtIndex(index);
      const item = data[index];
      if (element === null || element === undefined || item === undefined) {
        rows.push(undefined);
        continue;
      }
      const rect = element.getBoundingClientRect();
      rows.push({ key: keyExtractor(item, index), top: rect.top, bottom: rect.bottom });
    }
    const anchor = pickAnchor(rows);
    if (anchor !== undefined) {
      scrollAnchor.set(anchor);
    }
  });

  // Read the store on mount, then keep the row pinned at its offset until the reader takes over
  // the scroll position. Content above the anchor can keep changing after the first alignment —
  // the new-posts row mounts, media settles — so the pin stays live: every commit re-aligns, and
  // document resizes that produce no commit do the same via the observer below. While the store
  // is still empty (the page never scrolled, so no `scrollend` ever fired) the current top row is
  // recorded instead — otherwise a row mounted above the list while the reader is away shifts
  // every row with nothing to re-align to. The seed only counts at the top: measured anywhere
  // else it would claim wherever an outside scroll already took the reader.
  // True while the pinned row sits at its stored viewport offset — mid-flight or displaced
  // geometry must never overwrite the store.
  const anchorAligned = useEffectEvent((): boolean => {
    const anchor = anchorRef.current;
    const state = getState();
    if (anchor === undefined || keyExtractor === undefined || state === undefined) {
      return false;
    }
    const index = data.findIndex((item, i) => keyExtractor(item, i) === anchor.key);
    const element = index === -1 ? undefined : state.elementAtIndex(index);
    if (element === null || element === undefined) {
      return false;
    }
    return Math.abs(element.getBoundingClientRect().top - anchor.offset) <= 1.5;
  });

  const restoreAnchor = useEffectEvent((): void => {
    const anchor = anchorRef.current;
    if (pinDone.current || anchor === undefined || keyExtractor === undefined) {
      return;
    }
    if (scrollTakenOver()) {
      pinDone.current = true;
      anchorRef.current = undefined;
      return;
    }
    const index = data.findIndex((item, i) => keyExtractor(item, i) === anchor.key);
    if (index !== -1) {
      scrollToIndexAligned(index, 0, anchor.offset, false);
    }
  });
  useLayoutEffect(() => {
    if (!pinDone.current) {
      anchorRef.current ??= scrollAnchor?.get();
      if (anchorRef.current === undefined && globalThis.scrollY <= 4) {
        recordAnchor();
        anchorRef.current = scrollAnchor?.get();
      }
      restoreAnchor();
    }
    // Keep the stored anchor fresh on every commit — the store outlives this list instance, and
    // a store that is still empty on the next mount would have to seed from geometry that rows
    // mounted above the list may already have displaced. Skip the write while the pin is
    // mid-flight: the row sits off its offset then, and recording would store the displacement.
    if (
      anchorRef.current === undefined ||
      (anchorLanded.current && !pinInFlight.current && anchorAligned())
    ) {
      recordAnchor();
    }
  });

  // The pin releases on the reader's own scroll input, or on any scroll that lands the window
  // away from the offset the pin owns — a programmatic scroll (e.g. scrollIntoView, a test's
  // scrollBy) fires no gesture event, so a scroll landing off-target is what lets it take over.
  // Rows shifting without a scroll event — the new-posts row mounting above — never trip this:
  // the window offset doesn't move with them.
  // `pointerdown` covers scrollbar drags, `keydown` keyboard scrolling.
  const releaseOnDeviation = useEffectEvent((): void => {
    const target = pinTargetY.current;
    if (pinDone.current || target === undefined) {
      return;
    }
    if (Math.abs(globalThis.scrollY - target) <= 32) {
      pinInFlight.current = false;
      return;
    }
    pinDone.current = true;
    anchorRef.current = undefined;
  });
  useEffect(() => {
    if (scrollAnchor === undefined || windowScroll !== true) {
      return undefined;
    }
    const release = (): void => {
      pinDone.current = true;
    };
    globalThis.addEventListener("scroll", releaseOnDeviation, { passive: true });
    globalThis.addEventListener("wheel", release, { passive: true });
    globalThis.addEventListener("touchmove", release, { passive: true });
    globalThis.addEventListener("pointerdown", release, { passive: true });
    globalThis.addEventListener("keydown", release);
    return () => {
      globalThis.removeEventListener("scroll", releaseOnDeviation);
      globalThis.removeEventListener("wheel", release);
      globalThis.removeEventListener("touchmove", release);
      globalThis.removeEventListener("pointerdown", release);
      globalThis.removeEventListener("keydown", release);
    };
  }, [scrollAnchor, windowScroll]);

  // Media loads and font swaps resize rows without a commit — re-check the pin on every document
  // height change so a late-arriving image above the anchor cannot leave it stranded.
  useEffect(() => {
    if (scrollAnchor === undefined || windowScroll !== true) {
      return undefined;
    }
    const observer = new ResizeObserver(() => {
      restoreAnchor();
    });
    observer.observe(document.documentElement);
    return () => {
      observer.disconnect();
    };
  }, [scrollAnchor, windowScroll]);

  // Capture the anchor as the scroll settles (`scrollend` where supported, an rAF-coalesced
  // scroll listener elsewhere) — the store outlives this list instance.
  useEffect(() => {
    if (scrollAnchor === undefined || windowScroll !== true || keyExtractor === undefined) {
      return undefined;
    }
    let frame = 0;
    const onScroll = (): void => {
      if (frame !== 0) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        recordAnchor();
      });
    };
    const onScrollEnd = (): void => {
      recordAnchor();
    };
    if ("onscrollend" in globalThis) {
      globalThis.addEventListener("scrollend", onScrollEnd);
    } else {
      globalThis.addEventListener("scroll", onScroll, { passive: true });
    }
    return () => {
      globalThis.removeEventListener("scrollend", onScrollEnd);
      globalThis.removeEventListener("scroll", onScroll);
      if (frame !== 0) {
        cancelAnimationFrame(frame);
      }
    };
  }, [scrollAnchor, windowScroll, keyExtractor]);

  const reportsOffset = onScrollOffset !== undefined;
  const onWindowScroll = useEffectEvent(() => {
    onScrollOffset?.(window.scrollY);
  });
  // With window scroll the list itself never scrolls, so the offset comes from the window.
  useEffect(() => {
    if (windowScroll !== true || !reportsOffset) {
      return undefined;
    }
    // Report the position the page actually has: a scroll restored by the browser or inherited
    // from the previous route produces no `scroll` event, so listeners would otherwise believe
    // the list is still at the top.
    onWindowScroll();
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onWindowScroll);
    };
  }, [windowScroll, reportsOffset]);
  useRegisterScrollToTop(() => {
    converge.current?.cancel();
    pinDone.current = true;
    if (windowScroll === true) {
      globalThis.scrollTo({ top: 0 });
      return;
    }
    void ref.current?.scrollToOffset({ offset: 0, animated: false });
  });
  const bottomPadding = (contentPaddingBottom ?? 0) + use(ScrollInsetContext);
  const list = (
    <LegendList
      ref={ref}
      // Chrome gives keyboard users no way to scroll a region that never takes focus; the
      // window-scrolling list has no scroll container of its own to receive it.
      {...(windowScroll === true ? {} : { tabIndex: 0 })}
      data={data}
      renderItem={(info: ListRenderItemInfo<ItemT>) => (
        <VisibilityItem info={info} renderItem={renderItem} />
      )}
      viewabilityConfig={{ id: VIEWABILITY_CONFIG_ID, itemVisiblePercentThreshold: 50 }}
      {...(onViewableIndices === undefined
        ? {}
        : {
            onViewableItemsChanged: (info: {
              viewableItems: ReadonlyArray<{ index: number | undefined }>;
            }) => {
              onViewableIndices(
                info.viewableItems
                  .flatMap((token) => (typeof token.index === "number" ? [token.index] : []))
                  .toSorted((a, b) => a - b),
              );
            },
          })}
      {...(extraData === undefined ? {} : { extraData })}
      recycleItems={false}
      {...(keyExtractor === undefined ? {} : { keyExtractor })}
      {...(getItemType === undefined ? {} : { getItemType })}
      {...(estimatedItemSize === undefined ? {} : { estimatedItemSize })}
      {...(onEndReached === undefined ? {} : { onEndReached })}
      {...(onStartReached === undefined ? {} : { onStartReached })}
      {...(onScrollOffset === undefined || windowScroll === true
        ? {}
        : {
            onScroll: (event: { nativeEvent: { contentOffset: { y: number } } }) => {
              onScrollOffset(event.nativeEvent.contentOffset.y);
            },
          })}
      {...(hold.suspended || maintainVisibleContentPosition === false
        ? { maintainVisibleContentPosition: false }
        : maintainVisibleContentPosition === true
          ? { maintainVisibleContentPosition: { data: true, size: true } }
          : {})}
      {...(initialScrollIndex === undefined ? {} : { initialScrollIndex })}
      {...(stickToEnd === true ? { initialScrollAtEnd: true, maintainScrollAtEnd: true } : {})}
      {...(alignItemsAtEnd === undefined ? {} : { alignItemsAtEnd })}
      {...(className === undefined || windowScroll === true ? {} : { style: { height: "100%" } })}
      {...(ListHeaderComponent === undefined ? {} : { ListHeaderComponent })}
      {...(ListEmptyComponent === undefined ? {} : { ListEmptyComponent })}
      {...(ListFooterComponent === undefined ? {} : { ListFooterComponent })}
      {...(bottomPadding === 0 ? {} : { contentContainerStyle: { paddingBottom: bottomPadding } })}
      {...(windowScroll === undefined ? {} : { useWindowScroll: windowScroll })}
    />
  );
  // The web LegendList takes no className; wrap the list for styling. It reports no content size
  // either, so a grow-in-place hold releases on its fallback timer.
  return (
    <ScrollReset>
      <GrowInPlaceContext value={hold.growInPlace}>
        {className === undefined ? list : <div className={className}>{list}</div>}
      </GrowInPlaceContext>
    </ScrollReset>
  );
}
