import { Image as ExpoImage } from "expo-image";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import type { GestureResponderEvent } from "react-native";
import { Modal, StatusBar, StyleSheet, useWindowDimensions, View as RNView } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { fitContainer, Gallery } from "react-native-zoom-toolkit";
import { useResolveClassNames } from "uniwind";

import { IconButton, IconButtonFace } from "../components/icon-button";
import { TopBarScrollContext } from "../components/top-bar-scroll";
import { haptics } from "../platform/haptics";
import { useUiStrings } from "../provider/ui-hooks";
import type { ImageViewerImplProps } from "./image-viewer-impl.types";
import type { ImageViewerItem } from "./image-viewer.types";
import { MenuButton } from "./menu-button";
import { TextAncestorContext } from "./text-ancestor";
import { ToastHost } from "./toast-host";

/** Pull distance beyond which releasing the image dismisses the viewer. */
const DISMISS_PULL = 80;

// Worklets can only schedule remote functions, so the haptic goes through a module-level
// wrapper rather than capturing the `haptics` object on the UI thread.
const thresholdHaptic = (): void => {
  haptics.threshold();
};
/** Chrome fade duration — the controls fade in ~160ms. */
const CHROME_MS = 160;
/** Finger travel still counted as a tap rather than a drag. */
const TAP_SLOP = 12;
/** Window in which a second tap counts as a double tap (zoom) instead of a chrome toggle. */
const DOUBLE_TAP_MS = 300;

/**
 * The fullscreen gallery (ADR-029): zoom-toolkit paging and zoom over a black backdrop. A tap
 * toggles the chrome (160ms fade); a downward pull fades the backdrop with the drag, hides the
 * chrome and dismisses past {@link DISMISS_PULL}. Page dots replace the text counter.
 */
