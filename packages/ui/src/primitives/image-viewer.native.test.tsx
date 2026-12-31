import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { Text } from "react-native";
import type * as Uniwind from "uniwind";

import { testStrings } from "../../test-support/strings";
import { haptics } from "../platform/haptics";
import { UiProvider } from "../provider/ui-provider";
import { testMedia } from "../testing/brands";
import { ImageViewer } from "./image-viewer";
import type { ImageViewerItem } from "./image-viewer.types";
import { getToasts, toast } from "./toast";

type ReactForMocks = {
  createElement: (type: unknown, props: unknown, ...children: unknown[]) => ReactElement;
};

const mockGallery = { props: undefined as Record<string, unknown> | undefined };

jest.mock("react-native-zoom-toolkit", () => {
  const React = jest.requireActual<ReactForMocks>("react");
  const { View: MockView } = jest.requireActual<{ View: unknown }>("react-native");
  return {
    fitContainer: jest.fn((aspect: number) => ({ width: aspect * 100, height: 100 })),
    Gallery: (props: Record<string, unknown>): ReactElement => {
      mockGallery.props = props;
      return React.createElement(MockView, { ...props, testID: "zoom-gallery" });
    },
  };
});

jest.mock("expo-image", () => {
  const { View: MockView } = jest.requireActual<{ View: unknown }>("react-native");
  return { __esModule: true, Image: MockView };
});

jest.mock("expo-glass-effect", () => {
  const React = jest.requireActual<ReactForMocks>("react");
  const { View: MockView } = jest.requireActual<{ View: unknown }>("react-native");
  return {
    GlassView: (props: Record<string, unknown>): ReactElement =>
      React.createElement(MockView, { ...props, testID: "glass-view" }),
    isLiquidGlassAvailable: () => false,
  };
});

jest.mock("expo-blur", () => {
  const React = jest.requireActual<ReactForMocks>("react");
  const { View: MockView } = jest.requireActual<{ View: unknown }>("react-native");
  return {
    BlurView: (props: Record<string, unknown>): ReactElement =>
      React.createElement(MockView, { ...props, testID: "blur-view" }),
  };
});

jest.mock("uniwind", () => ({
  ...jest.requireActual<typeof Uniwind>("../../testing/uniwind"),
  useUniwind: () => ({ theme: "dark" }),
}));

jest.mock("react-native-gesture-handler", () => {
  const React = jest.requireActual<ReactForMocks>("react");
  const { View: MockView } = jest.requireActual<{ View: unknown }>("react-native");
  return {
    GestureHandlerRootView: ({ children }: { children: ReactNode }): ReactElement =>
      React.createElement(MockView, null, children),
    GestureDetector: ({ children }: { children: ReactNode }): ReactElement =>
      React.createElement(MockView, null, children),
    useManualGesture: () => ({}),
  };
});

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual<Record<string, unknown>>("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const IMAGES = [
  { src: testMedia("https://img.test/a.jpg"), alt: "first" },
  { src: testMedia("https://img.test/b.jpg"), alt: "second" },
  { src: testMedia("https://img.test/c.jpg"), alt: "third" },
];

async function renderViewer(props: Partial<Parameters<typeof ImageViewer>[0]> = {}): Promise<void> {
  await render(
    <UiProvider strings={testStrings}>
      <ImageViewer images={IMAGES} index={1} open onClose={() => undefined} {...props} />
    </UiProvider>,
  );
}

function galleryProps(): Record<string, unknown> {
  const { props } = mockGallery;
  if (props === undefined) {
    throw new Error("gallery not mounted");
  }
  return props;
}

