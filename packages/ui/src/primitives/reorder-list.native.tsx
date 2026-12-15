import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactElement } from "react";
import type { ColorValue } from "react-native";
import { View as RNView } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useTokenColor } from "../hooks/token-color";
import { useReducedMotion } from "../hooks/use-reduced-motion";
import { haptics } from "../platform/haptics";
import { useUiStrings } from "../provider/ui-hooks";
import { Icon } from "./icon";
import type { ReorderListProps } from "./reorder-list.types";
import { View } from "./view";

/** How fast the displaced rows slide and the lifted row settles on release. */
const SHIFT_MS = 140;
/** Finger travel before the pan activates — short enough to feel direct, past a tap's slop. */
const ACTIVATE_Y = 6;
/** Horizontal drift past this fails the pan so the row's taps still reach it. */
const FAIL_X = 16;

/**
 * One row of {@link ReorderList}: a 44pt grip handle + the caller's content. Dragging the handle
 * lifts the row (scale + raised surface + zIndex) and tracks the finger on the UI thread; the other
 * rows shift by `rowHeight` as the lifted row's center crosses their slot. The pan activates on
 * vertical travel — RNGH then cancels the enclosing ScrollView's native gesture, so a row drag
 * never scrolls the page; horizontal intent fails the pan instead. `onMove` fires once on release
 * when the slot changed; VoiceOver/TalkBack get moveUp/moveDown accessibility actions.
 */
function ReorderRow<T>({
  item,
  index,
  count,
  items,
  rowHeight,
  keyOf,
  renderItem,
  handleLabel,
  offsets,
  dragIndex,
  rebased,
  reduced,
  raised,
  onMove,
  testID,
}: ReorderListProps<T> & {
  item: T;
  index: number;
  count: number;
  /** Per-index translateY shared value — the drag worklets write, each row's style reads. */
  offsets: SharedValue<number[]>;
  /** The dragged row's index, -1 while idle — shared so every row's worklet sees it. */
  dragIndex: SharedValue<number>;
  /** True for one frame after a re-base — the reset must land without animating the drop twice. */
  rebased: SharedValue<boolean>;
  reduced: boolean;
  /** The `bg-surface-raised` color, resolved once on the JS side for the lifted style. */
  raised: ColorValue;
}): ReactElement {
  const strings = useUiStrings();
  const lastSlot = useSharedValue(index);
  const moveRef = useRef(onMove);
  const itemsRef = useRef(items);
  useEffect(() => {
    moveRef.current = onMove;
    itemsRef.current = items;
  });
  const frameRef = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      if (frameRef.current !== undefined) {
        cancelAnimationFrame(frameRef.current);
      }
    },
    [],
  );
  const callMove = (from: number, to: number): void => {
    const beforeKeys = itemsRef.current.map(keyOf).join("\u0001");
    moveRef.current(from, to);
    if (frameRef.current !== undefined) {
      cancelAnimationFrame(frameRef.current);
    }
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = undefined;
      // A refused move leaves the parent's items untouched — snap the rows back instead of
      // leaving the drag's offsets pinned forever.
      if (itemsRef.current.map(keyOf).join("\u0001") === beforeKeys) {
        dragIndex.set(-1);
        offsets.set(offsets.get().map(() => 0));
      }
    });
  };

  const style = useAnimatedStyle(() => {
    const offset = offsets.get()[index] ?? 0;
    const dragging = dragIndex.get() === index;
    const snap = reduced || dragging || rebased.get();
    return {
      height: rowHeight,
      flexDirection: "row",
      transform: [
        { translateY: snap ? offset : withTiming(offset, { duration: SHIFT_MS }) },
        {
          scale: rebased.get()
            ? dragging
              ? 1.02
              : 1
            : withTiming(dragging ? 1.02 : 1, { duration: SHIFT_MS }),
        },
      ],
      backgroundColor: dragging ? raised : "transparent",
      zIndex: dragging ? 10 : 0,
    };
  });

  const pan = usePanGesture({
    activeOffsetY: [-ACTIVATE_Y, ACTIVATE_Y],
    failOffsetX: [-FAIL_X, FAIL_X],
    onBegin: () => {
      "worklet";
      dragIndex.set(index);
      lastSlot.set(index);
    },
    onUpdate: (event) => {
      "worklet";
      const from = dragIndex.get();
      if (from < 0) {
        return;
      }
      const clamped = Math.max(
        -from * rowHeight,
        Math.min(event.translationY, (count - 1 - from) * rowHeight),
      );
      const target = Math.max(
        0,
        Math.min(count - 1, Math.round((from * rowHeight + clamped) / rowHeight)),
      );
      offsets.set(
        offsets.get().map((_, i) => {
          if (i === from) {
            return clamped;
          }
          if (from < target && i > from && i <= target) {
            return -rowHeight;
          }
          if (from > target && i < from && i >= target) {
            return rowHeight;
          }
          return 0;
        }),
      );
      if (target !== lastSlot.get()) {
        lastSlot.set(target);
        scheduleOnRN(haptics.selection);
      }
    },
    onFinalize: () => {
      "worklet";
      const from = dragIndex.get();
      if (from < 0 || from !== index) {
        return;
      }
      const offset = offsets.get()[from] ?? 0;
      const target = Math.max(
        0,
        Math.min(count - 1, Math.round((from * rowHeight + offset) / rowHeight)),
      );
      dragIndex.set(-1);
      if (target === from) {
        offsets.set(offsets.get().map(() => 0));
      } else {
        // Hold the visual position until the parent's reorder lands, then the items-keyed reset
        // clears every offset.
        scheduleOnRN(callMove, from, target);
      }
    },
  });

  const a11yActions = [
    ...(index > 0 ? [{ name: "moveUp", label: strings.moveUp }] : []),
    ...(index < count - 1 ? [{ name: "moveDown", label: strings.moveDown }] : []),
  ];

  return (
    <Animated.View
      style={style}
      testID={testID === undefined ? undefined : `${testID}-row-${keyOf(item)}`}
    >
      <GestureDetector gesture={pan}>
        <RNView
          accessible
          accessibilityRole="adjustable"
          className="w-11 items-center justify-center"
          accessibilityLabel={handleLabel(item)}
          accessibilityActions={a11yActions}
          testID={testID === undefined ? undefined : `${testID}-handle-${keyOf(item)}`}
          onAccessibilityAction={(event) => {
            const name = event.nativeEvent.actionName;
            if (name === "moveUp" && index > 0) {
              onMove(index, index - 1);
            } else if (name === "moveDown" && index < count - 1) {
              onMove(index, index + 1);
            }
          }}
        >
          <Icon name="grip" size="row" className="text-muted" />
        </RNView>
      </GestureDetector>
      <View className="min-w-0 flex-1">{renderItem(item, index)}</View>
    </Animated.View>
  );
}