export function ImageViewerImpl({
  images,
  index,
  open,
  onClose,
  footer,
  menuItems,
  overlays,
}: ImageViewerImplProps): ReactElement {
  const strings = useUiStrings();
  const insets = useSafeAreaInsets();
  // Height of the bottom chrome (dots + footer), so viewer toasts sit above the reply bar.
  const [bottomChrome, setBottomChrome] = useState(0);
  const viewport = useWindowDimensions();
  const scrim = useResolveClassNames("bg-scrim").backgroundColor;
  // `track` re-seeds `current` when the `index` prop changes between opens.
  const [track, setTrack] = useState({ prop: index, current: index });
  if (track.prop !== index) {
    setTrack({ prop: index, current: index });
  }
  const { current } = track;
  const [sizes, setSizes] = useState<Record<number, { width: number; height: number }>>({});
  // Chrome visibility is a state+ref pair: `chrome.on` re-renders the overlay's pointerEvents so
  // hidden controls stop taking touches, and the ref gives the gallery callbacks the latest value
  // (they can fire while a render with the newest state is still queued).
  const [chrome, setChrome] = useState({ open, on: true });
  if (chrome.open !== open) {
    // Closing resets the toggle so the next open starts fully lit.
    setChrome({ open, on: true });
  }
  const chromeOn = chrome.on;
  const chromeOnRef = useRef(chromeOn);
  const bgOpacity = useSharedValue(1);
  const chromeOpacity = useSharedValue(1);
  // `onVerticalPull` runs as a UI worklet and cannot read `chromeOnRef`, so the toggle state is
  // mirrored into a shared value it can consult when restoring the chrome after a short pull.
  const chromeTarget = useSharedValue(1);
  // Arms once the pull crosses the dismiss threshold so the haptic fires once per gesture.
  const pullCrossed = useSharedValue(false);
  const bgStyle = useAnimatedStyle(() => ({ opacity: bgOpacity.get() }));
  const chromeStyle = useAnimatedStyle(() => ({ opacity: chromeOpacity.get() }));

  useEffect(() => {
    chromeOnRef.current = chromeOn;
    chromeTarget.set(chromeOn ? 1 : 0);
    if (!open) {
      bgOpacity.set(1);
      chromeOpacity.set(1);
    }
  }, [open, chromeOn, bgOpacity, chromeOpacity, chromeTarget]);

  const setChromeOn = (value: boolean): void => {
    chromeOnRef.current = value;
    setChrome({ open, on: value });
    chromeOpacity.set(withTiming(value ? 1 : 0, { duration: CHROME_MS }));
  };

  // The gallery's own tap recognizer drops presses held past 250ms (e.g. XCTest taps of
  // ~330ms), so the chrome toggle is detected on the responder path instead: a touch that
  // ends within TAP_SLOP of where it started toggles unless a second tap cancels it first.
  const tapStart = useRef<{ x: number; y: number } | undefined>(undefined);
  const pendingToggle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      if (pendingToggle.current !== undefined) {
        clearTimeout(pendingToggle.current);
      }
    },
    [],
  );
  const onStageTouchStart = (event: GestureResponderEvent): void => {
    tapStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
  };
  const onStageTouchEnd = (event: GestureResponderEvent): void => {
    const start = tapStart.current;
    tapStart.current = undefined;
    if (start === undefined) {
      return;
    }
    const { pageX, pageY } = event.nativeEvent;
    if (Math.abs(pageX - start.x) > TAP_SLOP || Math.abs(pageY - start.y) > TAP_SLOP) {
      return;
    }
    if (pendingToggle.current !== undefined) {
      clearTimeout(pendingToggle.current);
      pendingToggle.current = undefined;
      return;
    }
    pendingToggle.current = setTimeout(() => {
      pendingToggle.current = undefined;
      setChromeOn(!chromeOnRef.current);
    }, DOUBLE_TAP_MS);
  };

  const renderItem = (item: ImageViewerItem, itemIndex: number): ReactElement => {
    const measured = sizes[itemIndex];
    const box =
      measured === undefined
        ? { width: viewport.width, height: viewport.height }
        : fitContainer(measured.width / measured.height, {
            width: viewport.width,
            height: viewport.height,
          });
    let placeholderSource: { thumbhash: string } | { blurhash: string } | undefined;
    if (item.placeholder?.thumbhash === undefined) {
      if (item.placeholder?.blurhash !== undefined) {
        placeholderSource = { blurhash: item.placeholder.blurhash };
      }
    } else {
      placeholderSource = { thumbhash: item.placeholder.thumbhash };
    }
    return (
      <RNView style={box}>
        <ExpoImage
          source={{ uri: item.src }}
          contentFit="contain"
          placeholderContentFit="contain"
          style={{ width: "100%", height: "100%" }}
          accessibilityLabel={item.alt}
          {...(placeholderSource === undefined ? {} : { placeholder: placeholderSource })}
          onLoad={(event) => {
            const { width, height } = event.source;
            if (width > 0 && height > 0) {
              setSizes((previous) =>
                previous[itemIndex]?.width === width && previous[itemIndex]?.height === height
                  ? previous
                  : { ...previous, [itemIndex]: { width, height } },
              );
            }
          }}
        />
      </RNView>
    );
  };

  const currentImage = images[current];

  return (
    <Modal
      visible={open}
      animationType="fade"
      statusBarTranslucent
      transparent
      onRequestClose={onClose}
    >
      {/* The Modal window leaves the Text subtree it was opened from — reset Text nesting
          so overlay content keeps the base-size default. */}
      <TextAncestorContext value={false}>
        <TopBarScrollContext value={undefined}>
          <GestureHandlerRootView style={styles.flex}>
            <StatusBar barStyle="light-content" />
            <RNView style={styles.flex}>
              {/* The backdrop is its own animated layer so a pull can fade it without dimming the
              image the reader is dragging down. */}
              <Animated.View
                style={[StyleSheet.absoluteFill, { backgroundColor: scrim }, bgStyle]}
                testID="image-viewer-backdrop"
              />
              {open ? (
                <RNView
                  style={styles.flex}
                  testID="image-viewer-stage"
                  onTouchStart={onStageTouchStart}
                  onTouchEnd={onStageTouchEnd}
                >
                  <Gallery
                    key={`${index}`}
                    data={[...images]}
                    renderItem={renderItem}
                    initialIndex={index}
                    onIndexChange={(next) => {
                      setTrack({ prop: index, current: next });
                    }}
                    onVerticalPull={({ translateY, released }) => {
                      "worklet";
                      if (!released) {
                        if (!pullCrossed.get() && translateY > DISMISS_PULL) {
                          pullCrossed.set(true);
                          scheduleOnRN(thresholdHaptic);
                        }
                        bgOpacity.set(Math.max(0, 1 - translateY / (DISMISS_PULL * 2)));
                        chromeOpacity.set(0);
                        return;
                      }
                      pullCrossed.set(false);
                      if (translateY > DISMISS_PULL) {
                        scheduleOnRN(onClose);
                        return;
                      }
                      bgOpacity.set(withTiming(1, { duration: CHROME_MS }));
                      chromeOpacity.set(
                        withTiming(chromeTarget.get() === 1 ? 1 : 0, { duration: CHROME_MS }),
                      );
                    }}
                  />
                </RNView>
              ) : null}
              <Animated.View
                pointerEvents={chromeOn ? "box-none" : "none"}
                style={[StyleSheet.absoluteFill, chromeStyle]}
                testID="image-viewer-chrome"
              >
                <RNView className="absolute inset-s-2" style={{ top: insets.top + 4 }}>
                  <IconButton
                    variant="scrim"
                    accessibilityLabel={strings.close}
                    icon="back"
                    mirrorInRtl
                    onPress={onClose}
                    testID="image-viewer-close"
                  />
                </RNView>
                {menuItems !== undefined && currentImage !== undefined ? (
                  <RNView className="absolute inset-e-2" style={{ top: insets.top + 4 }}>
                    <MenuButton
                      trigger={
                        <IconButtonFace
                          variant="scrim"
                          icon="menu"
                          testID="image-viewer-menu-trigger"
                        />
                      }
                      accessibilityLabel={strings.imageOptions}
                      testID="image-viewer-menu"
                      align="end"
                      items={menuItems(currentImage)}
                    />
                  </RNView>
                ) : null}
                <RNView
                  pointerEvents="box-none"
                  className="absolute inset-x-0 bottom-0"
                  style={{ paddingBottom: insets.bottom + 4 }}
                  testID="image-viewer-bottom"
                  onLayout={(event) => {
                    setBottomChrome(event.nativeEvent.layout.height);
                  }}
                >
                  {images.length >= 2 ? (
                    <RNView
                      className="m-3 flex-row justify-center gap-1.5"
                      accessibilityLabel={strings.imagePosition(current + 1, images.length)}
                      testID="image-viewer-dots"
                    >
                      {images.map((image, dotIndex) => (
                        <RNView
                          key={image.src}
                          className="bg-on-scrim size-1.5 rounded-full"
                          style={{ opacity: dotIndex === current ? 1 : 0.4 }}
                        />
                      ))}
                    </RNView>
                  ) : null}
                  {footer === undefined ? null : <RNView>{footer}</RNView>}
                </RNView>
              </Animated.View>
              {/* Sheet hosts live inside the Modal so they present into its window — a root-level
              TrueSheet renders into the activity window hidden behind the viewer on Android. */}
              {overlays}
              {/* Toasts raised from the viewer (copy link, MEDIA-SAVE) present into the Modal's
              window too — the root host sits behind it. Announcements stay single: toast.show
              announces, the hosts only draw. */}
              <ToastHost bottomOffset={Math.max(0, bottomChrome - insets.bottom)} />
            </RNView>
          </GestureHandlerRootView>
        </TopBarScrollContext>
      </TextAncestorContext>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