describe("ImageViewer (native)", () => {
  it("announces the current page through the dots label", async () => {
    await renderViewer();
    expect(screen.getByLabelText("Image 2 of 3")).toBeOnTheScreen();
    await act(() => {
      (galleryProps()["onIndexChange"] as (index: number) => void)(2);
    });
    expect(screen.getByLabelText("Image 3 of 3")).toBeOnTheScreen();
  });

  it("hides the dots for a single image", async () => {
    await renderViewer({ images: IMAGES.slice(0, 1) });
    expect(screen.queryByTestId("image-viewer-dots")).toBeNull();
  });

  it("toggles the chrome when the image is tapped", async () => {
    await renderViewer();
    const chrome = screen.getByTestId("image-viewer-chrome");
    expect(chrome.props["pointerEvents"]).toBe("box-none");
    const stage = screen.getByTestId("image-viewer-stage");
    jest.useFakeTimers();
    try {
      const tap = async (): Promise<void> => {
        await fireEvent(stage, "touchStart", { nativeEvent: { pageX: 100, pageY: 200 } });
        await fireEvent(stage, "touchEnd", { nativeEvent: { pageX: 100, pageY: 200 } });
        await act(() => {
          jest.advanceTimersByTime(350);
        });
      };
      await tap();
      expect(screen.getByTestId("image-viewer-chrome").props["pointerEvents"]).toBe("none");
      await tap();
      expect(screen.getByTestId("image-viewer-chrome").props["pointerEvents"]).toBe("box-none");
    } finally {
      jest.useRealTimers();
    }
  });

  it("dismisses when the pull is released past the threshold", async () => {
    const onClose = jest.fn<() => void>();
    await renderViewer({ onClose });
    const pull = galleryProps()["onVerticalPull"] as (options: {
      translateY: number;
      released: boolean;
      velocityY: number;
    }) => void;
    await act(() => {
      pull({ translateY: 40, released: true, velocityY: 0 });
    });
    expect(onClose).not.toHaveBeenCalled();
    await act(() => {
      pull({ translateY: 120, released: true, velocityY: 0 });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("fires the threshold haptic once per pull across the dismiss line", async () => {
    const threshold = jest.spyOn(haptics, "threshold");
    await renderViewer();
    const pull = galleryProps()["onVerticalPull"] as (options: {
      translateY: number;
      released: boolean;
      velocityY: number;
    }) => void;
    await act(() => {
      pull({ translateY: 40, released: false, velocityY: 0 });
    });
    expect(threshold).not.toHaveBeenCalled();
    await act(() => {
      pull({ translateY: 120, released: false, velocityY: 0 });
      pull({ translateY: 140, released: false, velocityY: 0 });
    });
    expect(threshold).toHaveBeenCalledTimes(1);
    // Releasing and pulling again rearms the tick.
    await act(() => {
      pull({ translateY: 140, released: true, velocityY: 0 });
      pull({ translateY: 130, released: false, velocityY: 0 });
    });
    expect(threshold).toHaveBeenCalledTimes(2);
    threshold.mockRestore();
  });

  it("builds the menu from the current image and renders the footer", async () => {
    const onSelect = jest.fn();
    const menuItems = jest.fn((_image: ImageViewerItem) => [
      { key: "copy", label: "Copy image link", testID: "viewer-item-copy", onSelect },
    ]);
    await renderViewer({
      menuItems,
      footer: <Text testID="viewer-footer">actions</Text>,
    });
    expect(menuItems).toHaveBeenCalledWith(IMAGES[1]!);
    expect(screen.getByTestId("viewer-footer")).toBeOnTheScreen();
    await act(async () => {
      await fireEvent.press(screen.getByTestId("image-viewer-menu"));
    });
    await act(async () => {
      await fireEvent.press(screen.getByTestId("viewer-item-copy"));
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("raises viewer toasts above the bottom chrome", async () => {
    await renderViewer({ footer: <Text testID="viewer-footer">actions</Text> });
    await act(async () => {
      await fireEvent(screen.getByTestId("image-viewer-bottom"), "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 120 } },
      });
    });
    await act(() => {
      toast.show({ message: "Saved to your library" });
    });
    expect(screen.getByText("Saved to your library")).toBeOnTheScreen();
    expect(screen.getByTestId("toast-host")).toHaveStyle({ bottom: 136 });
    await act(() => {
      for (const entry of getToasts()) {
        toast.dismiss(entry.id);
      }
    });
  });

  it("reopens the menu after a swipe between picks", async () => {
    const onSelect = jest.fn();
    await renderViewer({
      menuItems: (image: ImageViewerItem) => [
        { key: "copy", label: image.src, testID: "viewer-item-copy", onSelect },
      ],
    });
    await act(async () => {
      await fireEvent.press(screen.getByTestId("image-viewer-menu"));
    });
    await act(async () => {
      await fireEvent.press(await screen.findByTestId("viewer-item-copy"));
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
    await act(() => {
      (galleryProps()["onIndexChange"] as (index: number) => void)(0);
    });
    await act(async () => {
      await fireEvent.press(screen.getByTestId("image-viewer-menu"));
    });
    const row = await screen.findByTestId("viewer-item-copy");
    expect(row).toHaveTextContent("https://img.test/a.jpg");
  });
});
