import { use, useEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { I18nManager, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useViewport } from "../hooks/use-viewport";
import { TAB_SWITCH } from "./tab-motion";
import { TabPageContext } from "./tab-page";
import type { TabPagerProps } from "./tab-pager.types";

/** A page on the track and its slot: its offset along the track, in screen widths. */
type Page<K extends string> = { key: K; slot: number };

const noop = (): void => undefined;
const noScroller = (): (() => void) => noop;

/** Pages not on the track rest this many screen widths away, clear of any slide. */
const PARKED_SLOT_DISTANCE = 4;

/**
 * Tab content that slides like a pager. The selected page's list carries the header block, so the
 * page scrolls natively from any point — header included. Selecting another tab places its page one
 * screen width beside the current one and slides the track over. Slots accumulate instead of
 * resetting at the landing, so the track never needs a React commit and a UI-thread write to agree
 * on one frame.
 *
 * A visited page stays mounted, parked off the track, so returning to it shows its feed at once —
 * and, already laid out, it can be scrolled to the replaced page's offset before it slides in: the
 * header block then sits exactly where it was. A page seen for the first time still opens at that
 * offset through `initialScrollOffset`.
 *
 * A scroll view clips its content, so a page's own header copy would slide away with it. While the
 * track moves, a pager-level copy of the header — kept mounted and following the owner's scroll
 * offset at rest — takes over on screen; each swap is one commit between copies that are already
 * laid out, so nothing flashes.
 */
export function TabPager<K extends string>({
  value,
  slots,
  syncOffset,
  header,
  renderPage,
  testID,
}: TabPagerProps<K>): ReactElement {
  const { width } = useViewport();
  const reducedMotion = useReducedMotion();
  const [pages, setPages] = useState<ReadonlyArray<Page<K>>>([{ key: value, slot: 0 }]);
  // Every page visited so far, in mount order; a page sharing the selection's slot is replaced.
  const [mounted, setMounted] = useState<ReadonlyArray<K>>([value]);
  const scrollers = useRef(new Map<K, (offsetY: number) => void>());
  // The pages that were already mounted before the current switch.
  const mountedBefore = useRef(new Set<K>([value]));
  const position = useSharedValue(0);
  // The slot the track rests on. Track and pages translate relative to it, and the landing moves
  // it in the same UI frame as the slide's last step, so at rest every transform is identity — a
  // page left offset by two cancelling transforms drops out of Android's accessibility tree.
  const base = useSharedValue(0);
  const ownerOffset = useRef(0);
  const ownerY = useSharedValue(0);

  // A new selection lands from the newest page: a slide still running completes on the spot.
  const newest = pages.at(-1) ?? { key: value, slot: 0 };
  if (newest.key !== value) {
    const direction = Math.sign(slots[value] - slots[newest.key]) * (I18nManager.isRTL ? -1 : 1);
    // Tabs sharing a slot (a dropdown tab's choices), and every switch under reduced motion, swap
    // in place: the incoming page waits hidden in the same slot for one frame.
    setPages([newest, { key: value, slot: newest.slot + (reducedMotion ? 0 : direction) }]);
    if (!mounted.includes(value)) {
      setMounted([...mounted, value]);
    }
  }
  const sliding = pages.length > 1;
  const inPlace = sliding && pages[0]?.slot === pages[1]?.slot;

  useEffect(() => {
    const [from, to] = pages;
    if (from === undefined) {
      return undefined;
    }
    position.set(from.slot);
    base.set(from.slot);
    if (to === undefined) {
      return undefined;
    }
    // A page parked from an earlier visit is laid out: put its header block where the leaving
    // page's sits before it slides in. A page mounting now opens there by itself.
    if (to.key !== from.key && mountedBefore.current.has(to.key)) {
      scrollers.current.get(to.key)?.(Math.min(ownerOffset.current, syncOffset));
    }
    mountedBefore.current = new Set(mounted);
    const land = (key: K): void => {
      setPages((current) => (current[1]?.key === key ? [current[1]] : current));
    };
    if (to.slot === from.slot) {
      // In place: swap once native has applied the scroll above, so the page never shows a frame
      // at its old offset.
      const frame = requestAnimationFrame(() => {
        land(to.key);
      });
      return () => {
        cancelAnimationFrame(frame);
      };
    }
    position.set(
      withTiming(to.slot, TAB_SWITCH, (finished) => {
        if (finished === true) {
          base.set(to.slot);
          scheduleOnRN(land, to.key);
        }
      }),
    );
    return undefined;
  }, [pages, position, base, syncOffset, mounted]);

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (base.get() - position.get()) * width }],
  }));
  const overlayStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -ownerY.get() }],
  }));
  const inheritOffset = (): number => Math.min(ownerOffset.current, syncOffset);
  const reportOwnerOffset = (offsetY: number): void => {
    ownerOffset.current = offsetY;
    ownerY.set(offsetY);
  };

  return (
    <View style={styles.pager} testID={testID}>
      <Animated.View style={[StyleSheet.absoluteFill, trackStyle]}>
        {mounted.map((key) => {
          const index = pages.findIndex((page) => page.key === key);
          const onTrack = index !== -1;
          const slot = pages[index]?.slot ?? newest.slot + PARKED_SLOT_DISTANCE;
          return (
            <PageFrame
              key={key}
              slot={slot}
              base={base}
              width={width}
              parked={!onTrack || (inPlace && index === 1)}
            >
              <TabPageContext
                value={{
                  owner: index === 0,
                  header,
                  headerShown: index === 0 && !sliding,
                  inheritOffset,
                  onScrollOffset: index === 0 ? reportOwnerOffset : noop,
                  registerScroller: (scroll) => {
                    scrollers.current.set(key, scroll);
                    return () => {
                      if (scrollers.current.get(key) === scroll) {
                        scrollers.current.delete(key);
                      }
                    };
                  },
                }}
              >
                {renderPage(key)}
              </TabPageContext>
            </PageFrame>
          );
        })}
      </Animated.View>
      <Animated.View
        style={[styles.overlay, overlayStyle, sliding ? undefined : styles.hidden]}
        pointerEvents={sliding ? "box-none" : "none"}
        accessibilityElementsHidden={!sliding}
        importantForAccessibility={sliding ? "auto" : "no-hide-descendants"}
        testID={testID === undefined ? undefined : `${testID}-header`}
      >
        <TabPageContext
          value={{
            owner: false,
            header,
            headerShown: sliding,
            inheritOffset,
            onScrollOffset: noop,
            registerScroller: noScroller,
          }}
        >
          {header}
        </TabPageContext>
      </Animated.View>
    </View>
  );
}

