import { TrueSheet } from "@lodev09/react-native-true-sheet";
import type { TrueSheetProps } from "@lodev09/react-native-true-sheet";
import type { ReactElement, ReactNode } from "react";
import {
  isValidElement,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { View as RNView } from "react-native";
import { ScopedTheme as UniwindScopedTheme, useResolveClassNames, useUniwind } from "uniwind";

import { TopBarScrollContext } from "../components/top-bar-scroll";
import { useOverlayPresence } from "./overlay-presence";
import { SafeArea } from "./safe-area";
import { SheetScrollableContext } from "./sheet-scrollable";
import { SheetTitle } from "./sheet-title";
import type { SheetProps } from "./sheet.types";
import { TextAncestorContext } from "./text-ancestor";
import { View } from "./view";

// TrueSheet presents in its own window and renders the footer prop inside its tree — both
// leave the Text subtree they were opened from, so Text nesting resets at each boundary.
const textRoot = (content: ReactElement): ReactElement => (
  <TextAncestorContext value={false}>
    <TopBarScrollContext value={undefined}>{content}</TopBarScrollContext>
  </TextAncestorContext>
);

export function Sheet({
  open,
  onOpenChange,
  onClosed,
  title,
  titleHidden,
  snapPoints,
  dismissible = true,
  dimmed = true,
  scrollable,
  footer,
  children,
}: SheetProps): ReactElement | undefined {
  useOverlayPresence(open);
  const ref = useRef<TrueSheet>(null);
  // v4 hands scroll ownership to a scrollable the caller renders; a `List` inside publishes
  // its own scrollable through `SheetScrollableContext`, so the body is a plain view that
  // fills the detent — never a ScrollView wrapping the list.
  type NativeSheetScrollable = NonNullable<NonNullable<TrueSheetProps["scrollableRef"]>["current"]>;
  const scrollRef = useRef<NativeSheetScrollable>(null);
  // The TrueSheet subtree exists only while the sheet is open or still closing: its content view
  // sits in the tree at full size until it is presented, so a closed sheet must not render one.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) {
    setMounted(true);
  }
  /** The native sheet finished presenting and has not dismissed since. */
  const presented = useRef(false);
  /** A dismissal we requested is in flight (as opposed to a swipe). */
  const dismissing = useRef(false);
  /** The native sheet is up or on its way up: the subtree is mounted and no dismissal has landed. */
  const showing = useRef(false);
  // A gesture dismiss reaches onDidDismiss while the `open` prop is still true, so onClosed can't
  // fire inline there — the host hasn't consumed onOpenChange(false) yet. Defer it to the unmount
  // commit: if a re-open lands first (`open` true again, mounted again) the flag stays set for
  // that new presentation's own dismissal instead of firing against a live sheet.
  const closedPending = useRef(false);
  useEffect(() => {
    if (!mounted && closedPending.current && !open) {
      closedPending.current = false;
      onClosed?.();
    }
  }, [mounted, open, onClosed]);
  const dismissSheet = useEffectEvent(async (): Promise<void> => {
    dismissing.current = true;
    try {
      await ref.current?.dismiss();
    } catch {
      // A rejected dismissal ends in the same place: nothing is presented any more.
    }
    // Closed before the presentation completed: there is no didDismiss to wait for.
    if (!presented.current) {
      dismissing.current = false;
      showing.current = false;
      setMounted(false);
    }
  });
  // A parent can unmount the sheet while it is still on screen — a locked state takes its unlock
  // dialog with it the moment the unlock succeeds. On iOS TrueSheet keeps an unmounted view's sheet
  // presented over a frozen snapshot of its content, so dismiss it on the way out, while the
  // instance is still attached.
  useLayoutEffect(() => {
    if (!mounted) {
      return undefined;
    }
    showing.current = true;
    const sheet = ref.current;
    return () => {
      if (!showing.current) {
        return;
      }
      showing.current = false;
      void (async () => {
        try {
          await sheet?.dismiss();
        } catch {
          // Already gone: nothing is presented any more.
        }
      })();
    };
  }, [mounted]);
  const detents = [...(snapPoints ?? ["auto"])];
  const card = useResolveClassNames("bg-card");
  const { theme: activeTheme } = useUniwind();
  // Android TrueSheet windows can drop the surrounding Uniwind scope (RFC 0002 D2). Read the
  // selected theme before that boundary, then reapply it inside both window boundaries. A portal
  // component inside the window would read the theme only after the context was already lost.
  const themed = (content: ReactElement): ReactElement => (
    <UniwindScopedTheme theme={activeTheme}>{textRoot(content)}</UniwindScopedTheme>
  );
  // An absolute footer floats over the body without taking layout space, so a non-scrollable
  // body has to reserve it itself (scrollables get the same clearance from TrueSheet's
  // contentInsetAdjustment instead). Measured because footer content height varies.
  const [footerHeight, setFooterHeight] = useState(0);
  // The footer pins to the sheet's bottom edge, which overlaps the home-indicator and
  // gesture-bar zones, so the primitive wraps it in the safe-area-aware padding every
  // footer needs: 16pt sides and an 8pt gap above the bottom inset.
  const footerContent = isValidElement(footer) ? (
    <View
      className="px-4 pt-2 pb-2"
      onLayout={(event) => {
        setFooterHeight(event.nativeEvent.layout.height);
      }}
    >
      <SafeArea edges={["bottom"]}>{footer}</SafeArea>
    </View>
  ) : undefined;
  useEffect(() => {
    if (!open && mounted) {
      void dismissSheet();
    }
  }, [open, mounted]);

  if (!mounted) {
    return undefined;
  }

  const body = (
    <>
      {titleHidden === true ? (
        // A labelled parent would hide the sheet's children from the iOS accessibility
        // tree, so the hidden title is announced by a 1x1 accessible view instead.
        <RNView
          style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}
          accessible
          accessibilityRole="header"
          accessibilityLabel={title}
        />
      ) : (
        <SheetTitle className="mb-4">{title}</SheetTitle>
      )}
      {children}
    </>
  );

  return (
    <TrueSheet
      ref={ref}
      // TrueSheet's container tracks the sheet's size per detent; a flexible content view
      // fills it, so the scrollable body gets a bounded height instead of wrapping its content.
      {...(scrollable === true ? { style: fillStyle } : {})}
      detents={detents}
      dismissible={dismissible}
      dimmed={dimmed}
      {...(scrollable === true ? { scrollableRef: scrollRef } : {})}
      {...(footerContent === undefined
        ? {}
        : {
            footer: themed(footerContent),
            // The footer floats above the body and pins to the sheet's bottom edge — v4
            // lays it out relative by default, so opt back into absolute.
            footerOptions: { position: "absolute" },
          })}
      grabber
      {...(card.backgroundColor === undefined ? {} : { backgroundColor: card.backgroundColor })}
      initialDetentIndex={0}
      onDidPresent={() => {
        presented.current = true;
      }}
      onDidDismiss={() => {
        presented.current = false;
        showing.current = false;
        const requested = dismissing.current;
        dismissing.current = false;
        setMounted(false);
        // A re-open that landed mid-teardown keeps `open` true: skip mirroring the dismissal
        // or it would swallow that intent; the render remounts the sheet into a fresh view.
        if (!requested || !open) {
          onOpenChange(false);
        }
        closedPending.current = true;
        if (!open) {
          closedPending.current = false;
          onClosed?.();
        }
      }}
    >
      {/* The drag handle is an overlay with a ~20pt hitbox on both platforms and it
            dismisses the sheet on tap, so the title and any interactive row must start
            below it. */}
      {themed(
        // A scrollable sheet fills the detent and lets the child `List` become the native
        // scrollable; the plain body view keeps the same chrome, no bottom padding.
        scrollable === true ? (
          <SheetScrollableContext value={scrollRef}>
            <ScrollableBody>{body}</ScrollableBody>
          </SheetScrollableContext>
        ) : (
          // RNView: the `View` primitive drops `style`, and the footer clearance is a
          // measured value, not a static class.
          <RNView className="bg-card px-4 pt-9 pb-4" style={{ paddingBottom: footerHeight + 16 }}>
            {body}
          </RNView>
        ),
      )}
    </TrueSheet>
  );
}

/**
 * The body of a scrollable sheet: fills the detent. The container has no size until the native
 * sheet reports one, so the children mount only once the body has a height — a virtualized list
 * never sees a 0pt viewport. The state lives here so it resets with every presentation.
 */
function ScrollableBody({ children }: { children: ReactNode }): ReactElement {
  const [sized, setSized] = useState(false);
  return (
    <View
      className="bg-card flex-1 px-4 pt-9"
      testID="sheet-scrollable-body"
      onLayout={(event) => {
        if (event.nativeEvent.layout.height > 0) {
          setSized(true);
        }
      }}
    >
      {sized ? children : undefined}
    </View>
  );
}

const fillStyle = { flex: 1 } as const;