/**
 * The drag-to-reorder list for fixed-height rows — native: a pan gesture on each row's grip handle
 * lifts and repositions it on the UI thread; web: the handle is a keyboard-driven button. Reduced
 * motion swaps the animated shifts and settle for instant snaps.
 */
export function ReorderList<T>({
  items,
  keyOf,
  rowHeight,
  renderItem,
  handleLabel,
  onMove,
  testID,
}: ReorderListProps<T>): ReactElement {
  const reduced = useReducedMotion();
  const raised = useTokenColor("bg-surface-raised");
  const offsets = useSharedValue<number[]>(items.map(() => 0));
  const dragIndex = useSharedValue(-1);
  const rebased = useSharedValue(false);
  const keys = items.map(keyOf).join("\u0001");
  const keysRef = useRef(keys);

  // A parent reorder (or any list change) re-bases the rows: drop every in-flight offset so the
  // settled position is the slot the item now occupies, and snap — the drop already happened. The
  // layout effect runs before paint, so the first frame of the new order never flashes the old
  // offsets.
  useLayoutEffect(() => {
    if (keysRef.current === keys) {
      return;
    }
    keysRef.current = keys;
    rebased.set(true);
    dragIndex.set(-1);
    offsets.set(items.map(() => 0));
    const frame = requestAnimationFrame(() => {
      rebased.set(false);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [keys, items, dragIndex, offsets, rebased]);

  return (
    <View testID={testID}>
      {items.map((item, index) => (
        <ReorderRow
          key={keyOf(item)}
          item={item}
          index={index}
          count={items.length}
          items={items}
          keyOf={keyOf}
          rowHeight={rowHeight}
          renderItem={renderItem}
          handleLabel={handleLabel}
          offsets={offsets}
          dragIndex={dragIndex}
          rebased={rebased}
          reduced={reduced}
          raised={raised}
          onMove={onMove}
          testID={testID}
        />
      ))}
    </View>
  );
}