/**
 * One page on the track, one screen width per slot away from the slot the track rests on. A parked
 * page — off the track, or waiting to swap in place — stays mounted but unseen, untouchable and
 * hidden from accessibility.
 */
function PageFrame({
  slot,
  base,
  width,
  parked,
  children,
}: {
  slot: number;
  base: SharedValue<number>;
  width: number;
  parked: boolean;
  children: ReactNode;
}): ReactElement {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (slot - base.get()) * width }],
  }));
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { width }, style, parked ? styles.hidden : undefined]}
      pointerEvents={parked ? "none" : "auto"}
      accessibilityElementsHidden={parked}
      importantForAccessibility={parked ? "no-hide-descendants" : "auto"}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Where a page lists the pager's header block above its rows. Only the owner's copy shows, and only
 * at rest: mid-slide the pager's own copy stands in, and a hidden copy keeps its layout but is
 * neither touchable nor read aloud.
 */
export function TabPagerHeader(): ReactElement {
  const { header, headerShown } = use(TabPageContext);
  return (
    <View
      style={headerShown ? undefined : styles.hidden}
      pointerEvents={headerShown ? "auto" : "none"}
      accessibilityElementsHidden={!headerShown}
      importantForAccessibility={headerShown ? "auto" : "no-hide-descendants"}
    >
      {header}
    </View>
  );
}

const styles = StyleSheet.create({
  pager: { flex: 1, overflow: "hidden" },
  overlay: { position: "absolute", top: 0, left: 0, right: 0 },
  hidden: { opacity: 0 },
});
